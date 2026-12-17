const POSITIVE_REACTION_EMOJIS = new Set([
  '👍',
  '❤',
  '♥',
  '💚',
  '💙',
  '💜',
  '🧡',
  '💛',
  '🤍',
  '✅',
  '✔',
  '☑',
  '👌',
  '👏',
  '🙌',
  '🙏',
  '🔥',
  '💯',
  '🤝',
  '✌',
  '🤩',
  '😍',
  '😊',
  '😁',
  '😃',
  '😄',
  '🥳',
  '🎉',
  '🚀',
  '💪',
]);

const REACTION_LABEL_REGEX = /^\[Rea[cç][aã]o:\s*(.+)\]$/i;
const VARIATION_SELECTOR_REGEX = /[\uFE0E\uFE0F]/g;
const SKIN_TONE_MODIFIER_REGEX = /[\u{1F3FB}-\u{1F3FF}]/gu;

/**
 * Formata uma reação recebida para exibição/armazenamento no histórico de chat.
 */
export function formatReactionBody(emoji: string): string {
  const clean = emoji.trim();
  return clean ? `[Reação: ${clean}]` : '';
}

/**
 * Extrai o emoji de uma string no formato "[Reação: 👍]" se aplicável.
 */
export function extractReactionEmoji(text: string): string | null {
  const match = text.trim().match(REACTION_LABEL_REGEX);
  return match ? match[1].trim() : null;
}

/**
 * Retorna true quando a mensagem recebida consiste apenas em uma ou mais
 * reações/emojis positivos (ex.: "👍", "👍🏻", "❤️", "[Reação: 👍]"),
 * usados no WhatsApp como confirmação ("Sim / Concordo / Positivo").
 */
export function isPositiveReactionOrEmoji(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;

  const lines = trimmed
    .split(/\r?\n/)
    .map((line) => extractReactionEmoji(line) ?? line.trim())
    .filter(Boolean);

  if (lines.length === 0) return false;

  return lines.every((line) => {
    const stripped = line
      .replace(VARIATION_SELECTOR_REGEX, '')
      .replace(SKIN_TONE_MODIFIER_REGEX, '')
      .replace(/\s+/g, '');
    if (!stripped) return false;

    const chars = Array.from(stripped);
    return (
      chars.length > 0 && chars.every((ch) => POSITIVE_REACTION_EMOJIS.has(ch))
    );
  });
}
