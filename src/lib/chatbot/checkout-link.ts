const CHECKOUT_LINK_REGEX = /https?:\/\/painelplus\.site\/#\/checkout\/[^\s*_)`]+/gi;

/** Troca qualquer link de checkout do Painel Plus no texto pelo link correto. */
export function replaceCheckoutLinks(text: string, payUrl: string): string {
  return text.replace(CHECKOUT_LINK_REGEX, payUrl);
}
