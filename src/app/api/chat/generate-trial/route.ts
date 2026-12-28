import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { recordChatMessage } from '@/lib/chat-store';
import { pauseChatbotForPhone } from '@/lib/chatbot-pause';
import { cancelTemplateDownloadCheck } from '@/lib/template-followup-queue';
import { resolveChatbotConfig } from '@/lib/chatbot/company-and-rules';
import { extractSentMessageId } from '@/lib/evolution';
import { lidResolver } from '@/lib/lid-resolver';
import { logger } from '@/lib/logger';
import {
  isMsxTrialPayload,
  isZuxoTrialPayload,
  sendTrialMessageWithCopyButtons,
  sendZuxoTrialFollowUpMessages,
  trySendMsxAssetBundle,
} from '@/lib/trial-dispatch';
import {
  assignDefaultPreferredInstanceIfMissing,
  findContactCompanyIdByPhone,
  findFirstConnectedInstanceName,
  recordManualPanelTrialLog,
} from '@/lib/repositories/chat-repository';
import { createTrialForLead } from '@/lib/sigma-agent';

async function resolveTargetInstance(instanceName?: string): Promise<string> {
  if (instanceName && instanceName !== 'all') {
    return instanceName;
  }
  const dbName = await findFirstConnectedInstanceName();
  return dbName || process.env.EVOLUTION_INSTANCE_NAME || 'wajato-session';
}

function resolvePhoneFromRemoteJid(remoteJid: string): string | null {
  if (remoteJid.endsWith('@s.whatsapp.net')) {
    const clean = remoteJid.split('@')[0].replace(/\D/g, '');
    return clean.length >= 8 ? clean : null;
  }
  if (remoteJid.endsWith('@lid')) {
    const resolved = lidResolver.getPhone(remoteJid);
    const clean = resolved ? resolved.replace(/\D/g, '') : '';
    return clean.length >= 8 ? clean : null;
  }
  if (!remoteJid.includes('@')) {
    const clean = remoteJid.replace(/\D/g, '');
    return clean.length >= 8 ? clean : null;
  }
  return null;
}

async function dispatchTrialToChat(params: {
  activeInstance: string;
  remoteJid: string;
  phone: string;
  appInput: string;
  message: string;
  data?: Record<string, unknown>;
  agentMedia?: string | null;
}) {
  const {
    activeInstance,
    remoteJid,
    phone,
    appInput,
    message,
    data,
    agentMedia,
  } = params;
  const sendTarget = remoteJid.endsWith('@lid') ? remoteJid : phone;
  const loggedMessages: string[] = [];

  if (isMsxTrialPayload({ appInput, message, data })) {
    const msxSent = await trySendMsxAssetBundle({
      agentMediaRaw: agentMedia,
      instanceName: activeInstance,
      target: sendTarget,
    });
    if (msxSent.tutorialText) {
      loggedMessages.push(msxSent.tutorialText);
      await recordChatMessage({
        instanceName: activeInstance,
        remoteJid,
        phone,
        fromMe: true,
        body: msxSent.tutorialText,
        messageId: extractSentMessageId(msxSent.textMessageSent),
      });
    }
  }

  const sent = await sendTrialMessageWithCopyButtons({
    instanceName: activeInstance,
    target: sendTarget,
    message,
    data,
    delay: 1000,
  });
  const messageId = extractSentMessageId(sent);

  await recordChatMessage({
    instanceName: activeInstance,
    remoteJid,
    phone,
    fromMe: true,
    body: message,
    messageId,
  });

  loggedMessages.push(message);
  if (isZuxoTrialPayload({ appInput, message, data })) {
    const followUps = await sendZuxoTrialFollowUpMessages({
      instanceName: activeInstance,
      target: sendTarget,
    });
    for (const item of followUps) {
      loggedMessages.push(item.text);
      await recordChatMessage({
        instanceName: activeInstance,
        remoteJid,
        phone,
        fromMe: true,
        body: item.text,
        messageId: extractSentMessageId(item.sent),
      });
    }
  }

  await recordManualPanelTrialLog({
    phone,
    appInput,
    messageOut: loggedMessages.join('\n\n'),
  });
  if (typeof assignDefaultPreferredInstanceIfMissing === 'function') {
    await assignDefaultPreferredInstanceIfMissing(phone, activeInstance);
  }

  return messageId;
}

function validateTrialRequest(body: {
  remoteJid?: string;
}): { remoteJid: string; phone: string } | NextResponse {
  const remoteJid = (body.remoteJid || '').trim();
  if (!remoteJid || remoteJid.endsWith('@g.us')) {
    return NextResponse.json(
      { error: 'Selecione uma conversa individual para gerar o teste.' },
      { status: 400 }
    );
  }

  const phone = resolvePhoneFromRemoteJid(remoteJid);
  if (!phone) {
    return NextResponse.json(
      {
        error:
          'Não foi possível identificar o telefone deste contato para gerar o teste.',
      },
      { status: 400 }
    );
  }

  return { remoteJid, phone };
}

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }

    const body = (await req.json().catch(() => ({}))) as {
      instanceName?: string;
      remoteJid?: string;
      app?: string;
      force?: boolean;
    };

    const validated = validateTrialRequest(body);
    if (validated instanceof NextResponse) return validated;

    const { remoteJid, phone } = validated;
    const activeInstance = await resolveTargetInstance(body.instanceName);
    const config = await resolveChatbotConfig(
      activeInstance,
      await findContactCompanyIdByPhone(phone)
    );

    const appInput = (body.app || 'zuxo').trim() || 'zuxo';
    const outcome = await createTrialForLead(
      phone,
      appInput,
      config.trialPanelConfig,
      { force: Boolean(body.force), instanceName: activeInstance }
    );

    if (!outcome.success) {
      const alreadyExists = Boolean(outcome.data?.alreadyExists);
      return NextResponse.json(
        { error: outcome.message, alreadyExists },
        { status: alreadyExists ? 409 : 422 }
      );
    }

    const messageId = await dispatchTrialToChat({
      activeInstance,
      remoteJid,
      phone,
      appInput,
      message: outcome.message,
      data: outcome.data,
      agentMedia: config.agentMedia,
    });

    const pausedUntil = await pauseChatbotForPhone(phone);
    await cancelTemplateDownloadCheck(phone, { recordInbound: false });

    return NextResponse.json({
      success: true,
      message: outcome.message,
      messageId,
      data: outcome.data,
      chatbotPausedUntil: pausedUntil?.toISOString() ?? null,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error('[Chat Generate Trial] Erro ao gerar/enviar teste', {
      message,
    });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
