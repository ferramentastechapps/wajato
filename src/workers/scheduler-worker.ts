/**
 * scheduler-worker.ts
 * Worker de agendamento de campanhas.
 * Verifica a cada 60 segundos se há campanhas com scheduledAt <= now() com status DRAFT
 * e as dispara automaticamente via a action de start.
 */
import { prisma } from '../lib/prisma';
import { messageQueue, queueMessage } from '../lib/queue';
import { resolveContactsForSegment } from '../lib/segment-resolver';
import { logger } from '../lib/logger';
import { runProxySelfHealer } from '../lib/proxy-healer';
import { runNetworkWarmup } from './network-warmup-worker';
import { isSameCalendarDayInBRT, getRampUpTarget, isWeekend, allocateDailyQuota, getCurrentShift } from '../lib/warmup-schedule';

logger.info('Worker de agendamento de campanhas (Scheduler) iniciado.');

const POLL_INTERVAL_MS = 60_000; // 60 segundos

async function dispatchScheduledCampaigns() {
  try {
    const now = new Date();

    // Busca campanhas em DRAFT com scheduledAt no passado ou presente
    const campaigns = await prisma.campaign.findMany({
      where: {
        status: 'DRAFT',
        scheduledAt: {
          lte: now,
          not: null,
        },
      },
      include: {
        group: {
          include: {
            contacts: {
              select: { id: true, phone: true },
            },
          },
        },
        segment: true,
        template: { select: { id: true, name: true } },
      },
    });

    if (campaigns.length === 0) return;

    logger.info('Campanhas agendadas encontradas para despachar', { count: campaigns.length });

    for (const campaign of campaigns) {
      try {
        let contacts: { id: string; phone: string }[] = [];

        if (campaign.segmentId && campaign.segment) {
          const filters = typeof campaign.segment.filters === 'string'
            ? JSON.parse(campaign.segment.filters)
            : (campaign.segment.filters as any);
          contacts = await resolveContactsForSegment(filters);
        } else if (campaign.group) {
          contacts = campaign.group.contacts;
        }

        if (contacts.length === 0) {
          logger.warn('Campanha sem contatos. Ignorando.', { campaignId: campaign.id });
          // Marca como COMPLETED diretamente
          await prisma.campaign.update({
            where: { id: campaign.id },
            data: { status: 'COMPLETED' },
          });
          continue;
        }

        // Muda status para SENDING antes de enfileirar
        await prisma.campaign.update({
          where: { id: campaign.id },
          data: { status: 'SENDING' },
        });

        // Prepara os logs dos contatos da campanha
        for (const contact of contacts) {
          await prisma.messageLog.create({
            data: {
              campaignId: campaign.id,
              contactId: contact.id,
              status: 'PENDING',
            },
          });
        }

        // Inicia a esteira dinâmica: enfileira apenas o primeiro contato imediatamente
        const firstPending = await prisma.messageLog.findFirst({
          where: { campaignId: campaign.id, status: 'PENDING' },
          orderBy: { updatedAt: 'asc' },
          include: { contact: true },
        });

        if (firstPending) {
          await queueMessage(
            {
              messageLogId: firstPending.id,
              campaignId: campaign.id,
              contactId: firstPending.contactId,
              phone: firstPending.contact.phone,
            },
            0
          );
        } else {
          await prisma.campaign.update({
            where: { id: campaign.id },
            data: { status: 'COMPLETED' },
          });
        }

        logger.info('Campanha agendada despachada para a esteira dinâmica', {
          campaignId: campaign.id,
          campaignName: campaign.name,
          contactsCount: contacts.length,
        });
      } catch (err: any) {
        logger.error('Erro ao despachar campanha agendada', { campaignId: campaign.id, error: err.message });
      }
    }
  } catch (err: any) {
    logger.error('Erro crítico no loop de agendamento do Scheduler', { error: err.message });
  }
}

/**
 * Auto-Healer de Campanhas:
 * Verifica periodicamente se há campanhas no status SENDING que tenham mensagens PENDING,
 * mas por qualquer motivo (reboot, erro transitório) não possuem nenhum job ativo/agendado na fila.
 */
async function runCampaignAutoHealer() {
  try {
    const runningCampaigns = await prisma.campaign.findMany({
      where: { status: 'SENDING' },
    });

    for (const camp of runningCampaigns) {
      // 1. Verifica se está dentro da janela de horários permitida antes de tentar reativar
      const nowBRT = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }));
      const currentHour = nowBRT.getHours();
      const currentDay = nowBRT.getDay();
      const isDayAllowed = (camp.allowedDays || [1, 2, 3, 4, 5, 6]).includes(currentDay);
      const isHourAllowed = currentHour >= (camp.startHour ?? 8) && currentHour < (camp.endHour ?? 20);

      if (!isDayAllowed || !isHourAllowed) {
        // Fora da janela permitida: o worker já reagendou o job para amanhã, não interferir
        continue;
      }

      const nextPending = await prisma.messageLog.findFirst({
        where: { campaignId: camp.id, status: 'PENDING' },
        orderBy: { updatedAt: 'asc' },
        include: { contact: true },
      });

      if (nextPending) {
        const jobs = await messageQueue.getJobs(['active', 'delayed', 'waiting'], 0, 500);
        const hasJob = jobs.some(j => j.data?.campaignId === camp.id);
        if (!hasJob) {
          logger.info(`[Auto-Healer] Campanha ${camp.name} estava ativa com contatos pendentes mas sem job na fila. Reativando envio do contato ${nextPending.id}...`);
          await queueMessage(
            {
              messageLogId: nextPending.id,
              campaignId: camp.id,
              contactId: nextPending.contactId,
              phone: nextPending.contact.phone,
            },
            0
          );
        }
      } else {
        await prisma.campaign.update({
          where: { id: camp.id },
          data: { status: 'COMPLETED' },
        });
      }
    }
  } catch (healerErr: any) {
    logger.error('[Auto-Healer] Erro no verificador de campanhas:', healerErr?.message);
  }
}

// Executa imediatamente na inicialização e depois a cada 30 segundos
setInterval(runCampaignAutoHealer, 30_000);

// Executa imediatamente na inicialização e depois a cada intervalo
dispatchScheduledCampaigns();
setInterval(dispatchScheduledCampaigns, POLL_INTERVAL_MS);

// ─── Cron diário: zera contadores de chip às 00:05 BRT ──────────────────────
/**
 * Agenda o reset diário dos contadores (dailyMsgCount) de todos os chips.
 * Executa às 00:05 BRT (03:05 UTC) todo dia.
 *
 * Isso corrige o bug identificado v3.0: resetDailyMsgCounters() nunca
 * era chamado automaticamente, fazendo o dailyMsgCount acumular para sempre.
 */
async function scheduleDailyChipReset() {
  const { resetDailyMsgCounters } = await import('../lib/chip-router');

  function getMsUntilNextReset(): number {
    const now = new Date();
    // Próximo 03:05 UTC = 00:05 BRT
    const next = new Date(now);
    next.setUTCHours(3, 5, 0, 0);
    if (next.getTime() <= now.getTime()) {
      // Já passou hoje, agenda para amanhã
      next.setUTCDate(next.getUTCDate() + 1);
    }
    return next.getTime() - now.getTime();
  }

  async function runReset() {
    logger.info('[Scheduler] Iniciando reset diário dos contadores de chip...');
    await resetDailyMsgCounters();
    logger.info('[Scheduler] ✅ Reset diário dos chips concluído.');
    // Re-agenda para o próximo dia
    setTimeout(runReset, getMsUntilNextReset());
  }

  // Agenda o primeiro reset
  const msUntilFirst = getMsUntilNextReset();
  logger.info(`[Scheduler] Reset de chips agendado em ${Math.round(msUntilFirst / 3600000)}h.`);
  setTimeout(runReset, msUntilFirst);
}

scheduleDailyChipReset().catch(err =>
  logger.error('[Scheduler] Erro ao iniciar cron de reset de chips:', err)
);

// ─── Cron diário: aviso de vencimento de assinaturas às 09:05 BRT ────────────
/**
 * Envia, uma vez ao dia de manhã, o aviso de vencimento para assinaturas
 * 'active' que vencem em até 3 dias (ver src/lib/subscriptions.ts).
 * Executa às 09:05 BRT (12:05 UTC) todo dia.
 * Roda dentro do wajato-worker (este arquivo é importado pelo message-worker).
 */
async function scheduleDailyExpiryWarnings() {
  const { runExpiryWarnings } = await import('../lib/subscriptions');

  function getMsUntilNextRun(): number {
    const now = new Date();
    // Próximo 12:05 UTC = 09:05 BRT
    const next = new Date(now);
    next.setUTCHours(12, 5, 0, 0);
    if (next.getTime() <= now.getTime()) {
      // Já passou hoje, agenda para amanhã
      next.setUTCDate(next.getUTCDate() + 1);
    }
    return next.getTime() - now.getTime();
  }

  async function runWarnings() {
    logger.info('[Scheduler] Iniciando avisos diários de vencimento de assinaturas...');
    await runExpiryWarnings();
    logger.info('[Scheduler] ✅ Avisos de vencimento concluídos.');
    // Re-agenda para o próximo dia
    setTimeout(runWarnings, getMsUntilNextRun());
  }

  // Agenda a primeira execução
  const msUntilFirst = getMsUntilNextRun();
  logger.info(`[Scheduler] Avisos de vencimento agendados em ${Math.round(msUntilFirst / 3600000)}h.`);
  setTimeout(runWarnings, msUntilFirst);
}

scheduleDailyExpiryWarnings().catch(err =>
  logger.error('[Scheduler] Erro ao iniciar cron de avisos de vencimento:', err)
);

// ─── Cron de Auto-Healing de Campanhas de Aquecimento (Verificação a cada 3 minutos) ───
/**
 * Recupera de forma automática qualquer campanha de aquecimento (WarmupCampaign)
 * que esteja no estado RUNNING mas não tenha nenhum job ativo ou agendado na fila.
 * Isso resolve travamentos causados por reinicializações de servidor ou indisponibilidade de Redis.
 */
async function healStuckWarmupCampaigns() {
  const { warmupQueue, queueWarmupMessage } = await import('../lib/warmup-queue');
  try {
    const runningCampaigns = await prisma.warmupCampaign.findMany({
      where: { status: 'RUNNING' }
    });

    if (runningCampaigns.length === 0) return;

    // Obtém todos os jobs ativos, agendados e aguardando da fila
    const delayedJobs = await warmupQueue.getJobs(['delayed', 'waiting', 'active']);
    const activeCampaignIds = new Set(delayedJobs.map(j => j.data?.campaignId).filter(Boolean));
    const now = new Date();

    for (let campaign of runningCampaigns) {
      // Se mudou o dia no fuso BRT e a cota do dia anterior ainda está travando a campanha
      if (campaign.lastMessageAt && !isSameCalendarDayInBRT(now, campaign.lastMessageAt)) {
        if (campaign.msgsSentToday >= campaign.targetMsgsToday) {
          logger.info(`[Scheduler] 🌅 Reset de novo dia detectado para campanha ${campaign.name || campaign.id}. Atualizando contadores...`);
          const nextDay = campaign.currentDay + 1;
          const isPastEnd = nextDay > campaign.totalDays;
          
          let newCurrentDay = nextDay;
          let newStatus: 'RUNNING' | 'COMPLETED' = 'RUNNING';
          let nextTarget = getRampUpTarget(nextDay, campaign.initialMsgsPerDay, campaign.maxMsgsPerDay, isWeekend());

          if (isPastEnd) {
            if (campaign.continuousMode) {
              newCurrentDay = campaign.totalDays;
              newStatus = 'RUNNING';
              nextTarget = campaign.maxMsgsPerDay;
            } else {
              newCurrentDay = nextDay;
              newStatus = 'COMPLETED';
            }
          }

          const newDayQuota = allocateDailyQuota(nextTarget);

          campaign = await prisma.warmupCampaign.update({
            where: { id: campaign.id },
            data: {
              currentDay: newCurrentDay,
              msgsSentToday: 0,
              targetMsgsToday: nextTarget,
              status: newStatus,
              morningQuota:      newDayQuota.morning,
              afternoonQuota:    newDayQuota.afternoon,
              eveningQuota:      newDayQuota.evening,
              msgsMorningSent:   0,
              msgsAfternoonSent: 0,
              msgsEveningSent:   0,
            }
          });
        }
      }

      if (!activeCampaignIds.has(campaign.id) && campaign.msgsSentToday < campaign.targetMsgsToday) {
        // Verifica se a subcota do turno atual já foi atingida antes de reativar
        const totalAllocated = campaign.morningQuota + campaign.afternoonQuota + campaign.eveningQuota;
        if (totalAllocated > 0) {
          const shift = getCurrentShift(campaign.startHour, campaign.endHour);
          if (shift) {
            const sent: Record<string, number> = {
              morning:   campaign.msgsMorningSent,
              afternoon: campaign.msgsAfternoonSent,
              evening:   campaign.msgsEveningSent,
            };
            const quota: Record<string, number> = {
              morning:   campaign.morningQuota,
              afternoon: campaign.afternoonQuota,
              evening:   campaign.eveningQuota,
            };
            if (sent[shift] >= quota[shift]) {
              logger.info(`[Scheduler] ⏳ Campanha ${campaign.name || campaign.id} travada mas subcota do turno '${shift}' já foi atingida. Aguardando próximo turno.`);
              continue;
            }
          }
        }

        logger.info(`[Scheduler] 🩹 Detectada campanha de aquecimento travada: ${campaign.name || campaign.id}. Recuperando...`);
        
        await queueWarmupMessage(
          {
            campaignId: campaign.id,
            sourceInstance: campaign.sourceInstance,
            targetPhone: campaign.targetPhone,
            isFirstMessageOfDay: true,
          },
          15000,
          5000
        );
      }
    }
  } catch (err: any) {
    logger.error('[Scheduler] Erro no auto-healing de campanhas de aquecimento:', err.message);
  }
}

// Inicia o auto-healing de campanhas na inicialização e roda a cada 3 minutos
healStuckWarmupCampaigns().catch(err =>
  logger.error('[Scheduler] Erro na verificação inicial de auto-healing do warmup:', err)
);
setInterval(() => {
  healStuckWarmupCampaigns().catch(err =>
    logger.error('[Scheduler] Erro na execução periódica do auto-healing do warmup:', err)
  );
}, 180_000);

// ─── Cron de Auto-Healing de Instâncias (Verificação a cada 60s) ─────────────
/**
 * Auto-Healer de Instâncias de WhatsApp:
 * Consulta a Evolution API periodicamente para manter o status do banco
 * perfeitamente sincronizado com a conexão real do WhatsApp.
 * - Chips 'open' são garantidos como CONNECTED e recuperam saúde.
 * - Chips 'close' são marcados como DISCONNECTED e não recebem disparos.
 */
async function syncWhatsAppInstancesWithEvolution() {
  try {
    const { evolutionApi } = await import('../lib/evolution');
    const apiInstances = await evolutionApi.fetchInstances();
    if (!Array.isArray(apiInstances)) return;

    for (const apiInst of apiInstances) {
      if (!apiInst.name) continue;
      const isOpen = apiInst.connectionStatus === 'open';

      const dbInst = await prisma.whatsAppInstance.findUnique({
        where: { name: apiInst.name },
      });

      if (!dbInst) continue;

      if (isOpen) {
        const needsUpdate = dbInst.status !== 'CONNECTED' || dbInst.healthScore < 50;
        if (needsUpdate) {
          logger.info(`[InstanceHealer] Restaurando instância ${dbInst.name} para CONNECTED (saúde: 90).`);
          await prisma.whatsAppInstance.update({
            where: { name: dbInst.name },
            data: {
              status: 'CONNECTED',
              healthScore: Math.max(dbInst.healthScore, 90),
            },
          });
        }
      } else {
        if (dbInst.status !== 'DISCONNECTED' || dbInst.allowCampaigns) {
          logger.warn(`[InstanceHealer] Instância ${dbInst.name} fechada na Evolution API. Marcando DISCONNECTED.`);
          await prisma.whatsAppInstance.update({
            where: { name: dbInst.name },
            data: {
              status: 'DISCONNECTED',
              allowCampaigns: false,
            },
          });
        }
      }
    }
  } catch (err: any) {
    logger.error('[InstanceHealer] Erro ao sincronizar status de instâncias:', err?.message);
  }
}

syncWhatsAppInstancesWithEvolution().catch(err =>
  logger.error('[Scheduler] Erro na sincronização inicial de instâncias:', err)
);
setInterval(syncWhatsAppInstancesWithEvolution, 60_000);

// ─── Cron de Auto-Healing de Proxies (Verificação a cada 5 minutos) ──────────
const PROXY_CHECK_INTERVAL_MS = 300_000;
runProxySelfHealer().catch(err =>
  logger.error('[Scheduler] Erro na verificação inicial de proxies:', err)
);
setInterval(() => {
  runProxySelfHealer().catch(err =>
    logger.error('[Scheduler] Erro na execução periódica do Proxy Healer:', err)
  );
}, PROXY_CHECK_INTERVAL_MS);

// Network Warmup: Chips conversam entre si automaticamente
// Processa fila a cada 5min e agenda mensagens do dia
setInterval(() => {
  runNetworkWarmup().catch(err =>
    logger.error('[Scheduler] Erro no Network Warmup:', err)
  );
}, 5 * 60 * 1000); // A cada 5 minutos

