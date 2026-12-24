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
  type PersonaKind,
  buildSpintaxWarmupFallback,
  calculateTypingDelay,
  detectPersonaKind,
  isInvalidOrEnglishWarmupMessage,
  isNamoroPersona,
  mergeConsecutiveRoles,
  processSpintax,
  sanitizeAIMessage,
  sanitizePersonaContextForPrompt,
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
  detectPersonaKind,
  type PersonaKind,
  type ChatMessage,
};

function getBrtTemporalContext() {
  const nowBRT = new Date(Date.now() - 3 * 60 * 60 * 1000);
  const hourBRT = nowBRT.getUTCHours();
  const dayBRT = nowBRT.getUTCDate();
  const monthPT = [
    'janeiro',
    'fevereiro',
    'março',
    'abril',
    'maio',
    'junho',
    'julho',
    'agosto',
    'setembro',
    'outubro',
    'novembro',
    'dezembro',
  ][nowBRT.getUTCMonth()];
  const yearBRT = nowBRT.getUTCFullYear();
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
      ? 'café, treino/corrida, home office ou trânsito, entregas/rastreio, rotina do dia'
      : periodoBRT === 'tarde'
        ? 'almoço/iFood, trabalho, IA/apps no dia a dia, preguiça pós-almoço, compras online, clima'
        : 'série/filme novo no streaming, Reels/TikTok, jantar/airfryer, futebol, planos de amanhã, relaxar';

  return {
    hourBRT,
    dayBRT,
    monthPT,
    yearBRT,
    weekDayPT,
    isWeekend,
    periodoBRT,
    saudacaoBRT,
    topicsByPeriod,
  };
}

const PERSONA_PROMPT_PROFILES: Record<
  PersonaKind,
  { relationship: string; styleRule: string }
> = {
  friend: {
    relationship: 'dois amigos brasileiros',
    styleRule:
      'Seja casual como amigo atual. Use: "kkk", "mano", "cara", "né", "tbm", "vc", "tá", "pô".',
  },
  gossip_girls: {
    relationship: 'duas melhores amigas brasileiras fofocando sem filtro',
    styleRule:
      'Fale como amiga íntima empolgada. Use: "miga", "amiga", "mulher", "passada", "babado", "mds", "kkkkk", "vc". NUNCA use "mano", "véi", "cara" ou "parça".',
  },
  single_girls: {
    relationship:
      'duas amigas solteiras brasileiras combinando rolê e falando de paquera',
    styleRule:
      'Fale como amiga solteira animada. Use: "amiga", "miga", "mulher", "bora", "kkkkk", "mds", "vc". NUNCA use "mano", "véi", "cara" ou "parça".',
  },
  bros: {
    relationship: 'dois amigos homens brasileiros na resenha',
    styleRule:
      'Fale como amigo homem brasileiro na resenha. Use: "mano", "véi", "parça", "irmão", "brabo", "tmj", "kkk", "vc".',
  },
  wealth_hustle: {
    relationship:
      'duas pessoas ambiciosas focadas em enriquecer, empreender e investir',
    styleRule:
      'Fale de forma prática e motivada sobre dinheiro, negócios e metas, sem soar como coach robótico. Use: "mano", "cara", "bora", "foco", "vc", "kkk".',
  },
  politics: {
    relationship:
      'dois brasileiros comentando política, políticos e notícias do país',
    styleRule:
      'Fale como cidadão brasileiro comum comentando o noticiário no WhatsApp. Use: "cara", "mano", "pô", "complicado", "vc viu", "kkk".',
  },
  br_trending: {
    relationship:
      'dois brasileiros comentando os assuntos mais falados do momento no Brasil',
    styleRule:
      'Fale de forma espontânea sobre tendências e assuntos virais do Brasil. Use: "vc viu", "mds", "kkkkk", "né", "tá", "pior que é vdd".',
  },
  sales: {
    relationship: 'um cliente e um vendedor/atendente comercial brasileiro',
    styleRule:
      'Mantenha tom comercial educado, ágil e humano de WhatsApp ("vc", "blz", "combinado", "tranquilo"), sem parecer resposta automática.',
  },
  support: {
    relationship: 'um cliente e um atendente de suporte técnico brasileiro',
    styleRule:
      'Mantenha tom empático, objetivo e humano de pós-venda no WhatsApp, sem parecer script engessado.',
  },
  love: {
    relationship:
      'um casal de namorados brasileiros em um relacionamento carinhoso',
    styleRule:
      'Seja carinhoso(a) como namorado(a). Use: "amor", "vida", "mozão", "lindo(a)". NUNCA: "mano", "véi", "cara".',
  },
};

function buildWarmupSystemInstruction(opts: {
  context: string;
  personaKind: PersonaKind;
  historyHasFeriado: boolean;
  topic?: string;
  temporal: ReturnType<typeof getBrtTemporalContext>;
}): string {
  const { context, personaKind, historyHasFeriado, topic, temporal } = opts;
  const profile = PERSONA_PROMPT_PROFILES[personaKind];
  const {
    hourBRT,
    dayBRT,
    monthPT,
    yearBRT,
    weekDayPT,
    isWeekend,
    periodoBRT,
    saudacaoBRT,
    topicsByPeriod,
  } = temporal;

  const safeContext = sanitizePersonaContextForPrompt(context);
  return `Escreva apenas a próxima fala curta de um diálogo fictício e informal em português do Brasil entre ${profile.relationship}, no estilo de troca rápida de mensagens no celular (${yearBRT}).
IDIOMA OBRIGATÓRIO: Responda EXCLUSIVAMENTE em português do Brasil (PT-BR). Nunca responda em inglês.
FORMATO: Texto puro apenas, sem HTML, sem Markdown, sem aspas e sem colchetes.

CONTEXTO DE HORÁRIO:
- Hoje é ${weekDayPT}, ${dayBRT} de ${monthPT} de ${yearBRT}${isWeekend ? ' (fim de semana)' : ' (dia útil)'}.
- Agora são ${hourBRT}h (${periodoBRT}) no Brasil; saudação natural do momento: "${saudacaoBRT}".
${historyHasFeriado ? '' : '- Evite falar em feriado hoje.'}
${personaKind === 'friend' ? `- Assuntos cotidianos do momento: ${topicsByPeriod}.` : `- Mantenha o diálogo coerente com o horário (${periodoBRT}) e os personagens.`}

ESTILO DA FALA:
1. ${profile.styleRule}
2. Máximo 2 frases curtas. Nunca escreva parágrafos longos.
3. Abreviações naturais são bem-vindas: "tambem", "nao", "ta", "vc", "pq", "blz".
4. Emojis em cerca de 30% das falas, sempre junto da frase (ex.: "kkk 😂"). Nunca emoji isolado.
5. Varie o começo das falas e evite clichês repetitivos.
6. Responda ao que o outro personagem disse antes e puxe ganchos leves quando o assunto esfriar.
7. Cenário dos personagens: ${safeContext}
${topic ? `8. Tema sugerido agora: ${topic}` : ''}

Retorne somente o texto da fala.`;
}

/**
 * Gera a próxima mensagem de texto para o aquecimento via IA com fallback de Spintax.
 */
export async function generateNextWarmupMessage(
  context: string,
  history: ChatMessage[],
  topic?: string
): Promise<string> {
  const cleanHistory = history.filter(
    (h) => !isInvalidOrEnglishWarmupMessage(h.parts[0]?.text || '')
  );
  try {
    const mergedHistory = mergeConsecutiveRoles(cleanHistory);
    const apiKey = await resolveWarmupApiKey();
    if (!apiKey) {
      throw new Error('Nenhuma chave de API configurada.');
    }

    const personaKind = detectPersonaKind(context);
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
      personaKind,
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
    return buildSpintaxWarmupFallback(context, cleanHistory);
  }
}
