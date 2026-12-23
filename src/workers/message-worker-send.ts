import { evolutionApi, extractSentMessageId } from '../lib/evolution';
import {
  getNextWhatsAppInstance,
  reportChipFailure,
  reportChipSuccess,
} from '../lib/chip-router';
import { logger } from '../lib/logger';
import { isTransientSocketError } from './message-worker-status';
export {
  finalizeSuccessfulDelivery,
  handleFailedMessageDelivery,
  type FinalizeCampaignLogLike,
} from './message-worker-post-send';

function errMsg(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

async function sendMediaOrTextOnChip(params: {
  instanceName: string;
  phone: string;
  imageUrl: string | null | undefined;
  messageText: string;
  isFallback: boolean;
}): Promise<string | null> {
  const { instanceName, phone, imageUrl, messageText, isFallback } = params;
  if (!imageUrl) {
    const textResp = await evolutionApi.sendTextMessage(
      instanceName,
      phone,
      messageText
    );
    return extractSentMessageId(textResp);
  }

  try {
    const mediaResp = await evolutionApi.sendMediaMessage(
      instanceName,
      phone,
      imageUrl,
      'image',
      messageText
    );
    return extractSentMessageId(mediaResp);
  } catch (mediaErr: unknown) {
    const msg = errMsg(mediaErr);
    const isTransient = isTransientSocketError(msg);
    if (!isFallback) {
      logger.warn(`[Worker] Falha ao enviar mídia (${msg}).`, {
        phone,
        instance: instanceName,
        imageUrl,
        isTransient,
      });
    }
    if (isTransient) throw mediaErr;

    if (isFallback) {
      logger.warn(
        `[Worker Fallback] Falha na mídia no chip reserva (${msg}). Enviando texto simples.`
      );
    }
    const textResp = await evolutionApi.sendTextMessage(
      instanceName,
      phone,
      messageText
    );
    return extractSentMessageId(textResp);
  }
}

async function tryFallbackChipDelivery(params: {
  failedInstance: string;
  phone: string;
  imageUrl: string | null | undefined;
  messageText: string;
  messageLogId: string;
  campaignAllowedInstances: string[] | null;
  isOnlyMature: boolean;
  lastErrorMsg: string;
}): Promise<{
  sentSuccess: boolean;
  activeInstanceName: string;
  sentMessageId: string | null;
  lastErrorMsg: string;
}> {
  const {
    failedInstance,
    phone,
    imageUrl,
    messageText,
    messageLogId,
    campaignAllowedInstances,
    isOnlyMature,
  } = params;
  let lastErrorMsg = params.lastErrorMsg;

  const fallbackInstance = await getNextWhatsAppInstance(
    [failedInstance],
    campaignAllowedInstances,
    isOnlyMature
  );
  if (!fallbackInstance || fallbackInstance === failedInstance) {
    return {
      sentSuccess: false,
      activeInstanceName: failedInstance,
      sentMessageId: null,
      lastErrorMsg,
    };
  }

  try {
    const sentMessageId = await sendMediaOrTextOnChip({
      instanceName: fallbackInstance,
      phone,
      imageUrl,
      messageText,
      isFallback: true,
    });
    logger.info('Mensagem enviada com sucesso via chip fallback!', {
      messageLogId,
      phone,
      instance: fallbackInstance,
      messageId: sentMessageId,
    });
    await reportChipSuccess(fallbackInstance, 'CAMPAIGN');
    return {
      sentSuccess: true,
      activeInstanceName: fallbackInstance,
      sentMessageId,
      lastErrorMsg,
    };
  } catch (fallbackError: unknown) {
    lastErrorMsg = errMsg(fallbackError) || lastErrorMsg;
    await reportChipFailure(fallbackInstance, lastErrorMsg);
    return {
      sentSuccess: false,
      activeInstanceName: failedInstance,
      sentMessageId: null,
      lastErrorMsg,
    };
  }
}

export async function dispatchMainMessageWithFallback(params: {
  initialInstanceName: string;
  phone: string;
  imageUrl: string | null | undefined;
  messageText: string;
  messageLogId: string;
  campaignAllowedInstances: string[] | null;
  isOnlyMature: boolean;
}): Promise<{
  sentSuccess: boolean;
  activeInstanceName: string;
  sentMessageId: string | null;
  lastErrorMsg: string;
}> {
  const {
    initialInstanceName,
    phone,
    imageUrl,
    messageText,
    messageLogId,
    campaignAllowedInstances,
    isOnlyMature,
  } = params;

  try {
    const sentMessageId = await sendMediaOrTextOnChip({
      instanceName: initialInstanceName,
      phone,
      imageUrl,
      messageText,
      isFallback: false,
    });
    logger.info('Mensagem enviada com sucesso', {
      messageLogId,
      phone,
      instance: initialInstanceName,
      messageId: sentMessageId,
    });
    await reportChipSuccess(initialInstanceName, 'CAMPAIGN');
    return {
      sentSuccess: true,
      activeInstanceName: initialInstanceName,
      sentMessageId,
      lastErrorMsg: '',
    };
  } catch (primaryError: unknown) {
    const lastErrorMsg = errMsg(primaryError) || 'Falha no envio primário';
    const isPrimaryTransient = isTransientSocketError(lastErrorMsg);

    logger.warn(
      'Falha no envio com chip primário, tentando chip alternativo...',
      {
        instance: initialInstanceName,
        error: lastErrorMsg,
        isTransient: isPrimaryTransient,
        messageLogId,
      }
    );
    await reportChipFailure(initialInstanceName, lastErrorMsg);

    if (isPrimaryTransient) await new Promise((r) => setTimeout(r, 2000));

    return tryFallbackChipDelivery({
      failedInstance: initialInstanceName,
      phone,
      imageUrl,
      messageText,
      messageLogId,
      campaignAllowedInstances,
      isOnlyMature,
      lastErrorMsg,
    });
  }
}
