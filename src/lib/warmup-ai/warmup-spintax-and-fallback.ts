import { CONVERSATION_TOPICS } from './warmup-media-catalog';

export interface ChatMessage {
  role: 'user' | 'model';
  parts: { text: string }[];
}

/**
 * Processa texto com variações no formato {opção1|opção2|opção3}.
 */
export function processSpintax(template: string): string {
  return template.replace(/\{([^}]+)\}/g, (_, options) => {
    const choices = options.split('|');
    return choices[Math.floor(Math.random() * choices.length)];
  });
}

const recentTopicsByConversation = new Map<string, string[]>();
const MAX_TRACKED_TOPICS = 8;

/**
 * Seleciona um tópico de conversa aleatório, evitando repetição recente.
 */
export function selectConversationTopic(
  recentTopics: string[] = [],
  conversationKey?: string
): string {
  const tracked = conversationKey
    ? recentTopicsByConversation.get(conversationKey) || []
    : [];
  const blocked = new Set([...recentTopics, ...tracked]);

  const available = CONVERSATION_TOPICS.filter((t) => !blocked.has(t));
  const pool = available.length > 0 ? available : CONVERSATION_TOPICS;
  const chosen = pool[Math.floor(Math.random() * pool.length)];

  if (conversationKey) {
    const next = [...tracked.filter((t) => t !== chosen), chosen].slice(
      -MAX_TRACKED_TOPICS
    );
    recentTopicsByConversation.set(conversationKey, next);
  }

  return chosen;
}

/**
 * Mescla mensagens consecutivas com o mesmo papel (user/model) e
 * garante que o histórico comece com 'user'.
 */
export function mergeConsecutiveRoles(history: ChatMessage[]): ChatMessage[] {
  if (history.length === 0) return [];

  const merged: ChatMessage[] = [];
  let current = { ...history[0] };

  for (let i = 1; i < history.length; i++) {
    const item = history[i];
    if (item.role === current.role) {
      const currentText = current.parts.map((p) => p.text).join('\n');
      const itemText = item.parts.map((p) => p.text).join('\n');
      current.parts = [{ text: `${currentText}\n${itemText}` }];
    } else {
      merged.push(current);
      current = { ...item };
    }
  }
  merged.push(current);

  if (merged.length > 0 && merged[0].role === 'model') {
    merged.unshift({ role: 'user', parts: [{ text: 'Oi' }] });
  }

  return merged;
}

/**
 * Remove artefatos HTML, Markdown e citações para garantir texto puro no WhatsApp.
 */
export function sanitizeAIMessage(
  text: string,
  historyHasFeriado: boolean
): string {
  let clean = text;
  clean = clean.replace(/<[^>]*>/g, '');
  clean = clean.replace(/^>\s?.*/gm, '');
  clean = clean.replace(/\*\*([^*]+)\*\*/g, '$1');
  clean = clean.replace(/__([^_]+)__/g, '$1');
  clean = clean.replace(/`([^`]+)`/g, '$1');
  clean = clean.replace(/~~([^~]+)~~/g, '$1');
  clean = clean.replace(/\[cite[^\]]*\]/g, '');
  clean = clean.replace(/\[\d+\]/g, '');
  clean = clean.replace(/\[[^\]]+\]/g, '');

  if (!historyHasFeriado) {
    clean = clean.replace(/\bferiado\b/gi, 'final de semana');
  }

  clean = clean.replace(/\n{2,}/g, '\n');
  clean = clean.replace(/\s{2,}/g, ' ');
  clean = clean.replace(
    /como sou uma (ia|intelig[eê]ncia artificial)[^.!?\n]*[.!?]?/gi,
    ''
  );
  clean = clean.replace(
    /sou uma (ia|intelig[eê]ncia artificial|modelo de linguagem)[^.!?\n]*[.!?]?/gi,
    ''
  );

  return clean.trim();
}

export function isNamoroPersona(context: string): boolean {
  const lower = context.toLowerCase();
  return (
    lower.includes('namoro') ||
    lower.includes('namorado') ||
    lower.includes('relacionamento') ||
    lower.includes('casal')
  );
}

function selectFallbackTemplates(opts: {
  isNamoro: boolean;
  isEmpty: boolean;
  isModelLast: boolean;
  saudacao: string;
  periodo: string;
}): string[] {
  const { isNamoro, isEmpty, isModelLast, saudacao, periodo } = opts;

  if (isNamoro) {
    if (isEmpty) {
      return [
        `{Oii|Oi|Eii} {amor|vida|mozão}, {tudo bem?|como tá o dia aí?|já almoçou?}`,
        `${saudacao} {amor|vida}! {Tudo certo por aí?|Acordou bem?}`,
        `{Oi|Oii} {amor|lindo(a)}, {tá na correria aí?|conseguiu descansar?}`,
        `{Passando só pra dar um oi|Lembrei de vc agora} {amor|vida} ❤️ {como tão as coisas?}`,
      ];
    }
    if (isModelLast) {
      return [
        `E por aí {amor|vida}, como {tão as coisas?|tá essa ${periodo}?}`,
        '{Hoje tá uma correria|Tô resolvendo mil coisas aqui} {amor|vida} kkk',
        '{Mais tarde a gente se fala direito|Depois me conta como foi}, {amor|vida} ❤️',
        '{Não esquece de tomar água|Se cuida aí viu}, {amor|mozão} 😘',
      ];
    }
    return [
      '{Aqui tá tudo certo|Tudo tranquilo por aqui|Tô bem sim} {amor|vida}. {E com vc?|E aí?}',
      '{Kkkk|Rsrs} {sério isso?|pior que é verdade} {amor|vida} 😂',
      '{Que bom|Massa demais} {amor|vida}! {Tava precisando disso mesmo|Depois quero saber mais} ❤️',
      '{Nossa sim|Totalmente}! {Hoje o dia tá puxado|Essa semana tá voando} kkk',
    ];
  }

  if (isEmpty) {
    return [
      `{E aí|Opa|Fala} {mano|cara|véi}, {tudo certo?|como tá a ${periodo} aí?|tranquilo?}`,
      `${saudacao}! {Tudo em ordem por aí?|Sobrevivendo à semana?}`,
      `{Fala|Diz aí|E aí} {mano|parça}, {tá na correria hoje?|de boa por aí?}`,
      `{Opa|Salve}! {Viu o que saiu hoje?|Tá conseguindo resolver as coisas aí?}`,
    ];
  }
  if (isModelLast) {
    return [
      `E por aí, como {tá essa ${periodo}?|tão as coisas hoje?}`,
      '{Dia hoje tá voando|Aqui tá uma correria braba} kkk',
      '{Depois me conta|Quando puder responde} {tranquilo|de boa} 👍',
      '{Tô só pelo café hoje|Precisando de um café forte agora} kkk',
    ];
  }
  return [
    '{Tudo certo|Tranquilo|Na paz} por aqui. {E com vc?|E por aí, muita correria?}',
    '{Kkkk|Haha} {pior que é vdd|totalmente|demais isso} 😂',
    '{Show|Massa|Boa demais}! {Curti a ideia|Faz todo sentido}.',
    '{Pois é|Nem me fale}... {essa semana tá puxada|o dia passou voando}.',
    '{Sério mesmo?|Mentira!} {Depois me manda mais detalhes|Nem tinha visto isso} 👀',
  ];
}

/**
 * Fallback com Spintax ciente de horário BRT caso os provedores de IA falhem.
 */
export function buildSpintaxWarmupFallback(
  context: string,
  history: ChatMessage[]
): string {
  const mergedHistory = mergeConsecutiveRoles(history);
  const hFallback = new Date(Date.now() - 3 * 60 * 60 * 1000).getUTCHours();
  const saudacao =
    hFallback >= 5 && hFallback < 12
      ? '{Bom dia|Bom diaaa}'
      : hFallback >= 12 && hFallback < 18
        ? '{Boa tarde|Boa tardee}'
        : '{Boa noite|Boa noitee}';
  const periodo =
    hFallback >= 5 && hFallback < 12
      ? 'manhã'
      : hFallback >= 12 && hFallback < 18
        ? 'tarde'
        : 'noite';

  const templates = selectFallbackTemplates({
    isNamoro: isNamoroPersona(context),
    isEmpty: mergedHistory.length === 0,
    isModelLast: mergedHistory[mergedHistory.length - 1]?.role === 'model',
    saudacao,
    periodo,
  });
  return processSpintax(
    templates[Math.floor(Math.random() * templates.length)]
  );
}

/**
 * Calcula o delay de digitação baseado no tamanho e pausa humana.
 */
export function calculateTypingDelay(text: string): number {
  const baseCharsPerSecond = 5 + Math.random() * 4;
  const baseDelay = (text.length / baseCharsPerSecond) * 1000;
  const thinkingPause = Math.random() * 3000;
  const typoCorrection = Math.random() < 0.2 ? Math.random() * 1500 + 500 : 0;

  return Math.min(
    Math.max(baseDelay + thinkingPause + typoCorrection, 1500),
    18000
  );
}
