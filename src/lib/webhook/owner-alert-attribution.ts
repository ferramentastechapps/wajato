import { logger } from '@/lib/logger';
import { prisma } from '@/lib/prisma';
import {
  decideOwnerAlert,
  resolveOwnerAlertPhone,
  buildOwnerAlertMessage,
} from '@/lib/owner-alert';
import { toWebhookErrMeta } from '@/lib/webhook/types';

async function resolveOwnerAlertConfigPhone(
  companyId: string | null
): Promise<string | null> {
  if (companyId) {
    const cfg = await prisma.chatbotConfig.findUnique({
      where: { companyId },
      select: { ownerAlertPhone: true },
    });
    if (cfg?.ownerAlertPhone) return cfg.ownerAlertPhone;
  }
  const globalCfg = await prisma.chatbotConfig.findUnique({
    where: { id: 'global' },
    select: { ownerAlertPhone: true },
  });
  return globalCfg?.ownerAlertPhone || null;
}

async function resolveCompanyIdForContact(
  campaignCompanyId: string | null,
  contactId: string
): Promise<string | null> {
  if (campaignCompanyId) return campaignCompanyId;
  const contact = await prisma.contact.findUnique({
    where: { id: contactId },
    select: { companyId: true },
  });
  return contact?.companyId || null;
}

/**
 * Alerta ao dono (WhatsApp) quando um contato responde a uma campanha pela
 * PRIMEIRA vez naquela campanha: o chip principal (instância oficial da
 * empresa) avisa o telefone configurado em ChatbotConfig.ownerAlertPhone
 * (fallback: env OWNER_ALERT_PHONE; a config global vale como padrão).
 * Fire-and-forget: quem chama usa .catch — falha aqui NUNCA quebra o webhook.
 */
export async function notifyOwnerOfCampaignReply(args: {
  contactPhone: string;
  contactName: string | null;
  contactId: string;
  campaignId: string;
  campaignName: string;
  campaignCompanyId: string | null;
  attributedLogId: string;
  replyText: string;
  receivingInstanceName: string;
}): Promise<void> {
  const priorReplies = await prisma.messageLog.count({
    where: {
      contactId: args.contactId,
      campaignId: args.campaignId,
      repliedAt: { not: null },
      id: { not: args.attributedLogId },
    },
  });

  const companyId = await resolveCompanyIdForContact(
    args.campaignCompanyId,
    args.contactId
  );
  const configPhone = await resolveOwnerAlertConfigPhone(companyId);
  const ownerPhone = resolveOwnerAlertPhone(
    configPhone,
    process.env.OWNER_ALERT_PHONE
  );

  const instances = companyId
    ? await prisma.whatsAppInstance.findMany({
        where: { companyId },
        select: { name: true, isOfficial: true },
      })
    : [];

  const decision = decideOwnerAlert({
    hasPriorReply: priorReplies > 0,
    contactPhone: args.contactPhone,
    ownerPhone,
    receivingInstanceName: args.receivingInstanceName,
    instances,
  });

  if (!decision.shouldAlert) {
    logger.info(
      `[OwnerAlert] Sem alerta: resposta de ${args.contactPhone} na campanha ${args.campaignId} (${decision.reason})`
    );
    return;
  }

  const text = buildOwnerAlertMessage({
    contactName: args.contactName,
    contactPhone: args.contactPhone,
    campaignName: args.campaignName,
    replyText: args.replyText,
    receivingInstanceName: args.receivingInstanceName,
  });

  const { evolutionApi } = await import('@/lib/evolution');
  await evolutionApi.sendTextMessage(
    decision.senderInstanceName,
    decision.ownerPhone,
    text
  );
  logger.info(
    `[OwnerAlert] Alerta enviado ao dono (${decision.ownerPhone}) via ${decision.senderInstanceName}: resposta de ${args.contactPhone} na campanha "${args.campaignName}"`
  );
}

/**
 * Marca a última mensagem de campanha enviada nos últimos 7 dias como respondida
 * e dispara alerta ao dono de forma assíncrona.
 */
export async function attributeCampaignReply(params: {
  phone: string;
  pushName: string | null;
  messageText: string;
  instanceName: string;
}): Promise<void> {
  const { phone, pushName, messageText, instanceName } = params;
  try {
    const lastSentLog = await prisma.messageLog.findFirst({
      where: {
        contact: { phone },
        repliedAt: null,
        sentAt: { not: null, gte: new Date(Date.now() - 7 * 24 * 3600 * 1000) },
      },
      orderBy: { sentAt: 'desc' },
      select: {
        id: true,
        contactId: true,
        campaignId: true,
        campaign: { select: { name: true, companyId: true } },
      },
    });
    if (lastSentLog) {
      await prisma.messageLog.update({
        where: { id: lastSentLog.id },
        data: { repliedAt: new Date() },
      });

      notifyOwnerOfCampaignReply({
        contactPhone: phone,
        contactName:
          pushName && !String(pushName).includes('@')
            ? String(pushName).trim()
            : null,
        contactId: lastSentLog.contactId,
        campaignId: lastSentLog.campaignId,
        campaignName: lastSentLog.campaign.name,
        campaignCompanyId: lastSentLog.campaign.companyId,
        attributedLogId: lastSentLog.id,
        replyText: messageText,
        receivingInstanceName: instanceName,
      }).catch((err: unknown) => {
        logger.error(
          '[OwnerAlert] Erro ao alertar o dono',
          toWebhookErrMeta(err)
        );
      });
    }
  } catch {}
}
