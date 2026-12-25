/**
 * Alerta genérico do sistema ao dono (erros, avisos, notificações).
 * Envia EXCLUSIVAMENTE pela instância oficial (isOfficial: true) conectada,
 * evitando consumo de cota ou risco em chips de campanha/aquecimento.
 */
import { prisma } from './prisma';
import { evolutionApi } from './evolution';
import { logger } from './logger';
import { resolveOwnerAlertPhoneChain } from './owner-alert';

export interface SystemAlertOptions {
  companyId?: string | null;
}

async function getOwnerAlertPhone(
  companyId?: string | null
): Promise<string | null> {
  const candidates: Array<string | null | undefined> = [];

  if (companyId) {
    const [company, companyConfig] = await Promise.all([
      prisma.company.findUnique({
        where: { id: companyId },
        select: { ownerAlertPhone: true },
      }),
      prisma.chatbotConfig.findUnique({
        where: { companyId },
        select: { ownerAlertPhone: true },
      }),
    ]);
    candidates.push(company?.ownerAlertPhone, companyConfig?.ownerAlertPhone);
  }

  const globalConfig = await prisma.chatbotConfig.findUnique({
    where: { id: 'global' },
    select: { ownerAlertPhone: true },
  });
  candidates.push(globalConfig?.ownerAlertPhone);

  return resolveOwnerAlertPhoneChain(candidates, process.env.OWNER_ALERT_PHONE);
}

async function getOfficialInstance(
  companyId?: string | null
): Promise<string | null> {
  if (companyId) {
    const companyOfficials = await prisma.whatsAppInstance.findMany({
      where: {
        status: 'CONNECTED',
        isOfficial: true,
        companyId,
      },
      orderBy: [{ healthScore: 'desc' }, { dailyMsgCount: 'asc' }],
      take: 1,
    });
    if (companyOfficials[0]?.name) {
      return companyOfficials[0].name;
    }
  }

  const officials = await prisma.whatsAppInstance.findMany({
    where: {
      status: 'CONNECTED',
      isOfficial: true,
    },
    orderBy: [{ healthScore: 'desc' }, { dailyMsgCount: 'asc' }],
    take: 1,
  });
  return officials[0]?.name || null;
}

export async function sendSystemAlert(
  message: string,
  options: SystemAlertOptions = {}
): Promise<boolean> {
  try {
    const ownerPhone = await getOwnerAlertPhone(options.companyId);
    if (!ownerPhone) {
      logger.info(
        '[SystemAlert] Sem telefone do dono configurado — alerta não enviado'
      );
      return false;
    }

    const instance = await getOfficialInstance(options.companyId);
    if (!instance) {
      logger.warn(
        '[SystemAlert] Nenhuma instância oficial conectada — alerta não enviado',
        { companyId: options.companyId ?? null }
      );
      return false;
    }

    await evolutionApi.sendTextMessage(instance, ownerPhone, message);
    logger.info('[SystemAlert] Alerta enviado ao dono', {
      ownerPhone,
      instance,
    });
    return true;
  } catch (error: unknown) {
    logger.error(
      '[SystemAlert] Erro ao enviar alerta ao dono',
      error instanceof Error ? error : { error: String(error) }
    );
    return false;
  }
}
