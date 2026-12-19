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
