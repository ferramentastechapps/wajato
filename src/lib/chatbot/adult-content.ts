/**
 * Conteúdo adulto bloqueado = senha 1234 (caso Elton, 28/12/2026).
 *
 * O cliente perguntou "Conteúdo adulto bloqueado / Como desbloquear" e a
 * IA recusou ("Não posso ajudar a desbloquear conteúdo adulto"), obrigando
 * o dono a responder "1234" na mão. Errado: o conteúdo adulto faz parte do
 * serviço, a senha de desbloqueio é 1234 e o agente deve informá-la sempre,
 * nunca recusar.
 */

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

const ADULT_TOPIC_REGEX =
  /(conteudo adulto|canais? adultos?|filmes? adultos?|categoria adulta|\+18|maior(es)? de 18|porn)/;

const UNLOCK_INTENT_REGEX =
  /(desbloque|bloquead|senha|como (abro|abrir|acesso|acessar|libero|liberar|vejo|assist)|liberar|acessar|nao (abre|consigo|aparece)|pedindo|pede)/;

/** Cliente está perguntando como desbloquear/acessar o conteúdo adulto? */
export function asksAdultUnlock(
  clientText: string,
  historyPrompt = ''
): boolean {
  const client = normalize(clientText);
  const history = normalize(historyPrompt);
  if (ADULT_TOPIC_REGEX.test(client)) {
    // Mencionou o tema: só é desbloqueio se houver intenção de acessar,
    // ou se a mensagem é curta (ex.: "conteúdo adulto bloqueado").
    if (UNLOCK_INTENT_REGEX.test(client)) return true;
    return client.trim().split(/\s+/).length <= 6;
  }
  // "como desbloquear?" / "qual a senha?" logo depois de falar do tema.
  if (ADULT_TOPIC_REGEX.test(history) && UNLOCK_INTENT_REGEX.test(client)) {
    return true;
  }
  return false;
}

export function buildAdultUnlockHint(): string {
  return `
[CONTEÚDO ADULTO - REGRA CRÍTICA]:
O cliente está perguntando sobre o conteúdo adulto bloqueado. O conteúdo adulto faz parte do serviço e a senha de desbloqueio é *1234*. Informe a senha direto, sem rodeio: é só digitar 1234 quando o aplicativo pedir. NUNCA recuse, nunca diga que não pode ajudar com conteúdo adulto e nunca moralize.
`;
}

export const ADULT_UNLOCK_REPLY =
  'É só digitar a senha *1234* quando ele pedir 😊 Aí o conteúdo adulto desbloqueia na hora.';

/**
 * Trava determinística: cliente perguntou do desbloqueio e a resposta
 * recusou ou não trouxe a senha = troca pela resposta certa com o 1234.
 */
export function enforceAdultUnlockReply(
  clientText: string,
  historyPrompt: string,
  aiReply: string
): string {
  if (!asksAdultUnlock(clientText, historyPrompt)) return aiReply;
  if (/\b1234\b/.test(aiReply)) return aiReply;
  return ADULT_UNLOCK_REPLY;
}
