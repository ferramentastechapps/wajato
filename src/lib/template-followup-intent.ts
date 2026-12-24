import { prisma } from './prisma';
import { logger } from './logger';
import { expandBrazilianPhoneVariants } from './chat-phone';
import {
  cancelTemplateDownloadCheck,
  queueTemplateDownloadCheck,
} from './template-followup-queue';

export const RECENT_TRIAL_LOOKBACK_MS = 48 * 60 * 60 * 1000;

const BLOCKING_AI_ACTIONS = new Set([
  'CREATE_TRIAL',
  'CONFIRM_PAYMENT',
  'CHECK_EXPIRY',
  'RESYNC',
  'HUMAN_HANDOFF',
]);

function normalizeForMatch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/**
 * Indica se a resposta da IA deixou o cliente pendente de baixar/instalar o app
 * para liberar o teste grátis (sem já ter gerado teste ou transferido para humano).
 */
export function shouldScheduleTrialDownloadFollowup(params: {
  actions: RegExpMatchArray[];
  clientText: string;
  replyText: string;
}): boolean {
  const { actions, clientText, replyText } = params;
  const actionTypes = actions.map((a) => a[1].toUpperCase());
  if (actionTypes.some((type) => BLOCKING_AI_ACTIONS.has(type))) {
    return false;
  }

  const normReply = normalizeForMatch(replyText);
  if (/\batendimento\s+(?:foi\s+)?encerrado\b/.test(normReply)) {
    return false;
  }

  const hasAppMediaAction = actions.some((a) => {
    const type = a[1].toUpperCase();
    const param = (a[2] || '').trim().toLowerCase();
    return (
      type === 'SEND_ZUXO_IMAGE' ||
      (type === 'SEND_MEDIA' && (param === 'welcome' || param === 'zuxo'))
    );
  });
  if (hasAppMediaAction) return true;

  const mentionsZuxo = /\bzuxo\b/.test(normReply);
  const mentionsTrial = /\bteste\b/.test(normReply);
  const mentionsDownloadVerb = /\b(baix\w*|instal\w*)\b/.test(normReply);
  const mentionsAppContext =
    /\b(app|aplicativo|loja|player|zuxo|teste|avise|avisa)\b/.test(normReply);

  if (mentionsZuxo) return true;
  if (
    mentionsTrial &&
    /\b(baix\w*|instal\w*|app|aplicativo|loja|avise|avisa|libero|gero|quer)\b/.test(
      normReply
    )
  ) {
    return true;
  }
  if (mentionsDownloadVerb && mentionsAppContext) return true;

  const normClient = normalizeForMatch(clientText);
  return /\b(teste|testar|experimentar)\b/.test(normClient);
}

/**
 * Verifica se o telefone já possui assinatura ativa ou teste gerado recentemente (últimas 48h).
 */
export async function hasRecentOrActiveSubscriptionForPhone(
  rawPhone: string,
  nowMs: number = Date.now()
): Promise<boolean> {
  if (typeof prisma.subscription?.findFirst !== 'function') return false;
  const cleanPhone = rawPhone.replace(/\D/g, '');
  if (cleanPhone.length < 8) return false;
  const variants = expandBrazilianPhoneVariants(cleanPhone);
  const targets = variants.length > 0 ? variants : [cleanPhone];

  const existing = await prisma.subscription.findFirst({
    where: {
      phone: { in: targets },
      OR: [
        {
          status: { in: ['trial', 'active'] },
          expiresAt: { gt: new Date(nowMs) },
        },
        {
          status: 'trial',
          createdAt: { gte: new Date(nowMs - RECENT_TRIAL_LOOKBACK_MS) },
        },
      ],
    },
    select: { id: true },
  });
  return Boolean(existing);
}

/**
 * Agenda ou cancela o follow-up das 18h após uma resposta da IA:
 * - se gerou teste, cancela qualquer follow-up pendente;
 * - se deixou o cliente aguardando baixar o app para teste (e ainda não tem teste/assinatura), agenda para as 18h.
 */
export async function syncTrialDownloadFollowupAfterAiReply(params: {
  phone: string;
  instanceName: string;
  companyId: string | null;
  contactName: string | null;
  actions: RegExpMatchArray[];
  clientText: string;
  replyText: string;
  createdTrial: boolean;
}): Promise<void> {
  const {
    phone,
    instanceName,
    companyId,
    contactName,
    actions,
    clientText,
    replyText,
    createdTrial,
  } = params;

  try {
    if (createdTrial) {
      await cancelTemplateDownloadCheck(phone, { recordInbound: false });
      return;
    }

    if (
      !shouldScheduleTrialDownloadFollowup({
        actions,
        clientText,
        replyText,
      })
    ) {
      return;
    }

    if (await hasRecentOrActiveSubscriptionForPhone(phone)) {
      return;
    }

    await queueTemplateDownloadCheck({
      phone,
      instanceName,
      templateSentAtMs: Date.now(),
      companyId,
      contactName,
      source: 'ai_trial_pending',
    });
  } catch (err: unknown) {
    logger.warn('[TemplateFollowUp] Falha ao sincronizar follow-up pós-IA', {
      phone,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}
