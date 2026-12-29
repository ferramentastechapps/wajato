/**
 * Cliente quer assinar = mandar o LINK, nunca chamar atendente
 * (caso Leu, 29/12/2026).
 *
 * O cliente disse "Irei assinar", perguntou de mais de uma TV e o agente
 * respondeu "vou chamar um atendente da equipe" duas vezes, sem link
 * nenhum. Errado: quem quer assinar/renovar recebe direto o link de
 * assinatura (checkout salvo do cliente) pra escolher o plano e pagar.
 * Atendente humano é só pra problema que o agente não resolve.
 */

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

const SUBSCRIBE_INTENT_REGEX =
  /\b(quero|vou|irei|pretendo|gostaria de|pode|bora|vamos)\s+(assinar|contratar|renovar|fechar( o plano)?|fazer (a )?assinatura)\b|\bcomo (faco)?\s*(pra|para)?\s*(assinar|contratar|renovar)\b|\bquero o plano\b|\bquero (esse|este|o) (plano|pacote)\b/;

const NEGATION_REGEX =
  /\b(nao|nunca|nem)\s+(quero|vou|irei|pretendo|gostaria)\b|\bnao (quero|vou) (assinar|contratar|renovar)\b/;

const PRICE_QUESTION_REGEX =
  /\b(quanto|qual (o )?(valor|preco)|preco|valor|custa)\b/;

const LINK_REQUEST_REGEX =
  /\b(manda|envia|passa|me passa|me manda)\b[^.?!]*\blink\b|\blink (da|de|pra|para) (assinatura|assinar|renovar|pagamento|plano)\b|\bcade o link\b/;

const SUBSCRIPTION_TOPIC_REGEX =
  /(assinatura|assinar|renovar|renovacao|plano|teste)/;

const SHORT_AFFIRMATION_REGEX =
  /^(ok|okay|sim|pode|pode sim|beleza|fechado|isso|quero|manda|👍|👌)[.! ]*$/;

/** Cliente está dizendo que quer assinar/renovar (ou pedindo o link)? */
export function wantsToSubscribe(
  clientText: string,
  historyPrompt = ''
): boolean {
  const client = normalize(clientText).trim();
  const history = normalize(historyPrompt);
  if (!client || NEGATION_REGEX.test(client)) return false;

  if (SUBSCRIBE_INTENT_REGEX.test(client)) {
    // "quanto custa assinar?" é pergunta de preço, não pedido de link.
    if (PRICE_QUESTION_REGEX.test(client) && !/\bquero\b/.test(client)) {
      return false;
    }
    return true;
  }

  // "assinar" solto/curto ("Irei assinar" já cai acima; aqui é o seco).
  if (/^(assinar|renovar|contratar)[.! ]*$/.test(client)) return true;

  // Pediu o link no contexto de assinatura/plano/teste.
  if (
    LINK_REQUEST_REGEX.test(client) &&
    SUBSCRIPTION_TOPIC_REGEX.test(`${client} ${history}`)
  ) {
    return true;
  }

  // "Ok" logo depois de o agente dizer que chamaria atendente pra
  // assinatura (caso Leu): o cliente já tinha dito que ia assinar.
  if (
    SHORT_AFFIRMATION_REGEX.test(client) &&
    /(irei assinar|quero assinar|vou assinar|assinatura)/.test(history) &&
    /(atendente|equipe)/.test(history)
  ) {
    return true;
  }

  return false;
}

export function buildSubscriptionLinkHint(payUrl?: string | null): string {
  const linkLine = payUrl
    ? `O link de assinatura deste cliente é EXATAMENTE este, copie sem mudar nada:\n${payUrl}\n`
    : 'O sistema anexa o link de assinatura deste cliente na sua resposta; não invente nenhum link.\n';
  return `
[ASSINATURA - REGRA CRÍTICA]:
O cliente quer assinar/renovar. Mande o LINK de assinatura direto nesta resposta, pra ele escolher o plano (1, 2 ou 3 TVs) e pagar. NUNCA diga que vai chamar atendente/equipe/dono pra assinatura e NUNCA use a tag HUMAN_HANDOFF por causa de assinatura.
${linkLine}`;
}

const HANDOFF_REPLY_REGEX =
  /(chamar|chamando|vou chamar|ja chamo).{0,40}(atendente|equipe|humano|dono)|atendente da equipe|falar com (um|uma|o|a) (atendente|humano)/;

export function buildSubscriptionLinkReply(payUrl: string): string {
  return `Perfeito! 😊 É só entrar neste link, escolher o plano (1, 2 ou 3 TVs) e assinar:\n${payUrl}\n\nQualquer dúvida no caminho, me chama por aqui 👍`;
}

/**
 * Trava determinística: cliente quer assinar e a resposta chamou
 * atendente ou não trouxe o link = troca/anexa o link certo.
 * Sem payUrl salvo, não inventa link: devolve a resposta como veio
 * (o hint no prompt já orienta a IA).
 */
export function enforceSubscriptionLinkReply(
  clientText: string,
  historyPrompt: string,
  aiReply: string,
  payUrl?: string | null
): string {
  if (!wantsToSubscribe(clientText, historyPrompt)) return aiReply;
  if (!payUrl) return aiReply;
  if (aiReply.includes(payUrl)) return aiReply;
  const reply = normalize(aiReply);
  if (!aiReply.trim() || HANDOFF_REPLY_REGEX.test(reply)) {
    return buildSubscriptionLinkReply(payUrl);
  }
  // Resposta útil (ex.: explicou os planos) mas sem o link: anexa.
  return `${aiReply.trim()}\n\nÉ só assinar por este link:\n${payUrl}`;
}
