/**
 * Alerta ao dono quando um contato responde a uma campanha.
 *
 * Decisão pura (sem banco/rede) usada pelo webhook: quando um contato
 * responde a uma mensagem de campanha pela PRIMEIRA vez naquela campanha,
 * o chip principal (instância oficial da empresa) manda um WhatsApp para
 * o telefone do dono avisando — e perguntando se ele quer assumir a
 * conversa ou deixar o agente seguir (a resposta dele ainda não é
 * interpretada nesta v1; é só o aviso).
 *
 * O telefone do dono é resolvido nesta ordem: (1) cadastro da empresa
 * (Company.ownerAlertPhone); (2) config do chatbot da empresa
 * (ChatbotConfig.ownerAlertPhone); (3) config global do chatbot; (4)
 * variável de ambiente OWNER_ALERT_PHONE. Sem telefone configurado,
 * nenhum alerta é enviado (silencioso, sem erro).
 */

/** Mantém só os dígitos do telefone. */
export function normalizeAlertPhone(raw: string | null | undefined): string {
  return String(raw ?? '').replace(/\D/g, '');
}

/**
 * Resolve o telefone do dono a partir de uma cadeia de candidatos em
 * ordem de prioridade: retorna o primeiro com dígitos suficientes para
 * ser um telefone; se nenhum servir, cai para a variável de ambiente.
 * Retorna null quando nada está configurado.
 */
export function resolveOwnerAlertPhoneChain(
  candidates: Array<string | null | undefined>,
  envPhone: string | null | undefined
): string | null {
  for (const candidate of candidates) {
    const normalized = normalizeAlertPhone(candidate);
    if (normalized.length >= 10) return normalized;
  }

  const fromEnv = normalizeAlertPhone(envPhone);
  if (fromEnv.length >= 10) return fromEnv;

  return null;
}

/**
 * Resolve o telefone do dono: o campo da config tem prioridade; se
 * estiver vazio, cai para a variável de ambiente. Retorna null quando
 * nada está configurado (ou o valor não tem dígitos suficientes para
 * ser um telefone).
 */
export function resolveOwnerAlertPhone(
  configPhone: string | null | undefined,
  envPhone: string | null | undefined
): string | null {
  return resolveOwnerAlertPhoneChain([configPhone], envPhone);
}

/**
 * Compara dois telefones de forma tolerante (DDI 55 e 9º dígito opcionais),
 * no mesmo espírito do matchBrazilianPhone do webhook.
 */
export function alertPhonesMatch(a: string, b: string): boolean {
  const p1 = normalizeAlertPhone(a);
  const p2 = normalizeAlertPhone(b);
  if (!p1 || !p2) return false;
  if (p1 === p2) return true;

  const clean1 = p1.startsWith('55') ? p1.slice(2) : p1;
  const clean2 = p2.startsWith('55') ? p2.slice(2) : p2;

  if (clean1.length >= 10 && clean2.length >= 10) {
    const ddd1 = clean1.slice(0, 2);
    const num1 = clean1.slice(2);
    const ddd2 = clean2.slice(0, 2);
    const num2 = clean2.slice(2);
    if (ddd1 === ddd2) {
      const norm1 = num1.length === 9 && num1.startsWith('9') ? num1.slice(1) : num1;
      const norm2 = num2.length === 9 && num2.startsWith('9') ? num2.slice(1) : num2;
      return norm1 === norm2;
    }
  }
  return false;
}

export interface OwnerAlertInstance {
  name: string;
  isOfficial?: boolean | null;
}

export interface OwnerAlertDecisionInput {
  /** Já houve resposta atribuída anterior deste contato nesta campanha? */
  hasPriorReply: boolean;
  /** Telefone de quem respondeu. */
  contactPhone: string;
  /** Telefone do dono já resolvido (config da empresa ou env). */
  ownerPhone: string | null;
  /** Nome da instância que recebeu a resposta. */
  receivingInstanceName: string;
  /** Instâncias da empresa dona da campanha (para achar a oficial). */
  instances: OwnerAlertInstance[];
}

export type OwnerAlertSkipReason = 'not-first-reply' | 'no-owner-phone' | 'owner-is-sender';

export type OwnerAlertDecision =
  | { shouldAlert: false; reason: OwnerAlertSkipReason }
  | { shouldAlert: true; ownerPhone: string; senderInstanceName: string };

/**
 * Decide se o alerta ao dono deve sair e por qual instância:
 * - só na primeira resposta do contato na campanha (dedupe anti-spam);
 * - sem telefone do dono configurado, não alerta;
 * - se quem respondeu é o próprio dono, não alerta;
 * - quem envia é a instância oficial da empresa; sem oficial marcada,
 *   envia a instância que recebeu a resposta.
 */
export function decideOwnerAlert(input: OwnerAlertDecisionInput): OwnerAlertDecision {
  if (input.hasPriorReply) {
    return { shouldAlert: false, reason: 'not-first-reply' };
  }

  if (!input.ownerPhone) {
    return { shouldAlert: false, reason: 'no-owner-phone' };
  }

  if (alertPhonesMatch(input.contactPhone, input.ownerPhone)) {
    return { shouldAlert: false, reason: 'owner-is-sender' };
  }

  const official = input.instances.find((i) => i.isOfficial);
  return {
    shouldAlert: true,
    ownerPhone: input.ownerPhone,
    senderInstanceName: official?.name || input.receivingInstanceName,
  };
}

/** Limite de caracteres do trecho da resposta exibido no alerta. */
export const OWNER_ALERT_REPLY_PREVIEW_LIMIT = 300;

export interface OwnerAlertMessageInput {
  contactName?: string | null;
  contactPhone: string;
  campaignName: string;
  replyText: string;
  receivingInstanceName: string;
}

/** Monta o texto do alerta (negrito com UM asterisco, padrão do projeto). */
export function buildOwnerAlertMessage(input: OwnerAlertMessageInput): string {
  const reply = (input.replyText || '').trim();
  const preview =
    reply.length > OWNER_ALERT_REPLY_PREVIEW_LIMIT
      ? `${reply.slice(0, OWNER_ALERT_REPLY_PREVIEW_LIMIT)}…`
      : reply;
  const contactLabel = input.contactName?.trim()
    ? `${input.contactName.trim()} (${input.contactPhone})`
    : input.contactPhone;

  return [
    '🔔 *Nova resposta de campanha*',
    `👤 ${contactLabel}`,
    `📣 Campanha: ${input.campaignName}`,
    `💬 "${preview}"`,
    `Recebida no chip: ${input.receivingInstanceName}`,
    '',
    'Quer assumir essa conversa ou deixo o agente seguir?',
  ].join('\n');
}
