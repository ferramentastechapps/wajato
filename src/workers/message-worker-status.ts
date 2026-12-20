import { prisma } from '../lib/prisma';
import { queueMessage } from '../lib/queue';
import { logger } from '../lib/logger';
import { sendSystemAlert } from '../lib/system-alert';
import { buildDispatchablePendingWhere } from '../lib/campaign-hook-query';

/**
 * Gera número aleatório entre min e max (inclusivo).
 */
export function randomBetween(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Detecta se o erro é uma oscilação temporária de socket / conexão do Baileys.
 */
export function isTransientSocketError(errorMsg?: string): boolean {
  if (!errorMsg) return false;
  const lower = errorMsg.toLowerCase();
  return (
    lower.includes('connection closed') ||
    lower.includes('socket hang up') ||
    lower.includes('econnreset') ||
    lower.includes('etimedout') ||
    lower.includes('statusreason 428') ||
    lower.includes('stream errored') ||
    lower.includes('restart required') ||
    lower.includes('connecting')
  );
}

/**
 * Agenda dinamicamente o próximo disparo pendente da campanha ou conclui se não houver mais.
 */
export async function scheduleNextInCampaign(
  campaignId: string,
  delayMs: number
): Promise<void> {
  try {
    const currentCampaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
      select: {
        status: true,
        template: { select: { enableHook: true, hookMode: true } },
      },
    });

    if (!currentCampaign || currentCampaign.status !== 'SENDING') {
      logger.info(
        `[Worker] Campanha ${campaignId} com status "${currentCampaign?.status}". Encadeamento pausado.`
      );
      return;
    }

    const nextLog = await prisma.messageLog.findFirst({
      where: buildDispatchablePendingWhere(
        campaignId,
        currentCampaign.template
      ),
      orderBy: { updatedAt: 'asc' },
      include: { contact: true },
    });

    if (nextLog) {
      logger.info(
        `[Worker] ⏭️ Próximo contato da campanha agendado em ${Math.round(delayMs / 1000)}s: ${nextLog.contact.name || nextLog.contact.phone}`
      );
      await queueMessage(
        {
          messageLogId: nextLog.id,
          campaignId,
          contactId: nextLog.contactId,
          phone: nextLog.contact.phone,
        },
        delayMs
      );
    } else {
      const remainingPending = await prisma.messageLog.count({
        where: { campaignId, status: 'PENDING' },
      });
      if (remainingPending === 0) {
        await prisma.campaign.update({
          where: { id: campaignId },
          data: { status: 'COMPLETED' },
        });
        logger.info(
          `[Worker] 🏁 Campanha ${campaignId} concluída com sucesso! Todos os contatos processados.`
        );
      } else {
        logger.info(
          `[Worker] 🛡️ Todos os ganchos da campanha ${campaignId} foram disparados (${remainingPending} aguardando resposta). Mantendo campanha em SENDING.`
        );
      }
    }
  } catch (err: unknown) {
    logger.error('[Worker] Erro ao agendar próximo contato da campanha:', {
      error: err instanceof Error ? err.message : undefined,
    });
  }
}

function computeNextAllowedWindowDate(
  nowBRT: Date,
  startHour: number,
  endHour: number,
  allowedDays: number[]
): Date {
  const nextAllowedDate = new Date(nowBRT);
  if (nowBRT.getHours() >= endHour) {
    nextAllowedDate.setDate(nextAllowedDate.getDate() + 1);
    nextAllowedDate.setHours(startHour, 0, 0, 0);
  } else if (nowBRT.getHours() < startHour) {
    nextAllowedDate.setHours(startHour, 0, 0, 0);
  }

  while (!allowedDays.includes(nextAllowedDate.getDay())) {
    nextAllowedDate.setDate(nextAllowedDate.getDate() + 1);
    nextAllowedDate.setHours(startHour, 0, 0, 0);
  }
  return nextAllowedDate;
}

/**
 * Verifica se está dentro da janela permitida (hora e dias em BRT); se estiver fora,
 * re-agenda o job no BullMQ e retorna `true`.
 */
export async function rescheduleIfOutsideWindow(params: {
  campaign: {
    startHour?: number | null;
    endHour?: number | null;
    allowedDays?: number[] | null;
  };
  campaignId: string;
  messageLogId: string;
  contactId: string;
  phone: string;
}): Promise<boolean> {
  const { campaign, campaignId, messageLogId, contactId, phone } = params;
  const startHour = campaign.startHour ?? 8;
  const endHour = campaign.endHour ?? 20;
  const allowedDays = campaign.allowedDays?.length
    ? campaign.allowedDays
    : [1, 2, 3, 4, 5, 6];

  const nowBRT = new Date(
    new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' })
  );
  const currentHour = nowBRT.getHours();

  if (
    allowedDays.includes(nowBRT.getDay()) &&
    currentHour >= startHour &&
    currentHour < endHour
  ) {
    return false;
  }

  const nextAllowedDate = computeNextAllowedWindowDate(
    nowBRT,
    startHour,
    endHour,
    allowedDays
  );
  const delayMs = Math.max(
    60_000,
    nextAllowedDate.getTime() - nowBRT.getTime()
  );

  logger.info(
    `🌙 [Janela de Horários] Fora do horário permitido (${startHour}h-${endHour}h). Pausando e reagendando mensagem para ${nextAllowedDate.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}`,
    {
      campaignId,
      messageLogId,
      phone,
      delayMinutes: Math.round(delayMs / 60000),
    }
  );

  await queueMessage({ messageLogId, campaignId, contactId, phone }, delayMs);
  return true;
}

const NON_TECHNICAL_ERROR_PREFIXES = ['Duplicata prevenida:'];

function isNonTechnicalLogError(error?: string | null): boolean {
  if (!error) return false;
  return (
    isTransientSocketError(error) ||
    NON_TECHNICAL_ERROR_PREFIXES.some((prefix) => error.startsWith(prefix))
  );
}

/**
 * Circuit Breaker: pausa a campanha automaticamente se a taxa de falha técnica for excessiva (>35%).
 */
export async function checkCampaignDegradation(
  campaignId: string
): Promise<void> {
  try {
    const nonTechnicalErrors = [
      'Número de telefone não possui conta ativa no WhatsApp',
      'Contato em opt-out (não deseja receber mensagens)',
      'Mensagem já enviada anteriormente nesta campanha',
      'Campanha não está ativa',
    ];

    const allProcessed = await prisma.messageLog.findMany({
      where: {
        campaignId,
        status: { in: ['SENT', 'FAILED', 'DELIVERED', 'READ'] },
        // NOT IN exclui error NULL no SQL; sem isso os envios bem-sucedidos somem da conta
        OR: [{ error: null }, { error: { notIn: nonTechnicalErrors } }],
      },
      select: { status: true, error: true },
    });

    const technicalLogs = allProcessed.filter(
      (l) => !isNonTechnicalLogError(l.error)
    );
    const totalProcessed = technicalLogs.length;

    if (totalProcessed >= 10) {
      const totalFailed = technicalLogs.filter(
        (l) => l.status === 'FAILED'
      ).length;
      const failureRate = totalFailed / totalProcessed;
      if (failureRate > 0.35 && totalFailed >= 4) {
        const campaign = await prisma.campaign.findUnique({
          where: { id: campaignId },
          select: { name: true },
        });
        await prisma.campaign.update({
          where: { id: campaignId },
          data: { status: 'PAUSED' },
        });
        logger.warn(
          '⚠️ Circuit Breaker: Campanha pausada automaticamente devido à taxa de falha técnica excessiva (>35%)',
          {
            campaignId,
            totalFailed,
            totalProcessed,
            failureRate: Math.round(failureRate * 100) + '%',
          }
        );
        await sendSystemAlert(
          `⚠️ *Campanha Pausada Automaticamente*\n\n` +
            `📣 Campanha: ${campaign?.name || campaignId}\n` +
            `❌ Taxa de falha: ${Math.round(failureRate * 100)}%\n` +
            `📊 ${totalFailed}/${totalProcessed} mensagens falharam\n\n` +
            `Sistema pausou envios por segurança.`
        );
      }
    }
  } catch (err: unknown) {
    logger.error('Erro ao verificar degradação da campanha', {
      campaignId,
      error: err instanceof Error ? err.message : undefined,
    });
  }
}

/**
 * Verifica o status de todos os logs da campanha e a finaliza quando não restam pendentes.
 */
export async function checkAndUpdateCampaignStatus(
  campaignId: string
): Promise<void> {
  const pendingCount = await prisma.messageLog.count({
    where: {
      campaignId,
      status: 'PENDING',
    },
  });

  if (pendingCount === 0) {
    await prisma.campaign.update({
      where: { id: campaignId },
      data: { status: 'COMPLETED' },
    });
    logger.info('Campanha concluída com sucesso', { campaignId });
  }
}

/**
 * Calcula o intervalo em ms para a próxima mensagem respeitando pausa por lote.
 */
export async function computeBatchAwareNextDelayMs(campaign: {
  id: string;
  delayMin?: number | null;
  delayMax?: number | null;
  batchSize?: number | null;
  batchCooldown?: number | null;
}): Promise<number> {
  const delayMinMs = (campaign.delayMin || 5) * 1000;
  const delayMaxMs = (campaign.delayMax || 15) * 1000;
  let nextDelayMs =
    Math.floor(Math.random() * (delayMaxMs - delayMinMs + 1)) + delayMinMs;

  if (campaign.batchSize && campaign.batchSize > 0) {
    const dispatchedCount = await prisma.messageLog.count({
      where: {
        campaignId: campaign.id,
        OR: [
          { status: { in: ['SENT', 'DELIVERED', 'READ'] } },
          { hookStatus: { in: ['SENT', 'REPLIED'] } },
        ],
      },
    });
    if (dispatchedCount > 0 && dispatchedCount % campaign.batchSize === 0) {
      nextDelayMs = (campaign.batchCooldown || 600) * 1000;
      logger.info(
        `[Worker] Pausa de lote atingida (${dispatchedCount} mensagens enviadas). Aguardando ${nextDelayMs / 1000}s.`
      );
    }
  }
  return nextDelayMs;
}
