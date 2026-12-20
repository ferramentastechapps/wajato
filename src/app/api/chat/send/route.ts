import { NextResponse } from 'next/server';
import { recordChatMessage } from '@/lib/chat-store';
import {
  pauseChatbotForPhone,
  resolveTargetPhoneFromJid,
  unpauseChatbotForPhone,
} from '@/lib/chatbot-pause';
import { evolutionApi } from '@/lib/evolution';
import { logger } from '@/lib/logger';
import { findFirstConnectedInstanceName } from '@/lib/repositories/chat-repository';
import { advanceContactCrmStage } from '@/lib/crm-pipeline';
import {
  cancelTemplateDownloadCheck,
  queueTemplateDownloadCheck,
} from '@/lib/template-followup-queue';

const MEDIA_LABELS: Record<string, string> = {
  image: '[Imagem]',
  video: '[Vídeo]',
  audio: '[Áudio]',
  document: '[Documento]',
};

function extractPhoneFromJid(remoteJid: string): string | null {
  return remoteJid.endsWith('@s.whatsapp.net') ? remoteJid.split('@')[0] : null;
}

async function resolveTargetInstance(instanceName?: string): Promise<string> {
  if (instanceName && instanceName !== 'all') {
    return instanceName;
  }
  const dbName = await findFirstConnectedInstanceName();
  return dbName || process.env.EVOLUTION_INSTANCE_NAME || 'wajato-session';
}

type ChatMediaKind = 'image' | 'video' | 'audio' | 'document';

async function sendAndRecordMedia(params: {
  activeInstance: string;
  remoteJid: string;
  mediaUrl: string;
  mediaType?: ChatMediaKind;
  message?: string;
}) {
  const type: ChatMediaKind = params.mediaType || 'image';
  const sentMedia =
    type === 'audio' && !params.message && evolutionApi.sendAudioUrl
      ? await evolutionApi.sendAudioUrl(
          params.activeInstance,
          params.remoteJid,
          params.mediaUrl
        )
      : await evolutionApi.sendMediaMessage(
          params.activeInstance,
          params.remoteJid,
          params.mediaUrl,
          type,
          params.message || ''
        );
  const phone = extractPhoneFromJid(params.remoteJid);
  await recordChatMessage({
    instanceName: params.activeInstance,
    remoteJid: params.remoteJid,
    phone,
    fromMe: true,
    body: params.message || MEDIA_LABELS[type] || '[Mídia]',
    mediaUrl: params.mediaUrl,
    mediaType: type,
    mimeType: type === 'audio' ? 'audio/ogg' : null,
    messageId: sentMedia?.key?.id || sentMedia?.id || null,
  });
  if (phone) {
    await advanceContactCrmStage({ phone, targetRole: 'MESSAGE_SENT' });
  }
  const pausePhone = resolveTargetPhoneFromJid({
    remoteJid: params.remoteJid,
  });
  const pausedUntil = pausePhone
    ? await pauseChatbotForPhone(pausePhone)
    : null;
  if (pausePhone) {
    await cancelTemplateDownloadCheck(pausePhone, { recordInbound: false });
  }
  const responsePayload =
    sentMedia && typeof sentMedia === 'object'
      ? {
          ...sentMedia,
          chatbotPausedUntil: pausedUntil?.toISOString() ?? null,
        }
      : {
          data: sentMedia,
          chatbotPausedUntil: pausedUntil?.toISOString() ?? null,
        };
  return NextResponse.json(responsePayload);
}

async function sendAndRecordText(params: {
  activeInstance: string;
  remoteJid: string;
  message: string;
  quotedMessageId?: string;
  quotedMessage?: Record<string, unknown>;
  isTemplate?: boolean;
  templateName?: string | null;
}) {
  const formattedPhone = evolutionApi.formatPhone(params.remoteJid);
  const quoted = params.quotedMessageId
    ? {
        key: {
          id: params.quotedMessageId,
          remoteJid: formattedPhone,
          fromMe: false,
        },
        message: params.quotedMessage || {},
      }
    : undefined;

  const data = await evolutionApi.sendTextMessage(
    params.activeInstance,
    formattedPhone,
    params.message,
    1000,
    quoted
  );

  const phone = extractPhoneFromJid(params.remoteJid);
  await recordChatMessage({
    instanceName: params.activeInstance,
    remoteJid: params.remoteJid,
    phone,
    fromMe: true,
    body: params.message,
    messageId: data?.key?.id || data?.id || null,
  });
  if (phone) {
    await advanceContactCrmStage({ phone, targetRole: 'MESSAGE_SENT' });
  }
  const pausePhone = resolveTargetPhoneFromJid({
    remoteJid: params.remoteJid,
  });

  let pausedUntil: Date | null = null;
  if (pausePhone) {
    if (params.isTemplate) {
      await unpauseChatbotForPhone(pausePhone);
      await queueTemplateDownloadCheck({
        phone: pausePhone,
        instanceName: params.activeInstance,
        templateSentAtMs: Date.now(),
        templateName: params.templateName ?? null,
      });
    } else {
      pausedUntil = await pauseChatbotForPhone(pausePhone);
      await cancelTemplateDownloadCheck(pausePhone, { recordInbound: false });
    }
  }
  const responsePayload =
    data && typeof data === 'object'
      ? {
          ...data,
          chatbotPausedUntil: pausedUntil?.toISOString() ?? null,
        }
      : {
          data,
          chatbotPausedUntil: pausedUntil?.toISOString() ?? null,
        };

  return NextResponse.json(responsePayload);
}

export async function POST(req: Request) {
  try {
    const {
      instanceName,
      remoteJid,
      message,
      mediaUrl,
      mediaType,
      quotedMessageId,
      quotedMessage,
      isTemplate,
      templateName,
    } = await req.json();

    if (!remoteJid || (!message && !mediaUrl)) {
      return NextResponse.json(
        {
          error:
            'Parâmetros remoteJid e (message ou mediaUrl) são obrigatórios',
        },
        { status: 400 }
      );
    }

    const activeInstance = await resolveTargetInstance(instanceName);
    if (mediaUrl) {
      return await sendAndRecordMedia({
        activeInstance,
        remoteJid,
        mediaUrl,
        mediaType,
        message,
      });
    }

    return await sendAndRecordText({
      activeInstance,
      remoteJid,
      message,
      quotedMessageId,
      quotedMessage,
      isTemplate: Boolean(isTemplate),
      templateName: typeof templateName === 'string' ? templateName : null,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error('[Chat Send] Erro ao enviar mensagem', { message });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
