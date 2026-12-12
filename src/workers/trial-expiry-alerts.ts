/**
 * trial-expiry-alerts.ts
 * Envia alertas de expiração de teste: 1h antes e quando expira.
 */
import { prisma } from '../lib/prisma';
import { evolutionApi } from '../lib/evolution';
import { logger } from '../lib/logger';
import { sendSystemAlert } from '../lib/system-alert';

const RENEWAL_URL = process.env.RENEWAL_URL || 'https://wajato.ftech-apps.com.br/subscriptions';

async function sendTrialExpiryAlerts() {
  try {
    const now = new Date();
    const oneHourFromNow = new Date(now.getTime() + 60 * 60 * 1000);

    // Busca testes que expiram em ~1 hora (janela de 5 minutos)
    const expiringSoon = await prisma.subscription.findMany({
      where: {
        expiresAt: {
          gte: new Date(oneHourFromNow.getTime() - 2.5 * 60 * 1000),
          lte: new Date(oneHourFromNow.getTime() + 2.5 * 60 * 1000),
        },
        alertSentAt: null, // Ainda não enviou alerta
      },
      include: {
        contact: { select: { phone: true, name: true } },
      },
    });

    for (const sub of expiringSoon) {
      if (!sub.contact?.phone) continue;

      const instanceName = await getAvailableInstance();
      if (!instanceName) {
        logger.warn('[TrialAlerts] Nenhuma instância disponível para envio');
        continue;
      }

      const message = `🔔 *Olá${sub.contact.name ? ` ${sub.contact.name}` : ''}!*

Você tem *mais 1 hora* de teste grátis da nossa lista de streaming! 🎬

O que está achando? Está gostando do conteúdo? 😊`;

      await evolutionApi.sendTextMessage(instanceName, sub.contact.phone, message);
      await prisma.subscription.update({
        where: { id: sub.id },
        data: { alertSentAt: now },
      });

      logger.info(`[TrialAlerts] Alerta 1h enviado: ${sub.username} (${sub.contact.phone})`);
      await new Promise((r) => setTimeout(r, 2000));
    }

    // Busca testes que acabaram de expirar (últimos 5 minutos)
    const justExpired = await prisma.subscription.findMany({
      where: {
        expiresAt: {
          gte: new Date(now.getTime() - 5 * 60 * 1000),
          lte: now,
        },
        expiryNoticeSentAt: null, // Ainda não enviou aviso de expiração
      },
      include: {
        contact: { select: { phone: true, name: true } },
      },
    });

    for (const sub of justExpired) {
      if (!sub.contact?.phone) continue;

      const instanceName = await getAvailableInstance();
      if (!instanceName) continue;

      const renewalLink = sub.payUrl || RENEWAL_URL;
      const message = `⏰ *Seu teste CineON encerrou!*

Mas não se preocupe, você pode renovar agora mesmo e continuar assistindo! 🍿

👇 *Renove aqui:*
${renewalLink}`;

      await evolutionApi.sendTextMessage(instanceName, sub.contact.phone, message);
      await prisma.subscription.update({
        where: { id: sub.id },
        data: { expiryNoticeSentAt: now },
      });

      logger.info(`[TrialAlerts] Aviso expiração enviado: ${sub.username} (${sub.contact.phone})`);
      await new Promise((r) => setTimeout(r, 2000));
    }

    if (expiringSoon.length > 0 || justExpired.length > 0) {
      logger.info(
        `[TrialAlerts] Alertas enviados: ${expiringSoon.length} expirando, ${justExpired.length} expirados`
      );

      // Alerta ao dono
      const summary = [];
      if (expiringSoon.length > 0) {
        summary.push(`${expiringSoon.length} teste(s) expirando em 1h`);
      }
      if (justExpired.length > 0) {
        summary.push(`${justExpired.length} teste(s) expirado(s)`);
      }
      await sendSystemAlert(`🔔 *Alertas de Testes CineON*\n\n${summary.join('\n')}`);
    }
  } catch (error: unknown) {
    logger.error(
      '[TrialAlerts] Erro ao enviar alertas:',
      error instanceof Error ? error : { error: String(error) }
    );
  }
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

logger.info('[TrialAlerts] Worker de alertas de expiração iniciado');
sendTrialExpiryAlerts();
setInterval(sendTrialExpiryAlerts, 5 * 60 * 1000); // A cada 5 minutos
