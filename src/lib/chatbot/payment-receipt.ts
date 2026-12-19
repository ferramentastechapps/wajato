import { logger } from '../logger';
import { confirmSubscriptionFromReceipt } from '../subscriptions';
import { sendSystemAlert } from '../system-alert';
import { extractLatestCheckoutLink } from './checkout-link';

export interface ParsedConfirmPaymentArgs {
  months: number;
  connections: number;
  username?: string;
  planName?: string;
  panel?: string;
  amount?: string;
}

const EMPTY_PLACEHOLDERS = new Set([
  'vazio',
  'null',
  'none',
  'nenhum',
  'nenhuma',
  'n/a',
  'na',
  '-',
  'desconhecido',
]);

function cleanValue(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim().replace(/^["']|["']$/g, '');
  if (!trimmed || EMPTY_PLACEHOLDERS.has(trimmed.toLowerCase())) {
    return undefined;
  }
  return trimmed;
}

function parsePositiveInt(
  raw: string | undefined,
  min: number,
  max: number
): number | undefined {
  if (!raw) return undefined;
  const match = raw.match(/\d+/);
  if (!match) return undefined;
  const num = Number(match[0]);
  if (!Number.isFinite(num) || num < min) return undefined;
  return Math.min(Math.floor(num), max);
}

type ArgFieldSetter = (target: ParsedConfirmPaymentArgs, val: string) => void;

const ARG_KEY_SETTERS: Record<string, ArgFieldSetter> = {
  months: (t, v) => {
    t.months = parsePositiveInt(v, 1, 24) ?? t.months;
  },
  meses: (t, v) => {
    t.months = parsePositiveInt(v, 1, 24) ?? t.months;
  },
  mes: (t, v) => {
    t.months = parsePositiveInt(v, 1, 24) ?? t.months;
  },
  connections: (t, v) => {
    t.connections = parsePositiveInt(v, 1, 10) ?? t.connections;
  },
  telas: (t, v) => {
    t.connections = parsePositiveInt(v, 1, 10) ?? t.connections;
  },
  tela: (t, v) => {
    t.connections = parsePositiveInt(v, 1, 10) ?? t.connections;
  },
  screens: (t, v) => {
    t.connections = parsePositiveInt(v, 1, 10) ?? t.connections;
  },
  username: (t, v) => {
    t.username = v;
  },
  usuario: (t, v) => {
    t.username = v;
  },
  login: (t, v) => {
    t.username = v;
  },
  plan: (t, v) => {
    t.planName = v;
  },
  plano: (t, v) => {
    t.planName = v;
  },
  planname: (t, v) => {
    t.planName = v;
  },
  panel: (t, v) => {
    t.panel = v;
  },
  painel: (t, v) => {
    t.panel = v;
  },
  amount: (t, v) => {
    t.amount = v;
  },
  valor: (t, v) => {
    t.amount = v;
  },
};

function applyKeyValuePair(
  pair: string,
  target: ParsedConfirmPaymentArgs
): boolean {
  const eqIdx = pair.indexOf('=');
  if (eqIdx === -1) return false;
  const key = pair.slice(0, eqIdx).trim().toLowerCase();
  const val = cleanValue(pair.slice(eqIdx + 1));
  if (val && ARG_KEY_SETTERS[key]) {
    ARG_KEY_SETTERS[key](target, val);
  }
  return true;
}

/**
 * Faz o parse flexível dos parâmetros da tag
 * [[SIGMA_ACTION:CONFIRM_PAYMENT:months=1;connections=1;username=...;plan=...;amount=...]]
 */
export function parseConfirmPaymentArgs(
  rawParam: string | undefined
): ParsedConfirmPaymentArgs {
  const input = (rawParam || '').trim();
  const result: ParsedConfirmPaymentArgs = { months: 1, connections: 1 };
  if (!input) return result;

  const kvPairs = input
    .split(/[;|]+|,(?=\s*[a-zA-Z_]+\s*=)/)
    .map((p) => p.trim())
    .filter(Boolean);

  let matchedKv = false;
  for (const pair of kvPairs) {
    if (applyKeyValuePair(pair, result)) matchedKv = true;
  }

  if (!matchedKv) {
    const mMatch = input.match(/(\d+)\s*m(?:[eê]s(?:es)?|\b)/i);
    if (mMatch) result.months = parsePositiveInt(mMatch[1], 1, 24) ?? 1;
    const cMatch = input.match(/(\d+)\s*t(?:ela[s]?)?\b/i);
    if (cMatch) result.connections = parsePositiveInt(cMatch[1], 1, 10) ?? 1;
  }

  return result;
}

export function buildReceiptConfirmationInstructions(): string {
  return `[CONFIRMAÇÃO DE PAGAMENTO POR COMPROVANTE - REGRA OBRIGATÓRIA]:
Quando o cliente enviar um *comprovante de pagamento* (imagem de comprovante Pix/transferência/cartão OU texto extraído de documento PDF de comprovante):
1. NÃO chame atendente humano (NÃO use HUMAN_HANDOFF) só para confirmar um comprovante válido. Você mesmo deve confirmar e ativar no sistema!
2. Confira visualmente (ou no texto do PDF) se é um comprovante de pagamento válido/concluído. Se for pagamento recusado, estornado, agendado futuro ou uma imagem sem relação com pagamento, explique com educação ao cliente ou use HUMAN_HANDOFF.
3. Se for um comprovante válido:
   - Responda ao cliente confirmando o pagamento usando a frase *"Pagamento confirmado"* de forma natural (ex.: "Vi seu comprovante aqui, pagamento confirmado! ✅ Já atualizei sua assinatura no sistema.").
   - Inclua OBRIGATORIAMENTE no FINAL da resposta a tag:
     [[SIGMA_ACTION:CONFIRM_PAYMENT:months=<1|3|6|12>;connections=<1|2|3|4>;username=<login_se_citado_ou_vazio>;plan=<nome_do_plano_ou_vazio>;amount=<valor_pago>]]
   - Use os preços/planos da conversa ou da base da empresa para preencher months e connections (padrão: months=1;connections=1 se não especificado).
   - Se for cliente novo (sem login citado na conversa), deixe username= vazio — o sistema cadastra como assinante automaticamente.
4. Se o cliente apenas disser "já paguei" SEM ter enviado imagem ou PDF de comprovante na conversa, peça educadamente para enviar o comprovante (foto/print ou PDF) para confirmar.`;
}

function formatExpiryDateBR(date: Date): string {
  return date.toLocaleDateString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export async function executeConfirmPaymentAction(params: {
  phone: string;
  rawParam: string;
  contactName: string | null;
  instanceName?: string;
  clientText: string;
  cleanResponse: string;
  historyPrompt?: string;
}): Promise<{ text: string }> {
  const {
    phone,
    rawParam,
    contactName,
    instanceName,
    clientText,
    cleanResponse,
    historyPrompt,
  } = params;
  const parsed = parseConfirmPaymentArgs(rawParam);
  const conversationText = [historyPrompt, clientText, cleanResponse]
    .filter(Boolean)
    .join('\n');
  const payUrlFromThread = extractLatestCheckoutLink(conversationText);

  const outcome = await confirmSubscriptionFromReceipt({
    phone,
    contactName,
    instanceName,
    months: parsed.months,
    connections: parsed.connections,
    planName: parsed.planName,
    username: parsed.username,
    panel: parsed.panel,
    payUrl: payUrlFromThread,
    conversationText,
  });

  if (!outcome.success) {
    logger.warn('[Chatbot] Falha ao registrar pagamento por comprovante', {
      phone,
      rawParam,
    });
    void sendSystemAlert(
      `⚠️ *Cliente enviou comprovante, mas houve falha ao registrar no WaJato*\n\n` +
        `👤 ${contactName || 'Sem nome'} — wa.me/${phone.replace(/\D/g, '')}\n` +
        `💬 Mensagem: "${clientText.slice(0, 120)}"`
    );
    return {
      text: 'Recebi seu comprovante! Vou chamar um atendente da equipe para finalizar a confirmação no sistema em instantes 😊',
    };
  }

  const expiryBR = outcome.expiresAt
    ? formatExpiryDateBR(outcome.expiresAt)
    : '—';
  const statusTag = outcome.createdNewRecord
    ? 'Novo assinante cadastrado'
    : outcome.isNewSubscriber
      ? 'Assinatura ativada'
      : 'Assinatura renovada';

  void sendSystemAlert(
    `✅ *Pagamento confirmado pela IA (comprovante)*\n\n` +
      `👤 ${contactName || 'Sem nome'} — wa.me/${phone.replace(/\D/g, '')}\n` +
      `🏷️ ${statusTag}\n` +
      `📦 Plano: ${outcome.planName || '—'}\n` +
      `🔑 Usuário: ${outcome.username || '—'}\n` +
      (parsed.amount ? `💰 Valor no comprovante: ${parsed.amount}\n` : '') +
      `📅 Novo vencimento: ${expiryBR}` +
      (outcome.payUrl ? `\n🔗 Link: ${outcome.payUrl}` : '')
  );

  if (/pagamento\s+confirmado/i.test(cleanResponse)) {
    return { text: '' };
  }

  return {
    text: 'Pagamento confirmado! ✅ Sua assinatura já foi atualizada no sistema.',
  };
}
