import { prisma } from '../lib/prisma';
import { evolutionApi, extractSentMessageId } from '../lib/evolution';
import {
  getNextWhatsAppInstance,
  reportChipFailure,
  reportChipSuccess,
} from '../lib/chip-router';
import { logger } from '../lib/logger';
import { formatMessageText } from '../lib/spintax';
import {
  checkAndUpdateCampaignStatus,
  computeBatchAwareNextDelayMs,
  scheduleNextInCampaign,
} from './message-worker-status';

/**
 * Valida se o número possui WhatsApp ativo antes de qualquer disparo; caso contrário,
 * marca opt-out/'sem-whatsapp' e agenda o próximo contato em 2s.
 */
export async function handlePreflightWhatsAppCheck(params: {
  phone: string;
  contactId: string;
  campaignId: string;
  messageLogId: string;
  existingTags: string[] | null | undefined;
  campaignAllowedInstances: string[] | null;
  isOnlyMature: boolean;
}): Promise<boolean> {
  const {
    phone,
    contactId,
    campaignId,
    messageLogId,
    existingTags,
    campaignAllowedInstances,
    isOnlyMature,
  } = params;
  try {
    const probeInstance = await getNextWhatsAppInstance(
      [],
      campaignAllowedInstances,
      isOnlyMature
    );
    if (!probeInstance) return false;

    const waCheck = await evolutionApi.checkWhatsAppNumber(
      probeInstance,
      phone
    );
    if (waCheck.exists) return false;

    logger.warn(
      '🚫 [Pre-flight Check] Número sem WhatsApp ativo detectado antes do envio — disparo cancelado e contato marcado!',
      { phone, contactId, messageLogId }
    );

    const currentTags = existingTags || [];
    const updatedTags = currentTags.includes('sem-whatsapp')
      ? currentTags
      : [...currentTags, 'sem-whatsapp'];

    await prisma.contact.update({
      where: { id: contactId },
      data: { tags: updatedTags, optOut: true, optOutAt: new Date() },
    });

    await prisma.messageLog.update({
      where: { id: messageLogId },
      data: {
        status: 'FAILED',
        error: 'Número de telefone não possui conta ativa no WhatsApp',
      },
    });

    await checkAndUpdateCampaignStatus(campaignId);
    await scheduleNextInCampaign(campaignId, 2000);
    return true;
  } catch (checkErr: any) {
    logger.warn(
      '[Pre-flight Check] Erro ao verificar WhatsApp (prosseguindo com envio normal):',
      checkErr?.message
    );
    return false;
  }
}

/**
 * Executa envio de mensagem prévia (gancho anti-bloqueio). Retorna `true` se o modo
 * for ON_REPLY e o job atual já encerrou esperando resposta do contato.
 */
export async function processAntiBanHookStep(params: {
  log: any;
  phone: string;
  contactName: string;
  groupLink: string;
  campaignId: string;
  messageLogId: string;
  campaignAllowedInstances: string[] | null;
  isOnlyMature: boolean;
}): Promise<boolean> {
  const {
    log,
    phone,
    contactName,
    groupLink,
    campaignId,
    messageLogId,
    campaignAllowedInstances,
    isOnlyMature,
  } = params;
  const template = log.campaign.template;
  const hasHookEnabled =
    template.enableHook &&
    (template.hookMessage ||
      (template.hookVariants && template.hookVariants.length > 0));

  if (
    !hasHookEnabled ||
    log.hookStatus === 'SENT' ||
    log.hookStatus === 'REPLIED'
  )
    return false;

  const allHooks = [
    template.hookMessage,
    ...(template.hookVariants || []),
  ].filter((h): h is string => Boolean(h && h.trim().length > 0));
  const chosenHook =
    allHooks.length > 0
      ? allHooks[Math.floor(Math.random() * allHooks.length)]
      : 'Olá {{nome}}, tudo bem?';
  const hookText = formatMessageText(chosenHook, {
    name: contactName,
    link: groupLink,
  });

  const hookInstanceName = await getNextWhatsAppInstance(
    [],
    campaignAllowedInstances,
    isOnlyMature
  );
  let hookSentSuccess = false;
  let hookMessageId: string | null = null;

  try {
    const hookResp = await evolutionApi.sendTextMessage(
      hookInstanceName,
      phone,
      hookText
    );
    hookMessageId = extractSentMessageId(hookResp);
    hookSentSuccess = true;
    await reportChipSuccess(hookInstanceName);
    logger.info('🛡️ Mensagem prévia anti-bloqueio enviada!', {
      messageLogId,
      phone,
      instance: hookInstanceName,
      hookMessageId,
    });
  } catch (hookErr: any) {
    logger.warn(
      'Falha no envio da mensagem prévia anti-bloqueio com chip primário, tentando fallback...',
      {
        error: hookErr?.message,
      }
    );
    await reportChipFailure(hookInstanceName, hookErr?.message);

    const fallback = await getNextWhatsAppInstance(
      [hookInstanceName],
      campaignAllowedInstances,
      isOnlyMature
    );
    if (fallback && fallback !== hookInstanceName) {
      try {
        const hookFbResp = await evolutionApi.sendTextMessage(
          fallback,
          phone,
          hookText
        );
        hookMessageId = extractSentMessageId(hookFbResp);
        hookSentSuccess = true;
        await reportChipSuccess(fallback);
      } catch (fbErr: any) {
        await reportChipFailure(fallback, fbErr?.message);
      }
    }
  }

  if (!hookSentSuccess) return false;

  await prisma.messageLog.update({
    where: { id: messageLogId },
    data: { hookStatus: 'SENT', hookMessageId, hookSentAt: new Date() },
  });

  if (template.hookMode === 'ON_REPLY') {
    logger.info(
      'Aguardando resposta do contato para disparar o template principal',
      { phone, messageLogId }
    );
    await checkAndUpdateCampaignStatus(campaignId);
    const nextDelayMs = await computeBatchAwareNextDelayMs(log.campaign);
    await scheduleNextInCampaign(campaignId, nextDelayMs);
    return true;
  }

  if (template.hookMode === 'DELAY') {
    const delayMs = (template.hookDelay || 15) * 1000;
    logger.info(
      `Aguardando ${template.hookDelay || 15}s para envio do template principal (2 balões)...`,
      { phone }
    );
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }

  return false;
}
