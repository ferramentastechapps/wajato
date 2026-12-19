import zlib from 'node:zlib';

const MAX_PDF_BYTES = 6 * 1024 * 1024;
const MAX_EXTRACTED_CHARS = 2500;
const MIN_MEANINGFUL_CHARS = 15;

const SIMPLE_ESCAPE_MAP: Record<string, string> = {
  n: '\n',
  r: ' ',
  t: ' ',
  '\\': '\\',
  '(': '(',
  ')': ')',
};

function decodeEscapeSequence(
  raw: string,
  pos: number
): { char: string; advance: number } {
  const next = raw[pos];
  if (!next) return { char: '', advance: 0 };
  if (next === 'b' || next === 'f') return { char: '', advance: 1 };
  if (SIMPLE_ESCAPE_MAP[next] !== undefined) {
    return { char: SIMPLE_ESCAPE_MAP[next], advance: 1 };
  }
  if (/[0-7]/.test(next)) {
    const oct = raw.slice(pos, pos + 3).match(/^[0-7]{1,3}/)?.[0] || next;
    return {
      char: String.fromCharCode(parseInt(oct, 8)),
      advance: oct.length,
    };
  }
  return { char: next, advance: 1 };
}

function decodePdfLiteralString(raw: string): string {
  let out = '';
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] !== '\\') {
      out += raw[i];
      continue;
    }
    const { char, advance } = decodeEscapeSequence(raw, i + 1);
    out += char;
    i += advance;
  }
  return out;
}

function decodePdfHexString(hex: string): string {
  const clean = hex.replace(/\s+/g, '');
  if (clean.length < 2 || clean.length % 2 !== 0) return '';
  const bytes = Buffer.from(clean, 'hex');
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    let text = '';
    for (let i = 2; i + 1 < bytes.length; i += 2) {
      text += String.fromCharCode((bytes[i] << 8) | bytes[i + 1]);
    }
    return text;
  }
  return bytes.toString('latin1');
}

function findLiteralClosingIndex(streamText: string, start: number): number {
  let depth = 1;
  let j = start;
  while (j < streamText.length && depth > 0) {
    if (streamText[j] === '\\') {
      j += 2;
      continue;
    }
    if (streamText[j] === '(') depth += 1;
    else if (streamText[j] === ')') depth -= 1;
    j += 1;
  }
  return j;
}

function extractTokensFromContentStream(streamText: string): string[] {
  const chunks: string[] = [];
  let i = 0;
  while (i < streamText.length) {
    if (streamText[i] === '(') {
      const end = findLiteralClosingIndex(streamText, i + 1);
      const decoded = decodePdfLiteralString(streamText.slice(i + 1, end - 1));
      if (decoded.trim()) chunks.push(decoded);
      i = end;
      continue;
    }
    if (streamText[i] === '<' && streamText[i + 1] !== '<') {
      const closeIdx = streamText.indexOf('>', i + 1);
      if (closeIdx !== -1) {
        const inner = streamText.slice(i + 1, closeIdx);
        if (/^[0-9a-fA-F\s]+$/.test(inner)) {
          const decoded = decodePdfHexString(inner);
          if (decoded.trim()) chunks.push(decoded);
        }
        i = closeIdx + 1;
        continue;
      }
    }
    i += 1;
  }
  return chunks;
}

function tryInflatePdfStream(rawSlice: Buffer): string | null {
  try {
    return zlib.inflateSync(rawSlice).toString('latin1');
  } catch {
    const text = rawSlice.toString('latin1');
    return text.includes('Tj') || text.includes('TJ') ? text : null;
  }
}

function collectStreamContents(buffer: Buffer): string[] {
  const raw = buffer.toString('latin1');
  const streams: string[] = [];
  let cursor = 0;

  while (cursor < raw.length) {
    const streamIdx = raw.indexOf('stream', cursor);
    if (streamIdx === -1) break;
    const endIdx = raw.indexOf('endstream', streamIdx + 6);
    if (endIdx === -1) break;

    let dataStart = streamIdx + 6;
    if (raw[dataStart] === '\r' && raw[dataStart + 1] === '\n') {
      dataStart += 2;
    } else if (raw[dataStart] === '\n' || raw[dataStart] === '\r') {
      dataStart += 1;
    }

    const content = tryInflatePdfStream(buffer.subarray(dataStart, endIdx));
    if (content) streams.push(content);
    cursor = endIdx + 9;
  }
  return streams;
}

/**
 * Extrai texto legível de PDFs simples (ex.: comprovantes Pix gerados por bancos),
 * sem dependências externas. Retorna null se o PDF for apenas imagem ou ilegível.
 */
export function extractPdfTextFromBase64(base64: string): string | null {
  try {
    if (!base64) return null;
    const buffer = Buffer.from(base64, 'base64');
    if (buffer.length === 0 || buffer.length > MAX_PDF_BYTES) return null;
    if (!buffer.subarray(0, 5).toString('ascii').startsWith('%PDF-')) {
      return null;
    }

    const extractedParts = collectStreamContents(buffer).flatMap(
      extractTokensFromContentStream
    );
    const cleaned = extractedParts
      .join(' ')
      .replace(/[^\p{L}\p{N}\p{P}\p{S}\s]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (cleaned.length < MIN_MEANINGFUL_CHARS) return null;
    return cleaned.slice(0, MAX_EXTRACTED_CHARS);
  } catch {
    return null;
  }
}
