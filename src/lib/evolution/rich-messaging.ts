import { prisma } from '../prisma';
import {
  evolutionClient,
  extractEvolutionError,
  formatPhone,
  getInstanceToken,
  registerSentMessage,
  resolvePublicMediaUrl,
} from './client';
import { findChats } from './queries';

/**
 * Envia um áudio via URL como PTT (Push to Talk — Nota de Voz nativa)
 */
export async function sendAudioUrl(
  instanceName: string,
  phone: string,
  audioUrl: string
): Promise<any> {
  const formattedPhone = formatPhone(phone);
  const token = getInstanceToken(instanceName);
  const finalAudioUrl = resolvePublicMediaUrl(audioUrl);

  try {
    try {
      const goRes = await evolutionClient.post(
        '/send/media',
        {
          number: formattedPhone,
          url: finalAudioUrl,
          type: 'audio',
        },
        { headers: { apikey: token } }
      );
      await registerSentMessage(goRes.data);
      return goRes.data;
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

    const response = await evolutionClient.post(
      `/message/sendWhatsAppAudio/${instanceName}`,
      {
        number: formattedPhone,
        audio: finalAudioUrl,
        options: {
          encoding: true,
          delay: 1000,
        },
      }
    );
    await registerSentMessage(response.data);
    return response.data;
  } catch {
    try {
      const response = await evolutionClient.post(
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
      await registerSentMessage(response.data);
      return response.data;
    } catch (fallbackError: any) {
      console.error(
        `Erro ao enviar áudio PTT para ${phone}:`,
        fallbackError?.response?.data || fallbackError.message
      );
      const errMsg = extractEvolutionError(
        fallbackError,
        'Falha ao enviar áudio PTT'
      );
      throw new Error(errMsg);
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
): Promise<any> {
  const formattedPhone = formatPhone(phone);
  const token = getInstanceToken(instanceName);
  const finalStickerUrl = resolvePublicMediaUrl(stickerUrl);

  try {
    try {
      const goRes = await evolutionClient.post(
        '/send/sticker',
        {
          number: formattedPhone,
          sticker: finalStickerUrl,
        },
        { headers: { apikey: token } }
      );
      await registerSentMessage(goRes.data);
      return goRes.data;
    } catch {
      // Fallback
    }

    const response = await evolutionClient.post(
      `/message/sendSticker/${instanceName}`,
      {
        number: formattedPhone,
        stickerMessage: {
          image: finalStickerUrl,
        },
      }
    );
    await registerSentMessage(response.data);
    return response.data;
  } catch (error: any) {
    console.error(
      `Erro ao enviar sticker para ${phone}:`,
      error?.response?.data || error.message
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
  statusType: 'text' | 'image' | 'video' = 'text',
  targetPhone?: string,
  mediaUrl?: string
): Promise<any> {
  const token = getInstanceToken(instanceName);

  try {
    if (statusType === 'text') {
      try {
        const goRes = await evolutionClient.post(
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

    const cleanPhone = targetPhone ? targetPhone.replace(/\D/g, '') : '';
    let statusJidList: string[] = [];
    if (cleanPhone) {
      statusJidList = [cleanPhone];
    } else {
      const chats = await findChats(instanceName);
      const realChat = chats.find(
        (c) =>
          c.remoteJid &&
          c.remoteJid !== '0@s.whatsapp.net' &&
          !c.remoteJid.includes('@g.us')
      );
      if (realChat) {
        statusJidList = [realChat.remoteJid.split('@')[0]];
      } else {
        const dbContact = await prisma.contact.findFirst({
          where: { phone: { not: '' } },
        });
        if (dbContact) {
          statusJidList = [dbContact.phone.replace(/\D/g, '')];
        }
      }
    }

    if (statusJidList.length === 0) {
      statusJidList = ['5511999999999'];
    }

    const payload: any = {
      type: statusType,
      backgroundColor: '#2563eb',
      font: 2,
      statusJidList,
      allContacts: !cleanPhone,
    };

    if (statusType === 'text') {
      payload.content = text;
    } else {
      payload.content = mediaUrl || '';
      payload.caption = text;
    }

    const response = await evolutionClient.post(
      `/message/sendStatus/${instanceName}`,
      payload
    );
    await registerSentMessage(response.data);
    return response.data;
  } catch (error: any) {
    console.error(
      `Erro ao postar status para ${instanceName}:`,
      error?.response?.data || error.message
    );
    const errMsg =
      error?.response?.data?.response?.message?.[0] ||
      error?.response?.data?.message ||
      error.message;
    throw new Error(errMsg);
  }
}

/**
 * Envia uma enquete nativa do WhatsApp.
 */
export async function sendPollMessage(
  instanceName: string,
  phone: string,
  question: string,
  options: string[],
  selectableCount = 1
): Promise<any> {
  try {
    const formattedPhone = formatPhone(phone);
    const response = await evolutionClient.post(
      `/message/sendPoll/${instanceName}`,
      {
        number: formattedPhone,
        name: question,
        selectableCount,
        values: options,
        options: {
          delay: 1200,
          presence: 'composing',
        },
      }
    );
    await registerSentMessage(response.data);
    return response.data;
  } catch (error: any) {
    console.error(
      `Erro ao enviar enquete para ${phone}:`,
      error?.response?.data || error.message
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
): Promise<any> {
  try {
    const formattedPhone = formatPhone(phone);
    const response = await evolutionClient.post(
      `/message/sendContact/${instanceName}`,
      {
        number: formattedPhone,
        contact: [
          {
            fullName: displayName,
            wuid: '',
            phoneNumber: vcard,
          },
        ],
        options: { delay: 800 },
      }
    );
    await registerSentMessage(response.data);
    return response.data;
  } catch (error: any) {
    console.error(
      `Erro ao enviar contato para ${phone}:`,
      error?.response?.data || error.message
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
  longitude: number,
  name: string,
  address: string
): Promise<any> {
  try {
    const formattedPhone = formatPhone(phone);
    const response = await evolutionClient.post(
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
    return response.data;
  } catch (error: any) {
    console.error(
      `Erro ao enviar localização para ${phone}:`,
      error?.response?.data || error.message
    );
    return null;
  }
}
