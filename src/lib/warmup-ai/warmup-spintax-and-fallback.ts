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

/**
 * Seleciona um tópico de conversa aleatório, evitando repetição recente.
 */
export function selectConversationTopic(recentTopics: string[] = []): string {
  const available = CONVERSATION_TOPICS.filter(
    (t) => !recentTopics.includes(t)
  );
  const pool = available.length > 0 ? available : CONVERSATION_TOPICS;
  return pool[Math.floor(Math.random() * pool.length)];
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
        `{Oii|Oi|Opa} {amor|vida|morem}, {tudo bem?|como vc tá?|como foi o dia?}`,
        `${saudacao} {amor|vida|morem}! {Tudo certo por aí?|Saudade de vc!}`,
        `{Oi|Oii} {amor|lindo(a)}, {tá ocupado(a)?|tudo tranquilo?}`,
      ];
    }
    if (isModelLast) {
      return [
        `E por aí {amor|vida}, como {tão as coisas?|tá a ${periodo}?}`,
        'Correria por aqui kkk',
        'Te amo {amor|vida|morem}! Qualquer coisa me avisa.',
        'Um beijo {amor|lindo(a)}! Se cuida ❤️',
      ];
    }
    return [
      '{Tudo ótimo|Tudo certo|Aqui tá bom} {amor|vida}. {E com você?|E por aí?}',
      '{Kkkk|Rsrs} {verdade amor|é isso mesmo vida}.',
      '{Que bom|Que massa} {amor|vida}! Te amo ❤️',
    ];
  }

  if (isEmpty) {
    return [
      `{E aí|Oi|Salve} {mano|cara|véi}, {tudo bem?|tudo certo?|como vc tá?}`,
      `${saudacao}! {Tudo bem por aí?|Tudo tranquilo?}`,
      `{Fala|Diz aí|E aí} {mano|cara}, {tranquilo?|na paz?|beleza?}`,
    ];
  }
  if (isModelLast) {
    return [
      `E por aí, como {tá a ${periodo}?|tão as coisas?}`,
      'Correria por aqui hoje kkk',
      'Qualquer coisa {dá um grito|me avisa|me chama}.',
    ];
  }
  return [
    '{Tranquilo|Tá ótimo|Aqui tá bom} por aqui. {E com você?|E por aí?}',
    '{Kkkk|Rsrs} {verdade|demais|engraçado}.',
    '{Show|Boa|Top|Massa}! {Que bom|Excelente}.',
    '{Verdade|Exato|Pois é}... {complicado isso|correria demais}.',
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
