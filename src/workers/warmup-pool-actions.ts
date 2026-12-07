import { WarmupMessageType } from '@prisma/client';
import { evolutionApi } from '../lib/evolution';
import { logger } from '../lib/logger';
import {
  ChatMessage,
  WARMUP_AUDIO_URLS,
  WARMUP_REACTIONS,
  calculateTypingDelay,
  generateNextWarmupMessage,
} from '../lib/warmup-ai';
import {
  executePoolContact,
  executePoolLocation,
  executePoolPoll,
} from './warmup-pool-rich-actions';

export type PoolMessageAction =
  'TEXT' | 'REACTION' | 'STICKER' | 'AUDIO' | 'LOCATION' | 'POLL' | 'CONTACT';

export interface PoolMessageOutcome {
  messageText: string;
  messageType: WarmupMessageType;
  typingDelay: number;
  status: string;
  sentMessageId: string | null;
}

export interface PoolActionParams {
  action: PoolMessageAction;
  finalSender: string;
  finalReceiver: string;
  targetPhone: string;
  history: ChatMessage[];
  pairLogs: Array<{ messageId: string | null }>;
  topic: string;
}

const STICKERS = [
  'https://www.gstatic.com/webp/gallery3/1.webp',
  'https://www.gstatic.com/webp/gallery3/2.webp',
  'https://www.gstatic.com/webp/gallery3/3.webp',
];

const POOL_ACTION_THRESHOLDS: Array<[number, PoolMessageAction]> = [
  [80, 'TEXT'],
  [88, 'REACTION'],
  [93, 'AUDIO'],
  [96, 'STICKER'],
  [98, 'POLL'],
  [99, 'LOCATION'],
];

export function choosePoolMessageAction(): PoolMessageAction {
  const rand = Math.random() * 100;
  const matched = POOL_ACTION_THRESHOLDS.find(([limit]) => rand < limit);
  return matched ? matched[1] : 'CONTACT';
}

async function sendPoolFallbackText(
  params: PoolActionParams
): Promise<PoolMessageOutcome> {
  const { finalSender, finalReceiver, targetPhone, history, topic } = params;
  try {
    const context = `Você é ${finalSender} conversando no WhatsApp com seu amigo ${finalReceiver}. Assunto: ${topic}`;
    const messageText = await generateNextWarmupMessage(
      context,
      history,
      topic
    );
    const typingDelay = calculateTypingDelay(messageText);
    await new Promise((r) => setTimeout(r, typingDelay));
    await evolutionApi.sendTextMessage(finalSender, targetPhone, messageText);
    return {
      messageText,
      messageType: 'TEXT',
      typingDelay,
      status: 'SENT',
      sentMessageId: null,
    };
  } catch {
    return {
      messageText: '',
      messageType: 'TEXT',
      typingDelay: 1500,
      status: 'FAILED',
      sentMessageId: null,
    };
  }
}

async function executePoolReaction(
  params: PoolActionParams
): Promise<PoolMessageOutcome> {
  const { finalSender, targetPhone, pairLogs } = params;
  const reaction =
    WARMUP_REACTIONS[Math.floor(Math.random() * WARMUP_REACTIONS.length)];

  await evolutionApi.markAsRead(finalSender, targetPhone);
  await new Promise((r) => setTimeout(r, 600));

  const lastMessageId = pairLogs[pairLogs.length - 1].messageId;
  const ok = lastMessageId
    ? await evolutionApi.sendReaction(
        finalSender,
        targetPhone,
        lastMessageId,
        reaction
      )
    : false;
  let status = 'SENT';
  if (!ok) {
    try {
      await evolutionApi.sendTextMessage(finalSender, targetPhone, reaction);
    } catch {
      status = 'FAILED';
    }
  }
  return {
    messageText: reaction,
    messageType: 'REACTION',
    typingDelay: 1500,
    status,
    sentMessageId: null,
  };
}

async function executePoolSticker(
  params: PoolActionParams
): Promise<PoolMessageOutcome> {
  const { finalSender, targetPhone } = params;
  const stickerUrl = STICKERS[Math.floor(Math.random() * STICKERS.length)];
  const typingDelay = 1500 + Math.random() * 1500;
  await new Promise((r) => setTimeout(r, typingDelay));

  const ok = await evolutionApi.sendSticker(
    finalSender,
    targetPhone,
    stickerUrl
  );
  if (!ok) return sendPoolFallbackText(params);
  return {
    messageText: '[sticker]',
    messageType: 'STICKER',
    typingDelay,
    status: 'SENT',
    sentMessageId: null,
  };
}

async function executePoolAudio(
  params: PoolActionParams
): Promise<PoolMessageOutcome> {
  const { finalSender, targetPhone, history } = params;
  const audioUrl =
    WARMUP_AUDIO_URLS[Math.floor(Math.random() * WARMUP_AUDIO_URLS.length)];
  const typingDelay = 3000 + Math.random() * 4000;

  if (history.length > 0) {
    await evolutionApi.markAsRead(finalSender, targetPhone);
    await new Promise((r) => setTimeout(r, 400 + Math.random() * 600));
  }
  await new Promise((r) => setTimeout(r, typingDelay));

  try {
    await evolutionApi.sendAudioUrl(finalSender, targetPhone, audioUrl);
    return {
      messageText: '[Mensagem de voz]',
      messageType: 'AUDIO',
      typingDelay,
      status: 'SENT',
      sentMessageId: null,
    };
  } catch (err: unknown) {
    logger.error(
      '[Warmup Pool] Erro ao enviar áudio:',
      err instanceof Error ? err : { error: String(err) }
    );
    return sendPoolFallbackText(params);
  }
}

async function executePoolText(
  params: PoolActionParams
): Promise<PoolMessageOutcome> {
  const { finalSender, finalReceiver, targetPhone, history, topic } = params;
  const context = `Você é ${finalSender} conversando no WhatsApp com seu amigo ${finalReceiver}. Assunto: ${topic}`;

  if (history.length > 0) {
    await evolutionApi.markAsRead(finalSender, targetPhone);
    await new Promise((r) => setTimeout(r, 500));
  }

  const messageText = await generateNextWarmupMessage(context, history, topic);
  const typingDelay = calculateTypingDelay(messageText);
  await new Promise((r) => setTimeout(r, typingDelay));

  let status = 'SENT';
  let sentMessageId: string | null = null;
  try {
    const res = await evolutionApi.sendTextMessage(
      finalSender,
      targetPhone,
      messageText
    );
    sentMessageId = res?.key?.id || null;
  } catch (err: unknown) {
    logger.error(
      '[Warmup Pool] Erro de envio:',
      err instanceof Error ? err : { error: String(err) }
    );
    status = 'FAILED';
  }

  return {
    messageText,
    messageType: 'TEXT',
    typingDelay,
    status,
    sentMessageId,
  };
}

export async function executePoolMessageAction(
  params: PoolActionParams
): Promise<PoolMessageOutcome> {
  if (params.action === 'REACTION' && params.pairLogs.length > 0) {
    return executePoolReaction(params);
  }

  const handlers: Record<
    Exclude<PoolMessageAction, 'REACTION'>,
    (p: PoolActionParams) => Promise<PoolMessageOutcome>
  > = {
    STICKER: executePoolSticker,
    AUDIO: executePoolAudio,
    LOCATION: executePoolLocation,
    POLL: executePoolPoll,
    CONTACT: executePoolContact,
    TEXT: executePoolText,
  };

  const key = params.action === 'REACTION' ? 'TEXT' : params.action;
  return handlers[key](params);
}
