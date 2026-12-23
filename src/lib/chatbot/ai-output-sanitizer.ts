const HARMONY_FINAL_MARKER_REGEX =
  /(?:<\|start\|>\s*assistant\s*)?<\|channel\|>\s*final\s*<\|message\|>/gi;

const HARMONY_TOKEN_REGEX =
  /<\|(?:start|end|channel|message|return|call|constrain)[^|>]*\|>|<\|[^|\s>]+\|>/gi;

const MATCHED_REASONING_BLOCK_REGEX =
  /<(commentary|think|thought|thinking|reasoning|analysis|scratchpad|internal|reflection)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;

const CLOSING_REASONING_TAG_REGEX =
  /<\/(?:commentary|think|thought|thinking|reasoning|analysis|scratchpad|internal|reflection)\s*>/gi;

const OPENING_OR_FINAL_TAG_REGEX =
  /<\/?(?:commentary|think|thought|thinking|reasoning|analysis|scratchpad|internal|reflection|final)\b[^>]*>/gi;

const STANDALONE_FINAL_LINE_REGEX =
  /(?:^|\r?\n)[ \t]*\/final[ \t]*(?=\r?\n|$)/gi;

function extractAfterLastClosingReasoningTag(text: string): string {
  const matches = [...text.matchAll(CLOSING_REASONING_TAG_REGEX)];
  if (matches.length === 0) return text;

  const last = matches[matches.length - 1];
  const endIndex = (last.index ?? 0) + last[0].length;
  const after = text.slice(endIndex).trim();
  if (after) return after;

  return text.replace(CLOSING_REASONING_TAG_REGEX, '').trim();
}

function extractAfterStandaloneFinalLine(text: string): string {
  const matches = [...text.matchAll(STANDALONE_FINAL_LINE_REGEX)];
  if (matches.length === 0) return text;

  const last = matches[matches.length - 1];
  const endIndex = (last.index ?? 0) + last[0].length;
  const after = text.slice(endIndex).trim();
  if (after) return after;

  return text.replace(STANDALONE_FINAL_LINE_REGEX, '').trim();
}

/**
 * Remove tags internas de raciocínio/canal (ex.: `<commentary>...</commentary>`,
 * `/final`, `</commentary>`, `<think>...</think>`, tokens Harmony `<|channel|>`)
 * que alguns provedores/modelos vazam para `message.content`.
 */
export function stripAiControlAndReasoningTags(raw: string): string {
  if (!raw) return '';
  let text = raw.trim();

  // 1. Canal Harmony explícito (`<|channel|>final<|message|>`)
  const harmonyFinals = [...text.matchAll(HARMONY_FINAL_MARKER_REGEX)];
  if (harmonyFinals.length > 0) {
    const last = harmonyFinals[harmonyFinals.length - 1];
    const after = text.slice((last.index ?? 0) + last[0].length).trim();
    if (after) {
      text = after;
    }
  }
  text = text.replace(HARMONY_TOKEN_REGEX, '').trim();

  // 2. Blocos fechados `<commentary>...</commentary>`, `<think>...</think>`, etc.
  text = text.replace(MATCHED_REASONING_BLOCK_REGEX, '').trim();

  // 3. Tag de fechamento órfã (ex.: rascunho + `\n/final\n</commentary>` + resposta final)
  text = extractAfterLastClosingReasoningTag(text);

  // 4. Linha isolada `/final` separando rascunho da resposta final
  text = extractAfterStandaloneFinalLine(text);

  // 5. Tags de abertura órfãs ou `<final>` / `</final>`
  text = text.replace(OPENING_OR_FINAL_TAG_REGEX, '').trim();

  return text;
}

const TRAILING_URL_PUNCTUATION_CHARS = new Set([
  '.',
  ',',
  ';',
  ':',
  '!',
  '?',
  '*',
  "'",
  '"',
  ']',
  '>',
  '»',
  '…',
]);

function countChar(value: string, target: string): number {
  let count = 0;
  for (let i = 0; i < value.length; i++) {
    if (value[i] === target) count++;
  }
  return count;
}

/**
 * Separa pontuação final colada a uma URL (ex.: `https://site.com.` -> `{ url: 'https://site.com', trailing: '.' }`),
 * preservando parênteses balanceados dentro da URL.
 */
export function splitUrlAndTrailingPunctuation(rawUrl: string): {
  url: string;
  trailing: string;
} {
  let end = rawUrl.length;
  while (end > 0) {
    const ch = rawUrl[end - 1];
    const current = rawUrl.slice(0, end);
    const isUnbalancedParen =
      ch === ')' && countChar(current, ')') > countChar(current, '(');

    if (!TRAILING_URL_PUNCTUATION_CHARS.has(ch) && !isUnbalancedParen) {
      break;
    }

    const candidate = rawUrl.slice(0, end - 1);
    if (/^https?:\/\/$/i.test(candidate)) {
      break;
    }
    end--;
  }

  return {
    url: rawUrl.slice(0, end),
    trailing: rawUrl.slice(end),
  };
}

/**
 * Remove ponto final, vírgula ou ponto e vírgula colados ao final de URLs na resposta da IA,
 * convertendo `. ` logo após a URL em quebra de parágrafo para manter a leitura natural no WhatsApp.
 */
export function sanitizeAiUrls(text: string): string {
  if (!text || !/https?:\/\//i.test(text)) return text;

  return text.replace(
    /(https?:\/\/[^\s]+)([ \t]*)/gi,
    (fullMatch, rawUrl: string, trailingSpaces: string, offset: number) => {
      const { url, trailing } = splitUrlAndTrailingPunctuation(rawUrl);
      if (!trailing) return fullMatch;

      // Mantém delimitadores de fechamento (ex.: `)` ou `*` ao redor do link) e remove apenas `.`, `,`, `;`
      const hadSentenceStop = /[.;]/.test(trailing);
      const keptTrailing = trailing.replace(/[.,;]+/g, '');
      if (keptTrailing === trailing) return fullMatch;

      const afterMatch = text.slice(offset + fullMatch.length);
      const hasMoreTextOnLine =
        trailingSpaces.length > 0 &&
        afterMatch.length > 0 &&
        afterMatch[0] !== '\n' &&
        afterMatch[0] !== '\r';

      if (hadSentenceStop && hasMoreTextOnLine) {
        return `${url}${keptTrailing}\n\n`;
      }

      return `${url}${keptTrailing}${trailingSpaces}`;
    }
  );
}
