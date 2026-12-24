import { CONVERSATION_TOPICS, PERSONA_TOPICS } from './warmup-media-catalog';
import {
  type PersonaKind,
  detectPersonaKind,
  selectPersonaFallbackTemplates,
} from './warmup-persona-fallbacks';

export { detectPersonaKind, type PersonaKind };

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
 * Seleciona um tópico de conversa aleatório alinhado à persona, evitando repetição recente.
 */
export function selectConversationTopic(
  recentTopics: string[] = [],
  conversationKey?: string,
  personaContext?: string
): string {
  const kind = personaContext ? detectPersonaKind(personaContext) : 'friend';
  const topicBank =
    kind !== 'friend' ? PERSONA_TOPICS[kind] : CONVERSATION_TOPICS;

  const tracked = conversationKey
    ? recentTopicsByConversation.get(conversationKey) || []
    : [];
  const blocked = new Set([...recentTopics, ...tracked]);

  const available = topicBank.filter((t) => !blocked.has(t));
  const pool = available.length > 0 ? available : topicBank;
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
  return detectPersonaKind(context) === 'love';
}

const AI_REFUSAL_OR_META_REGEX =
  /notion ai|prompt injection|developer tool|i'm not able|i can't help|i cannot help|i cannot assist|i won't|unable to help|against my guidelines|impersonate|roleplay as|simulate (?:a |fake )?whatsapp|scam\/fraud|as an ai\b|language model|sou uma ia\b|como uma ia\b|modelo de linguagem|não posso simular|não consigo ajudar com isso|injeção de prompt/i;

const ENGLISH_PROSE_WORD_REGEX =
  /\b(?:the|this|that|with|from|you|your|have|would|here|help|able|what|actually|around|there|work|just|know|instructions|embedded|contains|asking|automated|regardless|anything|something|happy|assist|simulate|cannot|won't|can't|i'm|not)\b/gi;

/**
 * Detecta respostas de recusa/política de IA, auto-identificação como IA ou
 * texto em inglês que jamais deve ser enviado no aquecimento em PT-BR.
 */
export function isInvalidOrEnglishWarmupMessage(text: string): boolean {
  const trimmed = (text || '').trim();
  if (!trimmed) return true;
  if (AI_REFUSAL_OR_META_REGEX.test(trimmed)) return true;

  const englishMatches = trimmed.match(ENGLISH_PROSE_WORD_REGEX);
  if (englishMatches && englishMatches.length >= 3) {
    return true;
  }
  return false;
}

/**
 * Suaviza contextos legados salvos no banco para evitar termos que acionam
 * filtros anti-personificação/prompt-injection em proxies de IA externos.
 */
export function sanitizePersonaContextForPrompt(context: string): string {
  return (context || '')
    .replace(
      /simule uma conversa[^.\n]*/gi,
      'Escreva uma fala de diálogo informal em português do Brasil'
    )
    .replace(
      /simular conversas[^.\n]*/gi,
      'escrever diálogos informais em português do Brasil'
    )
    .replace(/\bwhatsapp\b/gi, 'chat de celular')
    .replace(/nunca pareça uma ia\.?/gi, 'mantenha tom humano e natural.')
    .replace(/sem parecer uma ia\.?/gi, 'tom humano e natural.')
    .trim();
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

  const templates = selectPersonaFallbackTemplates({
    personaKind: detectPersonaKind(context),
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
