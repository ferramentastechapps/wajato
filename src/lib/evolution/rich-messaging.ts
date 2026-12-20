import { logger } from '../logger';
import { prisma } from '../prisma';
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
import { findChats } from './queries';
import { toEvolutionErrorMeta, type EvolutionApiResponse } from './types';

async function resolveStatusJidList(
  instanceName: string,
  targetPhone?: string
): Promise<{ list: string[]; cleanPhone: string }> {
  const cleanPhone = targetPhone ? targetPhone.replace(/\D/g, '') : '';
  if (cleanPhone) {
    return { list: [cleanPhone], cleanPhone };
  }
  const chats = await findChats(instanceName);
  const realChat = chats.find(
    (c) =>
      c.remoteJid &&
      c.remoteJid !== '0@s.whatsapp.net' &&
      !c.remoteJid.includes('@g.us')
  );
  if (realChat?.remoteJid) {
    return { list: [realChat.remoteJid.split('@')[0]], cleanPhone };
  }
  const dbContact = await prisma.contact.findFirst({
    where: { phone: { not: '' } },
  });
  if (dbContact) {
    return { list: [dbContact.phone.replace(/\D/g, '')], cleanPhone };
  }
  return { list: ['5511999999999'], cleanPhone };
}

/**
 * Envia um áudio via URL como PTT (Push to Talk — Nota de Voz nativa)
 */
export async function sendAudioUrl(
  instanceName: string,
  phone: string,
  audioUrl: string,
  transcript?: string
): Promise<EvolutionApiResponse | null> {
  const formattedPhone = formatPhone(phone);
  const token = getInstanceToken(instanceName);
  const finalAudioUrl = resolvePublicMediaUrl(audioUrl);
  const isOgg = finalAudioUrl.toLowerCase().includes('.ogg');
  const mimeType = isOgg ? 'audio/ogg' : 'audio/mpeg';
  const fileName = isOgg ? 'audio.ogg' : 'audio.mp3';

  const afterSend = async (resData: EvolutionApiResponse | null) => {
    await registerSentMessage(resData);
    await recordSentMediaChatMessage({
      instanceName,
      formattedPhone,
      text: transcript || '[Áudio]',
      data: resData,
      mediaUrl: audioUrl,
      mediaType: 'audio',
      mimeType,
      fileName,
    });
    await recordOutboundTraffic(instanceName);
  };

  try {
    await sentMessagesCache.markPendingSend(formattedPhone, transcript || null);
    try {
      const goData = await postEvolutionGoWithJidFallback<EvolutionApiResponse>(
        '/send/media',
        {
          number: formattedPhone,
          url: finalAudioUrl,
          type: 'audio',
          filename: fileName,
        },
        token
      );
      await afterSend(goData);
      return goData;
    } catch {
      // Fallback
    }

    try {
      await evolutionClient.post(`/chat/presence/${instanceName}`, {
        number: `${formattedPhone}@s.whatsapp.net`,
        options: { presence: 'recording', delay: 1500 },
      });
    } catch {
      /* não crítico */
    }

    const response = await evolutionClient.post<EvolutionApiResponse>(
      `/message/sendWhatsAppAudio/${instanceName}`,
      {
        number: formattedPhone,
        audio: finalAudioUrl,
        options: { encoding: true, delay: 1000 },
      }
    );
    await afterSend(response.data);
    return response.data;
  } catch {
    try {
      const response = await evolutionClient.post<EvolutionApiResponse>(
        `/message/sendMedia/${instanceName}`,
        {
          number: formattedPhone,
          mediatype: 'audio',
          media: finalAudioUrl,
          mimetype: 'audio/ogg; codecs=opus',
          ptt: true,
          options: { presence: 'recording', delay: 1500 },
        }
      );
      await afterSend(response.data);
      return response.data;
    } catch (fallbackError: unknown) {
      logger.error(
        `Erro ao enviar áudio PTT para ${phone}`,
        toEvolutionErrorMeta(fallbackError)
      );
      throw new Error(
        extractEvolutionError(fallbackError, 'Falha ao enviar áudio PTT')
      );
    }
  }
}

/**
 * Envia um sticker via URL (.webp)
 */
export async function sendSticker(
  instanceName: string,
  phone: string,
  stickerUrl: string
): Promise<EvolutionApiResponse | null> {
  const formattedPhone = formatPhone(phone);
  const token = getInstanceToken(instanceName);
  const finalStickerUrl = resolvePublicMediaUrl(stickerUrl);

  try {
    await sentMessagesCache.markPendingSend(formattedPhone, null);
    try {
      const goData = await postEvolutionGoWithJidFallback<EvolutionApiResponse>(
        '/send/sticker',
        { number: formattedPhone, sticker: finalStickerUrl },
        token
      );
      await registerSentMessage(goData);
      await recordOutboundTraffic(instanceName);
      return goData;
    } catch {
      // Fallback
    }

    const response = await evolutionClient.post<EvolutionApiResponse>(
      `/message/sendSticker/${instanceName}`,
      {
        number: formattedPhone,
        stickerMessage: { image: finalStickerUrl },
      }
    );
    await registerSentMessage(response.data);
    await recordOutboundTraffic(instanceName);
    return response.data;
  } catch (error: unknown) {
    logger.error(
      `Erro ao enviar sticker para ${phone}`,
      toEvolutionErrorMeta(error)
    );
    return null;
  }
}

/**
 * Posta um Story/Status de texto, imagem ou vídeo.
 * CORREÇÃO: statusJidList deve conter JIDs completos com @s.whatsapp.net.
 */
export async function sendStatusUpdate(
  instanceName: string,
  text: string,
  ...extra: [
    statusType?: 'text' | 'image' | 'video',
    targetPhone?: string,
    mediaUrl?: string,
  ]
): Promise<EvolutionApiResponse | null> {
  const [statusType = 'text', targetPhone, mediaUrl] = extra;
  const token = getInstanceToken(instanceName);

  try {
    if (statusType === 'text') {
      try {
        const goRes = await evolutionClient.post<EvolutionApiResponse>(
          '/send/status/text',
          { text },
          { headers: { apikey: token } }
        );
        await registerSentMessage(goRes.data);
        return goRes.data;
      } catch {
        // Fallback
      }
    }

    const { list: statusJidList, cleanPhone } = await resolveStatusJidList(
      instanceName,
      targetPhone
    );
    const payload: Record<string, unknown> = {
      type: statusType,
      backgroundColor: '#2563eb',
      font: 2,
      statusJidList,
      allContacts: !cleanPhone,
      ...(statusType === 'text'
        ? { content: text }
        : { content: mediaUrl || '', caption: text }),
    };

    const response = await evolutionClient.post<EvolutionApiResponse>(
      `/message/sendStatus/${instanceName}`,
      payload
    );
    await registerSentMessage(response.data);
    return response.data;
  } catch (error: unknown) {
    logger.error(
      `Erro ao postar status para ${instanceName}`,
      toEvolutionErrorMeta(error)
    );
    throw new Error(extractEvolutionError(error, 'Erro ao postar status'));
  }
}

/**
 * Envia uma enquete nativa do WhatsApp.
 */
export async function sendPollMessage(
  instanceName: string,
  phone: string,
  question: string,
  ...extra: [options: string[], selectableCount?: number]
): Promise<EvolutionApiResponse | null> {
  const [options, selectableCount = 1] = extra;
  try {
    const formattedPhone = formatPhone(phone);
    const response = await evolutionClient.post<EvolutionApiResponse>(
      `/message/sendPoll/${instanceName}`,
      {
        number: formattedPhone,
        name: question,
        selectableCount,
        values: options,
        options: { delay: 1200, presence: 'composing' },
      }
    );
    await registerSentMessage(response.data);
    await recordOutboundTraffic(instanceName);
    return response.data;
  } catch (error: unknown) {
    logger.error(
      `Erro ao enviar enquete para ${phone}`,
      toEvolutionErrorMeta(error)
    );
    return null;
  }
}

/**
 * Compartilha um contato (vCard) — comportamento humano de indicar pessoas.
 */
export async function sendContactCard(
  instanceName: string,
  phone: string,
  displayName: string,
  vcard: string
): Promise<EvolutionApiResponse | null> {
  try {
    const formattedPhone = formatPhone(phone);
    const response = await evolutionClient.post<EvolutionApiResponse>(
      `/message/sendContact/${instanceName}`,
      {
        number: formattedPhone,
        contact: [{ fullName: displayName, wuid: '', phoneNumber: vcard }],
        options: { delay: 800 },
      }
    );
    await registerSentMessage(response.data);
    await recordOutboundTraffic(instanceName);
    return response.data;
  } catch (error: unknown) {
    logger.error(
      `Erro ao enviar contato para ${phone}`,
      toEvolutionErrorMeta(error)
    );
    return null;
  }
}

/**
 * Envia uma localização geográfica com texto introdutório natural.
 */
export async function sendLocationMessage(
  instanceName: string,
  phone: string,
  latitude: number,
  ...extra: [longitude: number, name: string, address: string]
): Promise<EvolutionApiResponse | null> {
  const [longitude, name, address] = extra;
  try {
    const formattedPhone = formatPhone(phone);
    const response = await evolutionClient.post<EvolutionApiResponse>(
      `/message/sendLocation/${instanceName}`,
      {
        number: formattedPhone,
        latitude,
        longitude,
        name,
        address,
        options: { delay: 1200 },
      }
    );
    await registerSentMessage(response.data);
    await recordOutboundTraffic(instanceName);
    return response.data;
  } catch (error: unknown) {
    logger.error(
      `Erro ao enviar localização para ${phone}`,
      toEvolutionErrorMeta(error)
    );
    return null;
  }
}

export interface WhatsAppInteractiveButton {
  type: 'reply' | 'copy' | 'url' | 'call' | 'pix';
  displayText: string;
  id?: string;
  copyCode?: string;
  url?: string;
  phoneNumber?: string;
}

export interface SendButtonMessageInput {
  title: string;
  description: string;
  footer: string;
  buttons: WhatsAppInteractiveButton[];
  delay?: number;
  recordText?: string;
}

/**
 * Envia mensagem interativa com botões (ex: type='copy' para copiar código/usuário/senha no WhatsApp).
 */
export async function sendButtonMessage(
  instanceName: string,
  phone: string,
  params: SendButtonMessageInput
): Promise<EvolutionApiResponse | null> {
  const formattedPhone = formatPhone(phone);
  const token = getInstanceToken(instanceName);
  const typingDelay = params.delay ?? computeTypingDelay(params.description);
  const bodyToRecord =
    params.recordText || `${params.title}\n\n${params.description}`.trim();

  try {
    await sentMessagesCache.markPendingSend(formattedPhone, bodyToRecord);
    const goData = await postEvolutionGoWithJidFallback<EvolutionApiResponse>(
      '/send/button',
      {
        number: formattedPhone,
        title: params.title,
        description: params.description,
        footer: params.footer,
        buttons: params.buttons,
        delay: typingDelay,
      },
      token
    );
    await registerSentMessage(goData);
    await recordSentChatMessage(
      instanceName,
      formattedPhone,
      bodyToRecord,
      goData
    );
    await recordOutboundTraffic(instanceName);
    return goData;
  } catch (error: unknown) {
    logger.warn(`Erro ao enviar mensagem com botões para ${phone}`, {
      error: extractEvolutionError(
        error,
        'Falha ao enviar mensagem com botões'
      ),
    });
    throw new Error(
      extractEvolutionError(error, 'Falha ao enviar mensagem com botões')
    );
  }
}
