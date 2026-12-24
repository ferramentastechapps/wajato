import { ensureJpegUrlForWhatsApp } from '../image-transcode';
import { logger } from '../logger';
import { sentMessagesCache } from '../sent-messages-cache';
import { recordOutboundTraffic } from '../warmup-rate-limiter';
import {
  computeTypingDelay,
  evolutionClient,
  extractEvolutionError,
  formatPhone,
  getInstanceToken,
  postEvolutionGoWithJidFallback,
  recordSentChatMessage,
  recordSentMediaChatMessage,
  registerSentMessage,
  resolvePublicMediaUrl,
} from './client';
import {
  readAxiosStatus,
  toEvolutionErrorMeta,
  type EvolutionApiResponse,
} from './types';

function resolveMediaFileName(
  finalMediaUrl: string,
  mediaType: 'image' | 'video' | 'audio' | 'document'
): string {
  if (mediaType === 'image') {
    if (finalMediaUrl.includes('.webp')) return 'image.webp';
    if (finalMediaUrl.includes('.png')) return 'image.png';
    return 'image.jpg';
  }
  if (mediaType === 'video') return 'video.mp4';
  if (mediaType === 'audio') return 'audio.mp3';
  return 'document.pdf';
}

function throwNon404EvolutionError(err: unknown, fallbackMsg: string): void {
  const status = readAxiosStatus(err);
  if (status && status !== 404) {
    throw new Error(extractEvolutionError(err, fallbackMsg));
  }
}

/**
 * Envia uma mensagem de texto simples
 */
export async function sendTextMessage(
  instanceName: string,
  phone: string,
  text: string,
  ...extra: [delay?: number, quoted?: Record<string, unknown>]
): Promise<EvolutionApiResponse | null> {
  const [delay, quoted] = extra;
  const formattedPhone = formatPhone(phone);
  const token = getInstanceToken(instanceName);
  const typingDelay = delay ?? computeTypingDelay(text);

  try {
    await sentMessagesCache.markPendingSend(formattedPhone, text);
    try {
      const goData = await postEvolutionGoWithJidFallback<EvolutionApiResponse>(
        '/send/text',
        {
          number: formattedPhone,
          text,
          delay: typingDelay,
          ...(quoted ? { quoted } : {}),
        },
        token
      );
      await registerSentMessage(goData);
      await recordSentChatMessage(instanceName, formattedPhone, text, goData);
      await recordOutboundTraffic(instanceName);
      return goData;
    } catch (goErr: unknown) {
      throwNon404EvolutionError(goErr, 'Falha ao enviar mensagem de texto');
    }

    const response = await evolutionClient.post<EvolutionApiResponse>(
      `/message/sendText/${instanceName}`,
      {
        number: formattedPhone,
        text,
        ...(quoted ? { quoted } : {}),
        options: {
          delay: typingDelay,
          presence: 'composing',
        },
      }
    );
    await registerSentMessage(response.data);
    await recordSentChatMessage(
      instanceName,
      formattedPhone,
      text,
      response.data
    );
    await recordOutboundTraffic(instanceName);
    return response.data;
  } catch (error: unknown) {
    logger.error(
      `Erro ao enviar mensagem de texto para ${phone}`,
      toEvolutionErrorMeta(error)
    );
    throw new Error(
      extractEvolutionError(error, 'Falha ao enviar mensagem de texto')
    );
  }
}

async function prepareOutgoingMediaUrl(
  mediaUrl: string,
  mediaType: 'image' | 'video' | 'audio' | 'document'
): Promise<string> {
  const resolved = resolvePublicMediaUrl(mediaUrl);
  return mediaType === 'image' ? ensureJpegUrlForWhatsApp(resolved) : resolved;
}

/**
 * Envia uma mensagem de mídia (Imagem, Vídeo, Áudio, Documento)
 */
export async function sendMediaMessage(
  instanceName: string,
  phone: string,
  mediaUrl: string,
  ...extra: [
    mediaType: 'image' | 'video' | 'audio' | 'document',
    caption?: string,
  ]
): Promise<EvolutionApiResponse | null> {
  const [mediaType, caption] = extra;
  const formattedPhone = formatPhone(phone);
  const token = getInstanceToken(instanceName);
  const finalMediaUrl = await prepareOutgoingMediaUrl(mediaUrl, mediaType);
  const fileName = resolveMediaFileName(finalMediaUrl, mediaType);

  // No Evolution Go o campo do tipo é "type" (MediaStruct.Type), NÃO "mediaType"
  await sentMessagesCache.markPendingSend(formattedPhone, caption || null);
  try {
    const goData = await postEvolutionGoWithJidFallback<EvolutionApiResponse>(
      '/send/media',
      {
        number: formattedPhone,
        url: finalMediaUrl,
        type: mediaType,
        caption: caption || '',
        filename: fileName,
      },
      token
    );
    await registerSentMessage(goData);
    await recordSentMediaChatMessage({
      instanceName,
      formattedPhone,
      text: caption || '[Mídia]',
      data: goData,
      mediaUrl: finalMediaUrl,
      mediaType,
      fileName,
    });
    await recordOutboundTraffic(instanceName);
    return goData;
  } catch (goErr: unknown) {
    throwNon404EvolutionError(goErr, 'Falha ao enviar mídia');
  }

  try {
    const response = await evolutionClient.post<EvolutionApiResponse>(
      `/message/sendMedia/${instanceName}`,
      {
        number: formattedPhone,
        mediatype: mediaType,
        media: finalMediaUrl,
        caption: caption || '',
        fileName,
      }
    );
    await registerSentMessage(response.data);
    await recordSentMediaChatMessage({
      instanceName,
      formattedPhone,
      text: caption || '[Mídia]',
      data: response.data,
      mediaUrl: finalMediaUrl,
      mediaType,
      fileName,
    });
    await recordOutboundTraffic(instanceName);
    return response.data;
  } catch (error: unknown) {
    logger.error(
      `Erro ao enviar mensagem de mídia para ${phone}`,
      toEvolutionErrorMeta(error)
    );
    throw new Error(extractEvolutionError(error, 'Falha ao enviar mídia'));
  }
}

/**
 * Envia uma reação (emoji) a uma mensagem específica
 */
export async function sendReaction(
  instanceName: string,
  phone: string,
  messageId: string,
  reaction: string
): Promise<EvolutionApiResponse | null> {
  const formattedPhone = formatPhone(phone);
  const token = getInstanceToken(instanceName);

  try {
    try {
      const goRes = await evolutionClient.post<EvolutionApiResponse>(
        '/message/react',
        {
          number: formattedPhone,
          id: messageId,
          reaction,
          fromMe: false,
        },
        { headers: { apikey: token } }
      );
      return goRes.data;
    } catch {
      // Fallback
    }

    const response = await evolutionClient.post<EvolutionApiResponse>(
      `/message/sendReaction/${instanceName}`,
      {
        key: {
          remoteJid: `${formattedPhone}@s.whatsapp.net`,
          id: messageId,
        },
        reaction,
      }
    );
    return response.data;
  } catch (error: unknown) {
    logger.error(
      `Erro ao enviar reação para ${phone}`,
      toEvolutionErrorMeta(error)
    );
    return null;
  }
}

/**
 * Marca mensagens de um chat como lidas (simula abertura do chat)
 */
export async function markAsRead(
  instanceName: string,
  phone: string
): Promise<void> {
  const formattedPhone = formatPhone(phone);
  const token = getInstanceToken(instanceName);

  try {
    try {
      await evolutionClient.post(
        '/message/markread',
        {
          number: formattedPhone,
          id: ['all'],
        },
        { headers: { apikey: token } }
      );
      return;
    } catch {
      // Fallback
    }

    await evolutionClient.post(`/chat/markMessageAsRead/${instanceName}`, {
      readMessages: [
        {
          remoteJid: `${formattedPhone}@s.whatsapp.net`,
          fromMe: false,
          id: 'all',
        },
      ],
    });
  } catch {
    logger.warn(`[Warmup] Não foi possível marcar como lido para ${phone}`);
  }
}
