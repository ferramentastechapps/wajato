const REFERRAL_LINK_REGEX =
  /link\s+de\s+indica[cç][aã]o\s*[:-]?\s*([A-Za-z0-9_-]{2,64})/i;

/**
 * Extrai o código de indicação quando o cliente envia mensagem contendo
 * "link de indicação CODIGO" (ex.: "Vim pelo link de indicação ABC123").
 */
export function extractReferralCode(
  text: string | null | undefined
): string | null {
  if (!text) return null;
  const match = text.match(REFERRAL_LINK_REGEX);
  const code = match?.[1]?.trim();
  return code || null;
}
