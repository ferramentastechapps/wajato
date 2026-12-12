/**
 * Alerta genérico do sistema ao dono (erros, avisos, notificações).
 * Usa o telefone configurado em ChatbotConfig.ownerAlertPhone.
 */
import { prisma } from './prisma';
import { evolutionApi } from './evolution';
import { logger } from './logger';

async function getOwnerAlertPhone(): Promise<string | null> {
  const config = await prisma.chatbotConfig.findUnique({
    where: { id: 'global' },
    select: { ownerAlertPhone: true },
  });
  const phone = (config?.ownerAlertPhone || '').replace(/\D/g, '');
  return phone.length >= 10 ? phone : null;
}

async function getAvailableInstance(): Promise<string | null> {
  const instances = await prisma.whatsAppInstance.findMany({
    where: {
      status: 'CONNECTED',
      allowCampaigns: true,
      healthScore: { gte: 50 },
    },
    orderBy: { dailyMsgCount: 'asc' },
    take: 1,
  });
  return instances[0]?.name || null;
}

export async function sendSystemAlert(message: string): Promise<boolean> {
  try {
    const ownerPhone = await getOwnerAlertPhone();
    if (!ownerPhone) {
      logger.info('[SystemAlert] Sem telefone do dono configurado — alerta não enviado');
      return false;
    }

    const instance = await getAvailableInstance();
    if (!instance) {
      logger.warn('[SystemAlert] Sem instância disponível — alerta não enviado');
      return false;
    }

    await evolutionApi.sendTextMessage(instance, ownerPhone, message);
    logger.info('[SystemAlert] Alerta enviado ao dono', { ownerPhone, instance });
    return true;
  } catch (error: unknown) {
    logger.error(
      '[SystemAlert] Erro ao enviar alerta ao dono',
      error instanceof Error ? error : { error: String(error) }
    );
    return false;
  }
}
