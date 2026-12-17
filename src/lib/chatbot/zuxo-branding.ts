const PRESERVE_SEGMENT_REGEX =
  /(\[\[SIGMA_ACTION:[^\]]+\]\]|https?:\/\/[^\s]+|www\.[^\s]+|\b[a-z0-9.-]+\.(?:app|com|br|net|org|top|site)(?:\/[^\s]*)?)/gi;

const BARE_ZUXO_REGEX = /\b(zuxo)\b(?!\s*player\b)/gi;

/**
 * Garante que menções soltas ao aplicativo "Zuxo" em textos enviados ao cliente
 * saiam sempre como "Zuxo Player" (preservando URLs e tags [[SIGMA_ACTION:...]]).
 */
export function normalizeZuxoBrandText(text: string): string {
  if (!text || !/zuxo/i.test(text)) return text;

  const parts = text.split(PRESERVE_SEGMENT_REGEX);
  return parts
    .map((part, index) => {
      // Índices ímpares são os grupos capturados por PRESERVE_SEGMENT_REGEX (URLs e tags)
      if (index % 2 === 1) return part;
      return part.replace(BARE_ZUXO_REGEX, (match) =>
        match === 'ZUXO' ? 'ZUXO PLAYER' : 'Zuxo Player'
      );
    })
    .join('');
}
