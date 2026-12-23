import { prisma } from '../lib/prisma';
import { evolutionApi, extractSentMessageId } from '../lib/evolution';
import {
  getNextWhatsAppInstance,
  reportChipFailure,
  reportChipSuccess,
} from '../lib/chip-router';
import { getChipCategoryDailyCount } from '../lib/warmup-rate-limiter';
import { queueMessage } from '../lib/queue';
import { logger } from '../lib/logger';
import { isTransientSocketError } from './message-worker-status';

export type HookDispatchResult =
  | {
      status: 'sent';
      hookMessageId: string | null;
      hookInstanceName: string;
    }
  | { status: 'rescheduled' }
  | {
      status: 'failed';
      activeInstanceName: string;
      lastErrorMsg: string;
    };

function errMsg(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

async function isChipAtDailyCap(instanceName: string): Promise<boolean> {
  const chipData = await prisma.whatsAppInstance.findUnique({
    where: { name: instanceName },
    select: {
      dailyMsgCount: true,
      dailyLimitToday: true,
      maxDailyLimit: true,
      campaignDailyMsgCount: true,
      campaignDailyLimit: true,
    },
  });
  if (!chipData) return false;
  const redisCampaignCount = await getChipCategoryDailyCount(
    instanceName,
    'CAMPAIGN'
  ).catch(() => 0);
  const effectiveCampaignCount = Math.max(
    chipData.campaignDailyMsgCount ?? 0,
    redisCampaignCount
  );
  const campaignCap =
    chipData.campaignDailyLimit ??
    chipData.dailyLimitToday ??
    chipData.maxDailyLimit ??
    200;
  const totalCap = chipData.dailyLimitToday || chipData.maxDailyLimit || 200;
  return (
    effectiveCampaignCount >= campaignCap || chipData.dailyMsgCount >= totalCap
  );
}

async function resolveHookFallbackInstance(
  failedInstance: string,
  campaignAllowedInstances: string[] | null,
  isOnlyMature: boolean
): Promise<string | null> {
  try {
    const fallback = await getNextWhatsAppInstance(
      [failedInstance],
      campaignAllowedInstances,
      isOnlyMature
    );
    return fallback && fallback !== failedInstance ? fallback : null;
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'NoChipAvailableError') {
      throw err;
    }
    return null;
  }
}

async function trySendHookFallback(params: {
  primaryInstance: string;
  primaryMsg: string;
  phone: string;
  hookText: string;
  messageLogId: string;
  campaignAllowedInstances: string[] | null;
  isOnlyMature: boolean;
}): Promise<HookDispatchResult> {
  const {
    primaryInstance,
    primaryMsg,
    phone,
    hookText,
    messageLogId,
    campaignAllowedInstances,
    isOnlyMature,
  } = params;

  if (isTransientSocketError(primaryMsg)) {
    await new Promise((r) => setTimeout(r, 2000));
  }

  const fallback = await resolveHookFallbackInstance(
    primaryInstance,
    campaignAllowedInstances,
    isOnlyMature
  );
  if (!fallback) {
    return {
      status: 'failed',
      activeInstanceName: primaryInstance,
      lastErrorMsg: primaryMsg,
    };
  }

  try {
    const hookFbResp = await evolutionApi.sendTextMessage(
      fallback,
      phone,
      hookText
    );
    const hookMessageId = extractSentMessageId(hookFbResp);
    await reportChipSuccess(fallback, 'CAMPAIGN');
    logger.info('🛡️ Mensagem prévia anti-bloqueio enviada via fallback!', {
      messageLogId,
      phone,
      instance: fallback,
      hookMessageId,
    });
    return { status: 'sent', hookMessageId, hookInstanceName: fallback };
  } catch (fbErr: unknown) {
    const fbMsg = errMsg(fbErr) || primaryMsg;
    await reportChipFailure(fallback, fbMsg);
    return {
      status: 'failed',
      activeInstanceName: primaryInstance,
      lastErrorMsg: fbMsg,
    };
  }
}

/**
 * Envia a mensagem prévia anti-bloqueio respeitando limite diário e fallback entre chips.
 */
export async function dispatchHookMessageWithFallback(params: {
  phone: string;
  hookText: string;
  messageLogId: string;
  campaignId: string;
  contactId: string;
  campaignAllowedInstances: string[] | null;
  isOnlyMature: boolean;
}): Promise<HookDispatchResult> {
  const {
    phone,
    hookText,
    messageLogId,
    campaignId,
    contactId,
    campaignAllowedInstances,
    isOnlyMature,
  } = params;
  const hookInstanceName = await getNextWhatsAppInstance(
    [],
    campaignAllowedInstances,
    isOnlyMature
  );

  if (await isChipAtDailyCap(hookInstanceName)) {
    logger.warn(
      `[Worker] Chip ${hookInstanceName} atingiu limite diário antes do gancho. Reagendando mensagem em 60s.`,
      { messageLogId, phone }
    );
    await queueMessage({ messageLogId, campaignId, contactId, phone }, 60_000);
    return { status: 'rescheduled' };
  }

  try {
    const hookResp = await evolutionApi.sendTextMessage(
      hookInstanceName,
      phone,
      hookText
    );
    const hookMessageId = extractSentMessageId(hookResp);
    await reportChipSuccess(hookInstanceName, 'CAMPAIGN');
    logger.info('🛡️ Mensagem prévia anti-bloqueio enviada!', {
      messageLogId,
      phone,
      instance: hookInstanceName,
      hookMessageId,
    });
    return { status: 'sent', hookMessageId, hookInstanceName };
  } catch (hookErr: unknown) {
    const primaryMsg = errMsg(hookErr) || 'Falha no envio da mensagem prévia';
    logger.warn(
      'Falha no envio da mensagem prévia anti-bloqueio com chip primário, tentando fallback...',
      { error: primaryMsg, instance: hookInstanceName, messageLogId }
    );
    await reportChipFailure(hookInstanceName, primaryMsg);
    return trySendHookFallback({
      primaryInstance: hookInstanceName,
      primaryMsg,
      phone,
      hookText,
      messageLogId,
      campaignAllowedInstances,
      isOnlyMature,
    });
  }
}
