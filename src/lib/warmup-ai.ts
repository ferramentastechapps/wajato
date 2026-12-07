/**
 * warmup-ai.ts
 * Geração de mensagens humanas para aquecimento via IA (Luna, Gemini, Groq ou OpenRouter).
 */
import { logger } from './logger';
import {
  QUICK_EMOJI_RESPONSES,
  WARMUP_AUDIO_URLS,
  WARMUP_POLLS,
  WARMUP_REACTIONS,
  WARMUP_VCARDS,
} from './warmup-ai/warmup-media-catalog';
import {
  type ChatMessage,
  buildSpintaxWarmupFallback,
  calculateTypingDelay,
  isNamoroPersona,
  mergeConsecutiveRoles,
  processSpintax,
  sanitizeAIMessage,
  selectConversationTopic,
} from './warmup-ai/warmup-spintax-and-fallback';
import {
  generateContextualEmoji,
  getGenAIInstance,
  requestWarmupCompletion,
  resolveWarmupApiKey,
} from './warmup-ai/warmup-ai-providers';

export {
  WARMUP_AUDIO_URLS,
  WARMUP_POLLS,
  WARMUP_VCARDS,
  QUICK_EMOJI_RESPONSES,
  WARMUP_REACTIONS,
  processSpintax,
  selectConversationTopic,
  mergeConsecutiveRoles,
  generateContextualEmoji,
  getGenAIInstance,
  calculateTypingDelay,
  type ChatMessage,
};

function getBrtTemporalContext() {
  const nowBRT = new Date(Date.now() - 3 * 60 * 60 * 1000);
  const hourBRT = nowBRT.getUTCHours();
  const weekDayPT = [
    'domingo',
    'segunda-feira',
    'terça-feira',
    'quarta-feira',
    'quinta-feira',
    'sexta-feira',
    'sábado',
  ][nowBRT.getUTCDay()];
  const isWeekend = nowBRT.getUTCDay() === 0 || nowBRT.getUTCDay() === 6;
  const periodoBRT =
    hourBRT >= 5 && hourBRT < 12
      ? 'manhã'
      : hourBRT >= 12 && hourBRT < 18
        ? 'tarde'
        : 'noite';
  const saudacaoBRT =
    hourBRT >= 5 && hourBRT < 12
      ? 'Bom dia'
      : hourBRT >= 12 && hourBRT < 18
        ? 'Boa tarde'
        : 'Boa noite';
  const topicsByPeriod =
    periodoBRT === 'manhã'
      ? 'café, trabalho, academia, planos do dia, trânsito, notícias'
      : periodoBRT === 'tarde'
        ? 'almoço, trabalho, reunião, cansaço, tempo, esporte'
        : 'série, filme, jantar, sono, saudade, planos de amanhã, relaxar';

  return {
    hourBRT,
    weekDayPT,
    isWeekend,
    periodoBRT,
    saudacaoBRT,
    topicsByPeriod,
  };
}

function buildWarmupSystemInstruction(opts: {
  context: string;
  isNamoro: boolean;
  historyHasFeriado: boolean;
  topic?: string;
  temporal: ReturnType<typeof getBrtTemporalContext>;
}): string {
  const { context, isNamoro, historyHasFeriado, topic, temporal } = opts;
  const {
    hourBRT,
    weekDayPT,
    isWeekend,
    periodoBRT,
    saudacaoBRT,
    topicsByPeriod,
  } = temporal;

  return `FORMATO OBRIGATÓRIO: Texto puro apenas. ZERO tags HTML (proibido: <blockquote>, <b>, <p>, qualquer tag). ZERO Markdown (proibido: **, __, \`código\`, > citação). ZERO colchetes de citação ([1], [cite]). Se você usar qualquer desses formatos, a mensagem será bloqueada.

Você está simulando uma conversa de WhatsApp casual e autêntica entre ${isNamoro ? 'um casal de namorados brasileiros em um relacionamento carinhoso' : 'dois amigos brasileiros'}.
Seu objetivo é fazer o algoritmo do WhatsApp acreditar que isso é uma conversa REAL entre pessoas.
NUNCA diga que é uma IA, robô ou assistente virtual. Responda sempre como uma pessoa real brasileira no WhatsApp.

CONTEXTO TEMPORAL REAL — OBRIGATÓRIO:
- Hoje é ${weekDayPT}${isWeekend ? ' (fim de semana)' : ' (dia útil)'}.
- Agora são ${hourBRT}h (${periodoBRT}) no Brasil.
- Saudação correta agora: "${saudacaoBRT}". JAMAIS use "Bom dia" à noite ou "Boa noite" de manhã.
- PROIBIDO mencionar "feriado"${historyHasFeriado ? '' : ' — não existe feriado hoje'}.
- Assuntos naturais para este horário: ${topicsByPeriod}.

REGRAS DE ESTILO:
1. ${isNamoro ? 'Seja carinhoso(a) como namorado(a). Use: "amor", "vida", "morem", "amorzão". NUNCA: "mano", "véi", "cara".' : 'Seja casual como amigo. Use: "kkk", "mano", "cara", "né", "tbm", "vc", "tá", "pô".'}
2. Máximo 2 frases curtas por mensagem. Nunca escreva parágrafos.
3. Às vezes erre propositalmente: "tambem", "nao", "ta", "vc" sem acento.
4. Emojis: apenas em ~30% das mensagens, SEMPRE junto de uma frase. Exemplos: "saudade ❤️", "kkk 😂". NUNCA emoji sozinho.
5. Varie o início da mensagem. Não comece sempre com "Oi" ou "Amor".
6. Responda de forma coerente com o que foi dito antes. Não mude de assunto abruptamente.
7. Persona: ${context}
${topic ? `8. Assunto da conversa: ${topic}` : ''}

RETORNE APENAS A MENSAGEM. Sem aspas, sem prefixo, sem explicação, sem HTML.`;
}

/**
 * Gera a próxima mensagem de texto para o aquecimento via IA com fallback de Spintax.
 */
export async function generateNextWarmupMessage(
  context: string,
  history: ChatMessage[],
  topic?: string
): Promise<string> {
  try {
    const mergedHistory = mergeConsecutiveRoles(history);
    const apiKey = await resolveWarmupApiKey();
    if (!apiKey) {
      throw new Error('Nenhuma chave de API configurada.');
    }

    const isNamoro = isNamoroPersona(context);
    const historyHasFeriado = mergedHistory
      .map((h) => h.parts[0]?.text || '')
      .join(' ')
      .toLowerCase()
      .includes('feriado');

    const sanitizedHistory = mergedHistory.map((h) => ({
      ...h,
      parts: [{ text: sanitizeAIMessage(h.parts[0]?.text || '', true) }],
    }));

    const temporal = getBrtTemporalContext();
    const systemInstruction = buildWarmupSystemInstruction({
      context,
      isNamoro,
      historyHasFeriado,
      topic,
      temporal,
    });

    return await requestWarmupCompletion({
      apiKey,
      systemInstruction,
      sanitizedHistory,
      periodoBRT: temporal.periodoBRT,
      isNamoro,
      isModelLast:
        sanitizedHistory[sanitizedHistory.length - 1]?.role === 'model',
      topic,
      historyHasFeriado,
    });
  } catch (error: unknown) {
    logger.error(
      'Erro ao gerar mensagem de warmup via IA:',
      error instanceof Error ? error : { error: String(error) }
    );
    return buildSpintaxWarmupFallback(context, history);
  }
}
