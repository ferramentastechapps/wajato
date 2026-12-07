import { evolutionApi } from '../../lib/evolution';
import { logger } from '../../lib/logger';
import {
  calculateTypingDelay,
  generateNextWarmupMessage,
  WARMUP_AUDIO_URLS,
  WARMUP_POLLS,
  WARMUP_VCARDS,
} from '../../lib/warmup-ai';
import {
  WARMUP_IMAGE_URLS,
  WARMUP_LOCATIONS,
  WARMUP_STICKER_URLS,
} from './warmup-persona';
import {
  extractErrorStr,
  type ActionContext,
  type ActionExecutionResult,
} from './execute-text-actions';

async function sendAiFallbackText(
  ctx: ActionContext
): Promise<ActionExecutionResult> {
  try {
    const messageText = await generateNextWarmupMessage(
      ctx.personaContext,
      ctx.history,
      ctx.topic
    );
    const typingDelay = calculateTypingDelay(messageText);
    await new Promise((r) => setTimeout(r, typingDelay));
    const res = await evolutionApi.sendTextMessage(
      ctx.sourceInstance,
      ctx.targetPhone,
      messageText
    );
    return {
      status: 'SENT',
      messageType: 'TEXT',
      messageText,
      sentMessageId: res?.key?.id || res?.id || null,
      typingDelay,
      lastError: '',
    };
  } catch (err) {
    return {
      status: 'FAILED',
      messageType: 'TEXT',
      messageText: '',
      sentMessageId: null,
      typingDelay: 1500,
      lastError: extractErrorStr(err),
    };
  }
}

export async function executeStickerAction(
  ctx: ActionContext
): Promise<ActionExecutionResult> {
  const stickerUrl =
    WARMUP_STICKER_URLS[Math.floor(Math.random() * WARMUP_STICKER_URLS.length)];
  const typingDelay = 1000 + Math.random() * 2000;
  await new Promise((r) => setTimeout(r, typingDelay));

  const stickerResult = await evolutionApi.sendSticker(
    ctx.sourceInstance,
    ctx.targetPhone,
    stickerUrl
  );
  if (!stickerResult) {
    return sendAiFallbackText(ctx);
  }
  return {
    status: 'SENT',
    messageType: 'STICKER',
    messageText: '[sticker]',
    sentMessageId: stickerResult?.key?.id || stickerResult?.id || null,
    typingDelay,
    lastError: '',
  };
}

export async function executeAudioAction(
  ctx: ActionContext
): Promise<ActionExecutionResult> {
  const audioUrl =
    WARMUP_AUDIO_URLS[Math.floor(Math.random() * WARMUP_AUDIO_URLS.length)];
  const typingDelay = 3000 + Math.random() * 4000;

  if (ctx.history.length > 0) {
    await evolutionApi.markAsRead(ctx.sourceInstance, ctx.targetPhone);
    await new Promise((r) => setTimeout(r, 400 + Math.random() * 600));
  }
  await new Promise((r) => setTimeout(r, typingDelay));

  try {
    const res = await evolutionApi.sendAudioUrl(
      ctx.sourceInstance,
      ctx.targetPhone,
      audioUrl
    );
    return {
      status: 'SENT',
      messageType: 'AUDIO',
      messageText: '[Mensagem de voz]',
      sentMessageId: res?.key?.id || res?.id || null,
      typingDelay,
      lastError: '',
    };
  } catch (err: unknown) {
    logger.error(
      '[Warmup Worker] Erro ao enviar áudio:',
      err instanceof Error ? err : { error: String(err) }
    );
    const fallback = await sendAiFallbackText(ctx);
    if (fallback.status === 'FAILED') {
      logger.error('[Warmup Worker] Erro no fallback de texto do áudio:', {
        error: fallback.lastError,
      });
    }
    return fallback;
  }
}

export async function executeImageAction(
  ctx: ActionContext
): Promise<ActionExecutionResult> {
  const imageUrl =
    WARMUP_IMAGE_URLS[Math.floor(Math.random() * WARMUP_IMAGE_URLS.length)];
  let caption: string;
  try {
    const context =
      'Gere uma legenda curta de WhatsApp (1 frase) em português para acompanhar o envio de uma foto. Use tom amigável.';
    caption = await generateNextWarmupMessage(context, [], ctx.topic);
  } catch {
    caption = 'Olha que legal essa foto! 📸';
  }

  const typingDelay = 2000 + Math.random() * 3000;
  await new Promise((r) => setTimeout(r, typingDelay));

  try {
    const res = await evolutionApi.sendMediaMessage(
      ctx.sourceInstance,
      ctx.targetPhone,
      imageUrl,
      'image',
      caption
    );
    return {
      status: 'SENT',
      messageType: 'TEXT',
      messageText: `[Foto] ${caption}`,
      sentMessageId: res?.key?.id || res?.id || null,
      typingDelay,
      lastError: '',
    };
  } catch (err: unknown) {
    logger.error(
      '[Warmup Worker] Erro ao enviar imagem:',
      err instanceof Error ? err : { error: String(err) }
    );
    return {
      status: 'FAILED',
      messageType: 'TEXT',
      messageText: caption,
      sentMessageId: null,
      typingDelay,
      lastError: extractErrorStr(err),
    };
  }
}

export async function executeLocationAction(
  ctx: ActionContext
): Promise<ActionExecutionResult> {
  const loc =
    WARMUP_LOCATIONS[Math.floor(Math.random() * WARMUP_LOCATIONS.length)];
  try {
    await evolutionApi.sendTextMessage(
      ctx.sourceInstance,
      ctx.targetPhone,
      'Tô passando por aqui ó, te mando a localização no mapa 📍'
    );
  } catch {
    // non-fatal intro
  }

  const messageText = `[Localização] ${loc.name} - ${loc.addr}`;
  const typingDelay = 1500 + Math.random() * 2000;
  await new Promise((r) => setTimeout(r, typingDelay));

  try {
    const res = await evolutionApi.sendLocationMessage(
      ctx.sourceInstance,
      ctx.targetPhone,
      loc.lat,
      loc.lng,
      loc.name,
      loc.addr
    );
    return {
      status: 'SENT',
      messageType: 'TEXT',
      messageText,
      sentMessageId: res?.key?.id || res?.id || null,
      typingDelay,
      lastError: '',
    };
  } catch (err: unknown) {
    logger.error(
      '[Warmup Worker] Erro ao enviar localização:',
      err instanceof Error ? err : { error: String(err) }
    );
    return {
      status: 'FAILED',
      messageType: 'TEXT',
      messageText,
      sentMessageId: null,
      typingDelay,
      lastError: extractErrorStr(err),
    };
  }
}

export async function executePollAction(
  ctx: ActionContext
): Promise<ActionExecutionResult> {
  const poll = WARMUP_POLLS[Math.floor(Math.random() * WARMUP_POLLS.length)];
  const messageText = `[Enquete] ${poll.name}`;
  const typingDelay = 2000 + Math.random() * 2000;
  await new Promise((r) => setTimeout(r, typingDelay));

  try {
    const res = await evolutionApi.sendPollMessage(
      ctx.sourceInstance,
      ctx.targetPhone,
      poll.name,
      poll.options
    );
    return {
      status: 'SENT',
      messageType: 'TEXT',
      messageText,
      sentMessageId: res?.key?.id || res?.id || null,
      typingDelay,
      lastError: '',
    };
  } catch (err: unknown) {
    logger.error(
      '[Warmup Worker] Erro ao enviar enquete:',
      err instanceof Error ? err : { error: String(err) }
    );
    return {
      status: 'FAILED',
      messageType: 'TEXT',
      messageText,
      sentMessageId: null,
      typingDelay,
      lastError: extractErrorStr(err),
    };
  }
}

export async function executeContactAction(
  ctx: ActionContext
): Promise<ActionExecutionResult> {
  const contact =
    WARMUP_VCARDS[Math.floor(Math.random() * WARMUP_VCARDS.length)];
  const messageText = `[Contato] ${contact.displayName}`;
  try {
    await evolutionApi.sendTextMessage(
      ctx.sourceInstance,
      ctx.targetPhone,
      `Vou te passar o contato da ${contact.displayName}, anota aí! 📇`
    );
  } catch {
    // non-fatal intro
  }

  const typingDelay = 1500 + Math.random() * 1500;
  await new Promise((r) => setTimeout(r, typingDelay));

  try {
    const res = await evolutionApi.sendContactCard(
      ctx.sourceInstance,
      ctx.targetPhone,
      contact.displayName,
      contact.vcard
    );
    return {
      status: 'SENT',
      messageType: 'TEXT',
      messageText,
      sentMessageId: res?.key?.id || res?.id || null,
      typingDelay,
      lastError: '',
    };
  } catch (err: unknown) {
    logger.error(
      '[Warmup Worker] Erro ao enviar contato:',
      err instanceof Error ? err : { error: String(err) }
    );
    return {
      status: 'FAILED',
      messageType: 'TEXT',
      messageText,
      sentMessageId: null,
      typingDelay,
      lastError: extractErrorStr(err),
    };
  }
}
