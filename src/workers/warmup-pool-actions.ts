import { evolutionApi } from '../lib/evolution';
import {
  ChatMessage,
  WARMUP_AUDIO_URLS,
  WARMUP_POLLS,
  WARMUP_REACTIONS,
  WARMUP_VCARDS,
  calculateTypingDelay,
  generateNextWarmupMessage,
} from '../lib/warmup-ai';

export type PoolMessageAction =
  'TEXT' | 'REACTION' | 'STICKER' | 'AUDIO' | 'LOCATION' | 'POLL' | 'CONTACT';

export interface PoolMessageOutcome {
  messageText: string;
  messageType: 'TEXT' | 'EMOJI' | 'REACTION' | 'STICKER' | 'AUDIO';
  typingDelay: number;
  status: string;
  sentMessageId: string | null;
}

const STICKERS = [
  'https://www.gstatic.com/webp/gallery3/1.webp',
  'https://www.gstatic.com/webp/gallery3/2.webp',
  'https://www.gstatic.com/webp/gallery3/3.webp',
];

const WARMUP_LOCATIONS = [
  {
    lat: -23.5505,
    lng: -46.6333,
    name: 'Praça da Sé',
    addr: 'Centro, São Paulo - SP, Brasil',
  },
  {
    lat: -23.5617,
    lng: -46.656,
    name: 'Avenida Paulista',
    addr: 'Bela Vista, São Paulo - SP, Brasil',
  },
  {
    lat: -22.9068,
    lng: -43.1729,
    name: 'Centro do Rio',
    addr: 'Rio de Janeiro - RJ, Brasil',
  },
  {
    lat: -15.7942,
    lng: -47.8822,
    name: 'Esplanada dos Ministérios',
    addr: 'Brasília - DF, Brasil',
  },
  {
    lat: -19.9167,
    lng: -43.9345,
    name: 'Praça da Liberdade',
    addr: 'Funcionários, Belo Horizonte - MG, Brasil',
  },
  {
    lat: -25.4284,
    lng: -49.2733,
    name: 'Jardim Botânico',
    addr: 'Curitiba - PR, Brasil',
  },
];

export function choosePoolMessageAction(): PoolMessageAction {
  const rand = Math.random() * 100;
  if (rand < 80) return 'TEXT';
  if (rand < 88) return 'REACTION';
  if (rand < 93) return 'AUDIO';
  if (rand < 96) return 'STICKER';
  if (rand < 98) return 'POLL';
  if (rand < 99) return 'LOCATION';
  return 'CONTACT';
}

async function sendPoolFallbackText(params: {
  finalSender: string;
  finalReceiver: string;
  targetPhone: string;
  history: ChatMessage[];
  topic: string;
}): Promise<{ messageText: string; typingDelay: number; status: string }> {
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
    return { messageText, typingDelay, status: 'SENT' };
  } catch {
    return { messageText: '', typingDelay: 1500, status: 'FAILED' };
  }
}

export async function executePoolMessageAction(params: {
  action: PoolMessageAction;
  finalSender: string;
  finalReceiver: string;
  targetPhone: string;
  history: ChatMessage[];
  pairLogs: Array<{ messageId: string | null }>;
  topic: string;
}): Promise<PoolMessageOutcome> {
  const {
    action,
    finalSender,
    finalReceiver,
    targetPhone,
    history,
    pairLogs,
    topic,
  } = params;
  let messageText = '';
  let messageType: PoolMessageOutcome['messageType'] = 'TEXT';
  let typingDelay = 1500;
  let status = 'SENT';
  let sentMessageId: string | null = null;

  if (action === 'REACTION' && pairLogs.length > 0) {
    messageType = 'REACTION';
    const reaction =
      WARMUP_REACTIONS[Math.floor(Math.random() * WARMUP_REACTIONS.length)];
    messageText = reaction;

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
    if (!ok) {
      try {
        await evolutionApi.sendTextMessage(finalSender, targetPhone, reaction);
      } catch {
        status = 'FAILED';
      }
    }
  } else if (action === 'STICKER') {
    messageType = 'STICKER';
    messageText = '[sticker]';
    const stickerUrl = STICKERS[Math.floor(Math.random() * STICKERS.length)];
    typingDelay = 1500 + Math.random() * 1500;
    await new Promise((r) => setTimeout(r, typingDelay));

    const ok = await evolutionApi.sendSticker(
      finalSender,
      targetPhone,
      stickerUrl
    );
    if (!ok) {
      const fb = await sendPoolFallbackText({
        finalSender,
        finalReceiver,
        targetPhone,
        history,
        topic,
      });
      messageType = 'TEXT';
      messageText = fb.messageText;
      typingDelay = fb.typingDelay;
      status = fb.status;
    }
  } else if (action === 'AUDIO') {
    messageType = 'AUDIO';
    messageText = '[Mensagem de voz]';
    const audioUrl =
      WARMUP_AUDIO_URLS[Math.floor(Math.random() * WARMUP_AUDIO_URLS.length)];
    typingDelay = 3000 + Math.random() * 4000;

    if (history.length > 0) {
      await evolutionApi.markAsRead(finalSender, targetPhone);
      await new Promise((r) => setTimeout(r, 400 + Math.random() * 600));
    }

    await new Promise((r) => setTimeout(r, typingDelay));
    try {
      await evolutionApi.sendAudioUrl(finalSender, targetPhone, audioUrl);
    } catch (err) {
      console.error('[Warmup Pool] Erro ao enviar áudio:', err);
      const fb = await sendPoolFallbackText({
        finalSender,
        finalReceiver,
        targetPhone,
        history,
        topic,
      });
      messageType = 'TEXT';
      messageText = fb.messageText;
      typingDelay = fb.typingDelay;
      status = fb.status;
    }
  } else if (action === 'LOCATION') {
    messageType = 'TEXT';
    const loc =
      WARMUP_LOCATIONS[Math.floor(Math.random() * WARMUP_LOCATIONS.length)];

    try {
      await evolutionApi.sendTextMessage(
        finalSender,
        targetPhone,
        'Vou te mandar a localização de onde estou agora 📍'
      );
    } catch {}

    messageText = `[Localização] ${loc.name} - ${loc.addr}`;
    typingDelay = 1500 + Math.random() * 2000;
    await new Promise((r) => setTimeout(r, typingDelay));

    try {
      await evolutionApi.sendLocationMessage(
        finalSender,
        targetPhone,
        loc.lat,
        loc.lng,
        loc.name,
        loc.addr
      );
    } catch (err) {
      console.error('[Warmup Pool] Erro ao enviar localização:', err);
      status = 'FAILED';
    }
  } else if (action === 'POLL') {
    messageType = 'TEXT';
    const poll = WARMUP_POLLS[Math.floor(Math.random() * WARMUP_POLLS.length)];
    messageText = `[Enquete] ${poll.name}`;
    typingDelay = 2000 + Math.random() * 2000;
    await new Promise((r) => setTimeout(r, typingDelay));

    try {
      await evolutionApi.sendPollMessage(
        finalSender,
        targetPhone,
        poll.name,
        poll.options
      );
    } catch (err) {
      console.error('[Warmup Pool] Erro ao enviar enquete:', err);
      status = 'FAILED';
    }
  } else if (action === 'CONTACT') {
    messageType = 'TEXT';
    const contact =
      WARMUP_VCARDS[Math.floor(Math.random() * WARMUP_VCARDS.length)];
    messageText = `[Contato] ${contact.displayName}`;

    try {
      await evolutionApi.sendTextMessage(
        finalSender,
        targetPhone,
        'Anote aí o contato que te falei: 📇'
      );
    } catch {}

    typingDelay = 1500 + Math.random() * 1500;
    await new Promise((r) => setTimeout(r, typingDelay));

    try {
      await evolutionApi.sendContactCard(
        finalSender,
        targetPhone,
        contact.displayName,
        contact.vcard
      );
    } catch (err) {
      console.error('[Warmup Pool] Erro ao enviar contato:', err);
      status = 'FAILED';
    }
  } else {
    messageType = 'TEXT';
    const context = `Você é ${finalSender} conversando no WhatsApp com seu amigo ${finalReceiver}. Assunto: ${topic}`;

    if (history.length > 0) {
      await evolutionApi.markAsRead(finalSender, targetPhone);
      await new Promise((r) => setTimeout(r, 500));
    }

    messageText = await generateNextWarmupMessage(context, history, topic);
    typingDelay = calculateTypingDelay(messageText);
    await new Promise((r) => setTimeout(r, typingDelay));

    try {
      const res = await evolutionApi.sendTextMessage(
        finalSender,
        targetPhone,
        messageText
      );
      sentMessageId = res?.key?.id || null;
    } catch (err) {
      console.error('[Warmup Pool] Erro de envio:', err);
      status = 'FAILED';
    }
  }

  return { messageText, messageType, typingDelay, status, sentMessageId };
}
