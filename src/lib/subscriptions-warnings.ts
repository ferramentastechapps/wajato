import { prisma } from './prisma';
import { logger } from './logger';
import { evolutionApi } from './evolution';
import { getPhoneCandidates } from './repositories/subscription-repository';
import { getEffectiveSubscriptionStatus } from './subscriptions-expiry';

async function resolvePreferredInstanceName(
  phone: string,
  preferredInstanceName?: string | null
): Promise<string | null> {
  if (preferredInstanceName !== undefined) {
    const trimmed = preferredInstanceName?.trim();
    return trimmed || null;
  }
  const candidates = getPhoneCandidates(phone);
  if (candidates.length === 0) return null;
  const contact = await prisma.contact?.findFirst?.({
    where: {
      phone: { in: candidates },
      preferredInstanceName: { not: null },
    },
    select: { preferredInstanceName: true },
  });
  return contact?.preferredInstanceName?.trim() || null;
}

async function findConnectedInstanceByName<T extends { name: string }>(
  name: string,
  pool: T[] = []
): Promise<T | null> {
  const fromPool = pool.find((i) => i.name === name);
  if (fromPool) return fromPool;

  const found = await prisma.whatsAppInstance.findMany({
    where: { name, status: 'CONNECTED' },
    take: 1,
  });
  return (found[0] as unknown as T) ?? null;
}

async function findLastChatInstance<T extends { name: string }>(
  instances: T[],
  phone: string
): Promise<T | null> {
  if (instances.length === 0) return null;
  const candidates = getPhoneCandidates(phone);
  const phones = candidates.length > 0 ? candidates : [phone];
  const phoneOrJidFilter = [
    { phone: { in: phones } },
    ...phones.map((p) => ({ remoteJid: `${p}@s.whatsapp.net` })),
  ];
  const instanceNames = instances.map((i) => i.name);

  const lastInbound = await prisma.chatMessage.findFirst({
    where: {
      instanceName: { in: instanceNames },
      fromMe: false,
      OR: phoneOrJidFilter,
    },
    orderBy: { timestamp: 'desc' },
    select: { instanceName: true },
  });
  if (lastInbound) {
    const match = instances.find((i) => i.name === lastInbound.instanceName);
    if (match) return match;
  }

  const lastChat = await prisma.chatMessage.findFirst({
    where: {
      instanceName: { in: instanceNames },
      OR: phoneOrJidFilter,
    },
    orderBy: { timestamp: 'desc' },
    select: { instanceName: true },
  });
  if (lastChat) {
    return instances.find((i) => i.name === lastChat.instanceName) ?? null;
  }
  return null;
}

/**
 * Escolhe a instância que manda mensagens/notificações pro cliente:
 * 1. O chip com o qual o lead conversou / configurado manualmente (se conectado).
 * 2. A instância conectada com conversa mais recente com o telefone (priorizando msgs recebidas).
 * 3. A instância OFICIAL da empresa.
 * 4. A conectada de maior saúde.
 */
export async function pickInstanceForContact(
  companyId: string,
  phone: string,
  preferredInstanceName?: string | null
) {
  const resolvedPreferred = await resolvePreferredInstanceName(
    phone,
    preferredInstanceName
  );
  const instances = await prisma.whatsAppInstance.findMany({
    where: { companyId, status: 'CONNECTED' },
    orderBy: [{ healthScore: 'desc' }, { dailyMsgCount: 'asc' }],
  });

  if (resolvedPreferred) {
    const preferred = await findConnectedInstanceByName(
      resolvedPreferred,
      instances
    );
    if (preferred) return preferred;
  }

  if (instances.length === 0) return null;
  if (instances.length === 1) return instances[0];

  const lastChatInst = await findLastChatInstance(instances, phone);
  if (lastChatInst) return lastChatInst;

  const official = instances.find((i) => i.isOfficial);
  if (official) return official;

  return instances[0];
}

export async function pickInstanceWithFallback(
  companyId: string | null | undefined,
  phone: string,
  preferredInstanceName?: string | null
) {
  const resolvedPreferred = await resolvePreferredInstanceName(
    phone,
    preferredInstanceName
  );

  if (companyId) {
    const companyInst = await pickInstanceForContact(
      companyId,
      phone,
      resolvedPreferred
    );
    if (companyInst) return companyInst;
  } else if (resolvedPreferred) {
    const preferred = await findConnectedInstanceByName(resolvedPreferred);
    if (preferred) return preferred;
  }

  const connected = await prisma.whatsAppInstance.findMany({
    where: { status: 'CONNECTED' },
    orderBy: [
      { isOfficial: 'desc' },
      { healthScore: 'desc' },
      { dailyMsgCount: 'asc' },
    ],
  });
  if (connected.length === 0) return null;
  if (connected.length === 1) return connected[0];

  const lastChatInst = await findLastChatInstance(connected, phone);
  if (lastChatInst) return lastChatInst;

  const official = connected.find((i) => i.isOfficial);
  if (official) return official;

  return connected[0];
}

function formatExpiryBR(date: Date): string {
  return date.toLocaleDateString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

interface DueSubscriptionRow {
  id: string;
  phone: string;
  expiresAt: Date;
  warnedAt: Date | null;
  payUrl: string | null;
  contact: {
    id: string;
    companyId: string | null;
    optOut: boolean;
    preferredInstanceName?: string | null;
  } | null;
}

async function resolveWarningInstance(sub: DueSubscriptionRow) {
  const windowStart = new Date(
    sub.expiresAt.getTime() - 3 * 24 * 60 * 60 * 1000
  );
  if (sub.warnedAt && sub.warnedAt.getTime() >= windowStart.getTime()) {
    return null;
  }
  if (sub.contact?.optOut) {
    logger.info('[Assinaturas] Contato em opt-out — aviso pulado', {
      subscriptionId: sub.id,
    });
    return null;
  }

  const companyId = sub.contact?.companyId;
  const preferredInstanceName = sub.contact?.preferredInstanceName ?? null;
  if (!companyId && !preferredInstanceName) {
    logger.warn(
      '[Assinaturas] Assinatura sem empresa vinculada (contato sem companyId) — aviso pulado',
      { subscriptionId: sub.id, phone: sub.phone }
    );
    return null;
  }

  const instance = companyId
    ? await pickInstanceForContact(companyId, sub.phone, preferredInstanceName)
    : await pickInstanceWithFallback(null, sub.phone, preferredInstanceName);
  if (!instance) {
    logger.warn(
      '[Assinaturas] Sem instância WhatsApp conectada para a empresa — aviso pulado',
      { subscriptionId: sub.id, companyId }
    );
    return null;
  }
  return instance;
}

async function processSingleExpiryWarning(
  sub: DueSubscriptionRow,
  now: Date
): Promise<'sent' | 'skipped' | 'failed'> {
  try {
    const instance = await resolveWarningInstance(sub);
    if (!instance) return 'skipped';

    const daysLeft = Math.max(
      1,
      Math.ceil(
        (sub.expiresAt.getTime() - now.getTime()) / (24 * 60 * 60 * 1000)
      )
    );
    const daysText = daysLeft === 1 ? 'em 1 dia' : `em ${daysLeft} dias`;
    const expiryBR = formatExpiryBR(sub.expiresAt);
    const message = sub.payUrl
      ? `Olá! Seu plano da CineON vence ${daysText} (${expiryBR}). Para continuar assistindo sem interrupção, renove aqui: ${sub.payUrl}`
      : `Olá! Seu plano da CineON vence ${daysText} (${expiryBR}). Para continuar assistindo sem interrupção, fale com a gente aqui no WhatsApp para renovar.`;

    await evolutionApi.sendTextMessage(instance.name, sub.phone, message);
    await prisma.subscription.update({
      where: { id: sub.id },
      data: { warnedAt: new Date() },
    });

    logger.info('[Assinaturas] Aviso de vencimento enviado', {
      subscriptionId: sub.id,
      phone: sub.phone,
      instance: instance.name,
      expiresAt: sub.expiresAt,
    });
    return 'sent';
  } catch (error: unknown) {
    logger.error('[Assinaturas] Falha ao enviar aviso de vencimento', {
      subscriptionId: sub.id,
      error: error instanceof Error ? error.message : undefined,
    });
    return 'failed';
  }
}

/**
 * Rotina diária de aviso de vencimento para assinaturas 'active' que vencem em até 3 dias.
 */
export async function runExpiryWarnings(): Promise<{
  sent: number;
  skipped: number;
  failed: number;
}> {
  const result = { sent: 0, skipped: 0, failed: 0 };
  const now = new Date();
  const windowEnd = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);

  try {
    const due = await prisma.subscription.findMany({
      where: {
        status: 'active',
        expiresAt: { gt: now, lte: windowEnd },
      },
      include: {
        contact: {
          select: {
            id: true,
            companyId: true,
            optOut: true,
            preferredInstanceName: true,
          },
        },
      },
      orderBy: { expiresAt: 'asc' },
    });

    if (due.length === 0) {
      logger.info('[Assinaturas] Nenhum vencimento em 3 dias para avisar.');
      return result;
    }

    for (const sub of due) {
      const status = await processSingleExpiryWarning(sub, now);
      result[status]++;
    }
  } catch (error: unknown) {
    logger.error(
      '[Assinaturas] Erro na rotina de avisos de vencimento',
      error instanceof Error ? error : { error: String(error) }
    );
  }

  logger.info('[Assinaturas] Rotina de avisos concluída', result);
  return result;
}

function buildManualNoticeText(params: {
  status: string;
  expiresAt: Date;
  payUrl: string | null;
  username: string;
}): string {
  const expiryBR = formatExpiryBR(params.expiresAt);
  const renewTail = params.payUrl
    ? `Para renovar agora, acesse: ${params.payUrl}`
    : 'Fale com a gente aqui no WhatsApp para renovar.';

  if (params.status === 'expired') {
    return `Olá! Seu acesso da CineON (usuário: ${params.username}) venceu em ${expiryBR}. ${renewTail}`;
  }
  if (params.status === 'trial') {
    return `Olá! Seu teste da CineON (usuário: ${params.username}) está liberado. Gostou? ${renewTail}`;
  }
  return `Olá! Passando para lembrar que seu plano da CineON (usuário: ${params.username}) vence em ${expiryBR}. ${renewTail}`;
}

export async function sendManualSubscriptionNotice(
  subscriptionId: string,
  overrideInstanceName?: string | null
): Promise<{
  result: 'sent' | 'not_found' | 'opt_out' | 'no_instance';
  instanceName?: string;
}> {
  const sub = await prisma.subscription.findUnique({
    where: { id: subscriptionId },
    include: {
      contact: {
        select: {
          companyId: true,
          optOut: true,
          preferredInstanceName: true,
        },
      },
    },
  });
  if (!sub) return { result: 'not_found' };
  if (sub.contact?.optOut) return { result: 'opt_out' };

  const preferredInstanceName =
    overrideInstanceName !== undefined
      ? overrideInstanceName
      : (sub.contact?.preferredInstanceName ?? null);

  const instance = await pickInstanceWithFallback(
    sub.contact?.companyId,
    sub.phone,
    preferredInstanceName
  );
  if (!instance) return { result: 'no_instance' };

  const effectiveStatus = getEffectiveSubscriptionStatus(
    sub.status,
    sub.expiresAt
  );
  const message = buildManualNoticeText({
    status: effectiveStatus,
    expiresAt: sub.expiresAt,
    payUrl: sub.payUrl,
    username: sub.username,
  });

  await evolutionApi.sendTextMessage(instance.name, sub.phone, message);
  await prisma.subscription.update({
    where: { id: sub.id },
    data: { warnedAt: new Date() },
  });

  logger.info('[Assinaturas] Aviso manual enviado', {
    subscriptionId: sub.id,
    phone: sub.phone,
    instance: instance.name,
  });
  return { result: 'sent', instanceName: instance.name };
}
