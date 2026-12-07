import {
  computeTypingDelay,
  evolutionClient,
  extractEvolutionError,
  formatPhone,
  getInstanceToken,
  recordSentChatMessage,
  registerSentMessage,
  resolvePublicMediaUrl,
} from './client';

/**
 * Envia uma mensagem de texto simples
 */
export async function sendTextMessage(
  instanceName: string,
  phone: string,
  text: string,
  delay?: number,
  quoted?: any
): Promise<any> {
  const formattedPhone = formatPhone(phone);
  const token = getInstanceToken(instanceName);
  const typingDelay = delay ?? computeTypingDelay(text);

  try {
    try {
      const goRes = await evolutionClient.post(
        '/send/text',
        {
          number: formattedPhone,
          text,
          delay: typingDelay,
          ...(quoted ? { quoted } : {}),
        },
        { headers: { apikey: token } }
      );
      await registerSentMessage(goRes.data);
      await recordSentChatMessage(
        instanceName,
        formattedPhone,
        text,
        goRes.data
      );
      return goRes.data;
    } catch (goErr: any) {
      if (goErr?.response?.status && goErr?.response?.status !== 404) {
        const errMsg = extractEvolutionError(
          goErr,
          'Falha ao enviar mensagem de texto'
        );
        throw new Error(errMsg);
      }
    }

    const response = await evolutionClient.post(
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
    return response.data;
  } catch (error: any) {
    console.error(
      `Erro ao enviar mensagem de texto para ${phone}:`,
      error?.response?.data || error.message
    );
    const errMsg = extractEvolutionError(
      error,
      'Falha ao enviar mensagem de texto'
    );
    throw new Error(errMsg);
  }
}

/**
 * Envia uma mensagem de mídia (Imagem, Vídeo, Áudio, Documento)
 */
export async function sendMediaMessage(
  instanceName: string,
  phone: string,
  mediaUrl: string,
  mediaType: 'image' | 'video' | 'audio' | 'document',
  caption?: string
): Promise<any> {
  const formattedPhone = formatPhone(phone);
  const token = getInstanceToken(instanceName);
  const finalMediaUrl = resolvePublicMediaUrl(mediaUrl);

  let fileName = 'file';
  if (mediaType === 'image') {
    fileName = finalMediaUrl.includes('.webp')
      ? 'image.webp'
      : finalMediaUrl.includes('.png')
        ? 'image.png'
        : 'image.jpg';
  } else if (mediaType === 'video') {
    fileName = 'video.mp4';
  } else if (mediaType === 'audio') {
    fileName = 'audio.mp3';
  } else if (mediaType === 'document') {
    fileName = 'document.pdf';
  }

  // No Evolution Go o campo do tipo é "type" (MediaStruct.Type), NÃO "mediaType"
  try {
    const goRes = await evolutionClient.post(
      '/send/media',
      {
        number: formattedPhone,
        url: finalMediaUrl,
        type: mediaType,
        caption: caption || '',
        filename: fileName,
      },
      { headers: { apikey: token } }
    );
    await registerSentMessage(goRes.data);
    return goRes.data;
  } catch (goErr: any) {
    if (goErr?.response?.status && goErr?.response?.status !== 404) {
      const errMsg = extractEvolutionError(goErr, 'Falha ao enviar mídia');
      throw new Error(errMsg);
    }
  }

  try {
    const response = await evolutionClient.post(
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
    return response.data;
  } catch (error: any) {
    console.error(
      `Erro ao enviar mensagem de mídia para ${phone}:`,
      error?.response?.data || error.message
    );
    const errMsg = extractEvolutionError(error, 'Falha ao enviar mídia');
    throw new Error(errMsg);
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
): Promise<any> {
  const formattedPhone = formatPhone(phone);
  const token = getInstanceToken(instanceName);

  try {
    try {
      const goRes = await evolutionClient.post(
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

    const response = await evolutionClient.post(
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
  } catch (error: any) {
    console.error(
      `Erro ao enviar reação para ${phone}:`,
      error?.response?.data || error.message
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
    console.warn(`[Warmup] Não foi possível marcar como lido para ${phone}`);
  }
}
