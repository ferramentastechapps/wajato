/**
 * Cliente respondeu ao gancho da campanha dizendo que JÁ TEM o aplicativo
 * (print de 30/12/2026: "Oi, tudo bem? eu já tenho o aplicativo, muito
 * obrigado" — e o webhook disparou o template principal de apresentação
 * mesmo assim, ignorando o que ele escreveu).
 *
 * Regra do Jota: ler o que o cliente mandou e responder conforme. Quem já
 * tem o aplicativo NÃO recebe o template de apresentação ("Você já conhece
 * o Zuxo Player?"); o agente responde a partir daí — confirmar qual é o
 * aplicativo e liberar o teste grátis, sem reapresentar do zero.
 *
 * Cuidado com falso positivo: "não tenho o aplicativo" / "ainda não
 * baixei" é o contrário — segue o fluxo normal (template + ensinar a
 * baixar), igual à correção do "Não" de 28/12.
 */

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

const APP_NOUN = '(aplicativo|app|zuxo( player)?|unitv|media station( x)?)';

const ALREADY_HAS_APP_PATTERNS = [
  // "já tenho o aplicativo", "ja tenho ele instalado", "já baixei o app"
  new RegExp(
    `\\bja\\s+(tenho|baixei|instalei|uso|utilizo|possuo)\\b[^.!?]{0,30}\\b${APP_NOUN}\\b`
  ),
  new RegExp(
    `\\bja\\s+(tenho|baixei|instalei)\\s+(ele|esse|este|o|a)\\b[^.!?]{0,20}\\b(instalado|baixado|aqui)\\b`
  ),
  // "tenho o zuxo instalado", "tenho esse aplicativo sim"
  new RegExp(
    `\\btenho\\s+(o|esse|este|a)\\s+${APP_NOUN}\\b[^.!?]{0,20}\\b(instalado|baixado|sim|aqui)\\b`
  ),
  // "o aplicativo já está instalado/baixado"
  new RegExp(`\\b${APP_NOUN}\\b[^.!?]{0,20}\\bja\\s+(esta\\s+)?(instalado|baixado)\\b`),
  // "já está instalado aqui", "já baixei" (contexto da campanha de app)
  /\bja\s+(esta\s+)?(instalado|baixado)\b/,
  /\bja\s+baixei\b/,
  // Já é cliente/assinante: também não faz sentido reapresentar.
  /\bja\s+(sou|era)\s+(cliente|assinante)\b/,
  /\bja\s+tenho\s+(assinatura|plano|lista|acesso)\b/,
];

/** True quando o cliente disse que já tem/baixou o aplicativo (ou já é cliente). */
export function detectAlreadyHasApp(text: string): boolean {
  const clean = normalize(text);
  if (!clean) return false;

  // Negação explícita vence: "não tenho o aplicativo", "ainda não baixei".
  if (
    /\b(nao|ainda nao|nunca)\s+(tenho|baixei|instalei|uso)\b/.test(clean) &&
    !/\bja\s+(tenho|baixei|instalei)\b/.test(clean)
  ) {
    return false;
  }

  return ALREADY_HAS_APP_PATTERNS.some((pattern) => pattern.test(clean));
}

/** Bloco de interpretação injetado no prompt nesse caso. */
export function buildAlreadyHasAppHint(): string {
  return `
[CLIENTE JÁ TEM O APLICATIVO - REGRA CRÍTICA]:
O cliente acabou de dizer que JÁ TEM o aplicativo instalado (ou já é cliente). Leia o que ele escreveu e responda conforme:
- PROIBIDO reapresentar do zero: nada de "Você já conhece o Zuxo Player?", nada de repetir a apresentação/template, nada de perguntar se ele já baixou/instalou — ele já respondeu que sim.
- Agradeça e avance: se ele não disse qual é o aplicativo, pergunte se é o *Zuxo Player* mesmo; confirmando (ou se já disse o nome), libere o teste grátis nesta resposta com [[SIGMA_ACTION:CREATE_TRIAL:zuxo]] (ou o aplicativo que ele citou).
- Se ele disse que já é cliente/assinante, pergunte como pode ajudar (renovar, dúvida, outro aparelho) sem oferecer apresentação de novo.
`;
}

const RE_PRESENTATION_REGEX =
  /(voce ja conhece o zuxo|ja conhece o zuxo player|voce ja tem (ele|o aplicativo|o app|o zuxo) instalado|ja baixou o (aplicativo|app|zuxo)|precisa baixar o aplicativo)/;

/** A resposta da IA reapresentou/perguntou o que o cliente já respondeu? */
export function isRePresentationReply(text: string): boolean {
  return RE_PRESENTATION_REGEX.test(normalize(text));
}

export const ALREADY_HAS_APP_FALLBACK_REPLY =
  'Perfeito, obrigado por avisar! 😊 Como você já tem o aplicativo, já posso liberar seu teste grátis. É o *Zuxo Player* mesmo que você tem instalado? Me confirma que eu gero agora pra você.';

/**
 * Trava determinística: cliente já tem o app e a IA reapresentou o
 * template/perguntou de novo -> troca pela resposta conforme.
 */
export function enforceAlreadyHasAppReply(
  clientText: string,
  aiReply: string
): string {
  if (!detectAlreadyHasApp(clientText)) return aiReply;
  if (!isRePresentationReply(aiReply)) return aiReply;
  return ALREADY_HAS_APP_FALLBACK_REPLY;
}
