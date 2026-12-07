import { evolutionApi } from '../../lib/evolution';
import {
  calculateTypingDelay,
  generateContextualEmoji,
  generateNextWarmupMessage,
  WARMUP_REACTIONS,
  type ChatMessage,
} from '../../lib/warmup-ai';
import { WARMUP_IMAGE_URLS, WARMUP_STATUS_TEXTS } from './warmup-persona';

export interface ActionExecutionResult {
  status: string;
  messageType: 'TEXT' | 'EMOJI' | 'REACTION' | 'STICKER' | 'AUDIO';
  messageText: string;
  sentMessageId: string | null;
  typingDelay: number;
  lastError: string;
}

export interface ActionContext {
  campaign: any;
  sourceInstance: string;
  targetPhone: string;
  personaContext: string;
  history: ChatMessage[];
  topic: string;
  isNamoro: boolean;
  logs: Array<{
    fromInstance: string;
    message: string;
    messageId: string | null;
  }>;
}

export function extractErrorStr(err: unknown): string {
  return (err as any)?.message || JSON.stringify(err) || String(err);
}

export async function executeEmojiAction(
  ctx: ActionContext
): Promise<ActionExecutionResult> {
  const typingDelay = 800 + Math.random() * 1200;
  const lastMsgText = ctx.logs[0]?.message || '';
  const messageText = await generateContextualEmoji(lastMsgText, ctx.isNamoro);

  await new Promise((r) => setTimeout(r, typingDelay));
  try {
    const res = await evolutionApi.sendTextMessage(
      ctx.sourceInstance,
      ctx.targetPhone,
      messageText
    );
    return {
      status: 'SENT',
      messageType: 'EMOJI',
      messageText,
      sentMessageId: res?.key?.id || res?.id || null,
      typingDelay,
      lastError: '',
    };
  } catch (err) {
    console.error('[Warmup Worker] Erro ao enviar emoji:', err);
    return {
      status: 'FAILED',
      messageType: 'EMOJI',
      messageText,
      sentMessageId: null,
      typingDelay,
      lastError: extractErrorStr(err),
    };
  }
}

export async function executeReactionAction(
  ctx: ActionContext
): Promise<ActionExecutionResult> {
  const reaction =
    WARMUP_REACTIONS[Math.floor(Math.random() * WARMUP_REACTIONS.length)];
  await evolutionApi.markAsRead(ctx.sourceInstance, ctx.targetPhone);
  await new Promise((r) => setTimeout(r, 500 + Math.random() * 1000));

  const lastReceivedLog = ctx.logs.find(
    (l) => l.fromInstance !== ctx.sourceInstance && l.messageId
  );
  const targetMessageId = lastReceivedLog?.messageId || null;

  let reactionSuccess = false;
  if (targetMessageId) {
    reactionSuccess = !!(await evolutionApi.sendReaction(
      ctx.sourceInstance,
      ctx.targetPhone,
      targetMessageId,
      reaction
    ));
  }

  let status = 'SENT';
  let sentMessageId: string | null = null;
  let lastError = '';

  if (!reactionSuccess) {
    try {
      const res = await evolutionApi.sendTextMessage(
        ctx.sourceInstance,
        ctx.targetPhone,
        reaction
      );
      sentMessageId = res?.key?.id || res?.id || null;
    } catch (err) {
      status = 'FAILED';
      lastError = extractErrorStr(err);
    }
  }

  return {
    status,
    messageType: 'REACTION',
    messageText: reaction,
    sentMessageId,
    typingDelay: 1500,
    lastError,
  };
}

export async function executeTextAction(
  ctx: ActionContext
): Promise<ActionExecutionResult> {
  if (ctx.history.length > 0) {
    await evolutionApi.markAsRead(ctx.sourceInstance, ctx.targetPhone);
    await new Promise((r) => setTimeout(r, 300 + Math.random() * 700));
  }

  let messageText: string;
  try {
    messageText = await generateNextWarmupMessage(
      ctx.personaContext,
      ctx.history,
      ctx.topic
    );
  } catch (genErr: any) {
    console.warn(
      '[Warmup Worker] Falha ao gerar texto com IA, usando fallback:',
      genErr?.message
    );
    messageText = ctx.isNamoro
      ? 'Oi vida, tudo bem com vc? ❤️'
      : 'Opa, tudo bem? Como tão as coisas?';
  }

  const typingDelay = calculateTypingDelay(messageText);
  console.log(
    `[Warmup Worker] Texto pronto para envio: "${messageText.substring(0, 50)}..." | Typing: ${Math.round(typingDelay / 1000)}s`
  );
  await new Promise((r) => setTimeout(r, typingDelay));

  try {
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
    console.error('[Warmup Worker] Erro ao enviar texto:', err);
    return {
      status: 'FAILED',
      messageType: 'TEXT',
      messageText,
      sentMessageId: null,
      typingDelay,
      lastError: (err as any)?.message || JSON.stringify(err) || '',
    };
  }
}

export async function executeStatusAction(
  ctx: ActionContext
): Promise<ActionExecutionResult> {
  if (!ctx.campaign.enableStatus) {
    return executeTextAction(ctx);
  }

  const statusCfg = ctx.campaign.statusType as string;
  const sType =
    statusCfg === 'random'
      ? Math.random() > 0.5
        ? 'image'
        : 'text'
      : statusCfg === 'image'
        ? 'image'
        : 'text';

  const statusText =
    WARMUP_STATUS_TEXTS[Math.floor(Math.random() * WARMUP_STATUS_TEXTS.length)];
  const imageUrl =
    sType === 'image'
      ? WARMUP_IMAGE_URLS[Math.floor(Math.random() * WARMUP_IMAGE_URLS.length)]
      : undefined;

  const messageText = `[Status - ${sType.toUpperCase()}] ${statusText}`;
  const typingDelay = 1000 + Math.random() * 1000;
  await new Promise((r) => setTimeout(r, typingDelay));

  try {
    await evolutionApi.sendStatusUpdate(
      ctx.sourceInstance,
      statusText,
      sType,
      ctx.targetPhone,
      imageUrl
    );
    return {
      status: 'SENT',
      messageType: 'TEXT',
      messageText,
      sentMessageId: null,
      typingDelay,
      lastError: '',
    };
  } catch (err) {
    console.error('[Warmup Worker] Erro ao postar status:', err);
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
