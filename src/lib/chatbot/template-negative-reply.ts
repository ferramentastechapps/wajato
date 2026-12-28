/**
 * "Não" depois do template de apresentação NÃO é recusa.
 *
 * O template pergunta "Você já conhece o Zuxo Player?" (e a abertura do
 * agente pergunta "Você já tem ele instalado?"). Quem responde "Não" está
 * dizendo que NÃO CONHECE o aplicativo / NÃO TEM ele instalado — não que
 * não quer baixar nem que recusou o teste. O agente deve seguir ensinando
 * a baixar e liberar o teste, nunca encerrar com "sem problema, se mudar
 * de ideia é só me chamar".
 */

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/** Resposta negativa curta: "não", "nao conheço", "ainda não", "não tenho"... */
export function isBareNegativeReply(text: string): boolean {
  const clean = normalize(text).replace(/[!.,;:]+$/g, '').trim();
  if (!clean) return false;
  return /^(nao|ainda nao|nao conheco|nao conheco nao|nao sei|nao tenho|nao tenho nao|nao baixei|nao instalei|nunca ouvi falar|nunca vi)$/.test(
    clean
  );
}

/**
 * O histórico recente contém a pergunta de conhecimento/instalação do
 * template ou da abertura ("Você já conhece o Zuxo Player?", "Você já tem
 * ele instalado?")?
 */
export function historyAsksIfKnowsOrHasApp(historyPrompt: string): boolean {
  const clean = normalize(historyPrompt);
  return (
    /ja conhece o zuxo/.test(clean) ||
    /conhece o zuxo player/.test(clean) ||
    /ja tem (ele|o zuxo|o aplicativo|o app) instalado/.test(clean) ||
    /ja baixou (o|ele|o aplicativo|o app)/.test(clean) ||
    /tem ele instalado/.test(clean)
  );
}

/** True quando o "não" do cliente é resposta à pergunta do template. */
export function isTemplateNegativeReply(
  text: string,
  historyPrompt: string
): boolean {
  return isBareNegativeReply(text) && historyAsksIfKnowsOrHasApp(historyPrompt);
}

/** Bloco de interpretação injetado no prompt nesse caso. */
export function buildTemplateNegativeHint(): string {
  return `
[INTERPRETAÇÃO DO "NÃO" APÓS O TEMPLATE - REGRA CRÍTICA]:
O cliente respondeu "não" logo depois da pergunta "Você já conhece o Zuxo Player?" / "Você já tem ele instalado?". Isso significa que ele NÃO CONHECE o aplicativo / NÃO TEM ele instalado. NÃO é recusa, NÃO significa que ele não quer baixar e NÃO significa que ele desistiu do teste.
- PROIBIDO encerrar a conversa ou responder como recusa: nada de "sem problema", "se mudar de ideia é só me chamar", "tudo bem, qualquer coisa estou por aqui" ou despedida.
- Continue o atendimento normalmente: apresente o *Zuxo Player* de forma simples, pergunte onde ele vai assistir (TV, celular ou computador) e ensine a baixar o aplicativo seguindo o roteiro. Assim que ele disser que baixou/instalou, libere o teste grátis.
- Não gere o teste antes de ele confirmar que baixou/instalou o aplicativo.
`;
}

const CLOSING_REFUSAL_REGEX =
  /(sem problema|se mudar de ideia|qualquer coisa (e so|estou|me chama)|quando quiser (e so|me chama)|tudo bem[!.]?\s*(se|qualquer|quando)|fico a disposicao)/;

/** A resposta da IA encerrou como se fosse recusa? */
export function isClosingRefusalReply(text: string): boolean {
  return CLOSING_REFUSAL_REGEX.test(normalize(text));
}

/** Resposta de continuação usada pela trava quando a IA encerra errado. */
export const TEMPLATE_NEGATIVE_FALLBACK_REPLY =
  'Tranquilo, eu te explico rapidinho 😊 O *Zuxo Player* é o aplicativo onde você assiste aos filmes, séries e canais. Você vai assistir na TV, no celular ou no computador? Me fala que eu te ensino a baixar e já libero seu teste grátis.';

/**
 * Trava determinística: se o "não" era resposta ao template e a IA
 * respondeu encerrando como recusa, troca pela continuação do ensinamento.
 */
export function enforceTemplateNegativeReply(
  clientText: string,
  historyPrompt: string,
  aiReply: string
): string {
  if (!isTemplateNegativeReply(clientText, historyPrompt)) return aiReply;
  if (!isClosingRefusalReply(aiReply)) return aiReply;
  return TEMPLATE_NEGATIVE_FALLBACK_REPLY;
}
