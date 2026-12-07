import { prisma } from './prisma';
import { logger } from './logger';
import { evolutionApi } from './evolution';
import {
  pickInstanceForContact,
  runExpiryWarnings,
} from './subscriptions-warnings';

export { runExpiryWarnings };

export type SubscriptionPanel = 'painel_plus' | 'smartplay';
export type SubscriptionStatus = 'trial' | 'active' | 'expired';

/** Painel exibido no código ('Painel Plus' | 'SmartPlay' | 'Sigma') -> slug do banco */
export function panelSlug(panel: string): SubscriptionPanel {
  return panel.toLowerCase().includes('plus') ? 'painel_plus' : 'smartplay';
}

export function panelLabel(panel: string): string {
  return panel === 'painel_plus' ? 'Painel Plus' : 'SmartPlay';
}

/**
 * Converte a data de vencimento que vem dos painéis para Date.
 * Sem fuso explícito, assume -03:00 (BRT).
 */
export function parsePanelDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value;
  if (typeof value !== 'string') return null;

  const trimmed = value.trim();
  if (!trimmed) return null;

  const brtMatch = trimmed.match(
    /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/
  );
  if (brtMatch) {
    const d = new Date(
      `${brtMatch[1]}-${brtMatch[2]}-${brtMatch[3]}T${brtMatch[4]}:${brtMatch[5]}:${brtMatch[6] || '00'}-03:00`
    );
    return isNaN(d.getTime()) ? null : d;
  }

  const d = new Date(trimmed);
  return isNaN(d.getTime()) ? null : d;
}

export interface TrialSubscriptionInput {
  phone: string;
  contactId?: string | null;
  panel: string;
  username: string;
  planName?: string | null;
  connections?: number | null;
  expiresAt: unknown;
  payUrl?: string | null;
}

export async function recordTrialSubscription(
  input: TrialSubscriptionInput
): Promise<void> {
  try {
    const normPhone = input.phone.replace(/\D/g, '');
    const expiresAt = parsePanelDate(input.expiresAt);
    if (!normPhone || !input.username || !expiresAt) {
      logger.warn(
        '[Assinaturas] Teste sem telefone, usuário ou vencimento válido — não registrado',
        {
          phone: normPhone,
          username: input.username,
          expiresAt: input.expiresAt,
        }
      );
      return;
    }

    const panel = panelSlug(input.panel);
    const existing = await prisma.subscription.findFirst({
      where: { phone: normPhone, username: input.username },
      orderBy: { createdAt: 'desc' },
    });

    if (existing?.status === 'active') return;

    if (existing) {
      await prisma.subscription.update({
        where: { id: existing.id },
        data: {
          contactId: input.contactId ?? existing.contactId,
          panel,
          planName: input.planName ?? existing.planName,
          connections: input.connections ?? existing.connections,
          expiresAt,
          payUrl: input.payUrl ?? existing.payUrl,
          status: 'trial',
          warnedAt: null,
        },
      });
      return;
    }

    await prisma.subscription.create({
      data: {
        contactId: input.contactId ?? null,
        phone: normPhone,
        panel,
        username: input.username,
        planName: input.planName ?? null,
        connections: input.connections ?? null,
        expiresAt,
        payUrl: input.payUrl ?? null,
        status: 'trial',
      },
    });
  } catch (error: any) {
    logger.error(
      '[Assinaturas] Erro ao registrar teste como assinatura',
      error
    );
  }
}

export type PaidRenewalSource = 'sigma' | 'manual' | 'painel-plus';

export interface PaidRenewalInput {
  username: string;
  expiresAt?: unknown;
  planName?: string | null;
  connections?: number | null;
  source?: PaidRenewalSource;
}

export async function recordPaidRenewal(
  input: PaidRenewalInput
): Promise<'sent' | 'updated' | 'skipped' | 'not_found'> {
  const source = input.source ?? 'sigma';
  try {
    const username = String(input.username || '').trim();
    if (!username) return 'not_found';

    const existing = await prisma.subscription.findFirst({
      where: { username },
      orderBy: { createdAt: 'desc' },
      include: {
        contact: { select: { id: true, companyId: true, optOut: true } },
      },
    });
    if (!existing) {
      logger.warn(
        '[Assinaturas] Pagamento confirmado sem assinatura registrada — nada a atualizar',
        { username, source }
      );
      return 'not_found';
    }

    const expiresAt = parsePanelDate(input.expiresAt);
    const isNewExpiry =
      !!expiresAt &&
      (!existing.expiresAt ||
        expiresAt.getTime() > existing.expiresAt.getTime());
    const becameActive = existing.status !== 'active';

    if (!isNewExpiry && !becameActive) {
      logger.info(
        '[Assinaturas] Pagamento já aplicado — envio pulado (duplicado)',
        {
          subscriptionId: existing.id,
          username,
          source,
        }
      );
      return 'skipped';
    }

    await prisma.subscription.update({
      where: { id: existing.id },
      data: {
        status: 'active',
        ...(expiresAt ? { expiresAt } : {}),
        ...(input.planName ? { planName: input.planName } : {}),
        ...(input.connections != null
          ? { connections: input.connections }
          : {}),
        warnedAt: null,
      },
    });

    if (existing.contact?.optOut) {
      logger.info(
        '[Assinaturas] Renovação registrada, mas contato em opt-out — confirmação não enviada',
        {
          subscriptionId: existing.id,
          username,
          source,
        }
      );
      return 'updated';
    }

    const companyId = existing.contact?.companyId;
    if (!companyId) {
      logger.warn(
        '[Assinaturas] Renovação registrada, mas assinatura sem empresa vinculada — confirmação não enviada',
        {
          subscriptionId: existing.id,
          username,
          source,
        }
      );
      return 'updated';
    }

    const instance = await pickInstanceForContact(companyId, existing.phone);
    if (!instance) {
      logger.warn(
        '[Assinaturas] Renovação registrada, mas sem instância WhatsApp conectada — confirmação não enviada',
        {
          subscriptionId: existing.id,
          username,
          companyId,
          source,
        }
      );
      return 'updated';
    }

    const planName = input.planName || existing.planName;
    const planLine = planName
      ? `Seu plano: ${planName}`
      : 'Seu plano foi renovado com sucesso!';
    const message = `✅ Obrigado por manter seu Cine On ativo!\n\n${planLine}\nUsuário: ${username}\n\nQualquer dúvida, fale com seu revendedor.`;

    await evolutionApi.sendTextMessage(instance.name, existing.phone, message);
    logger.info('[Assinaturas] Confirmação de pagamento enviada', {
      subscriptionId: existing.id,
      username,
      instance: instance.name,
      expiresAt,
      source,
    });
    return 'sent';
  } catch (error: any) {
    logger.error('[Assinaturas] Erro ao processar pagamento confirmado', error);
    return 'skipped';
  }
}

export async function recordExpiredFromSigma(username: string): Promise<void> {
  try {
    const name = String(username || '').trim();
    if (!name) return;
    const existing = await prisma.subscription.findFirst({
      where: { username: name },
      orderBy: { createdAt: 'desc' },
    });
    if (!existing || existing.status !== 'active') return;
    await prisma.subscription.update({
      where: { id: existing.id },
      data: { status: 'expired' },
    });
    logger.info(
      '[Assinaturas] Assinatura marcada como vencida pelo webhook do Sigma',
      {
        subscriptionId: existing.id,
        username: name,
      }
    );
  } catch (error: any) {
    logger.error('[Assinaturas] Erro ao processar vencimento do Sigma', error);
  }
}
