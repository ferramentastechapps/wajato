import { prisma } from '@/lib/prisma';
import {
  decideOwnerAlert,
  resolveOwnerAlertPhone,
  buildOwnerAlertMessage,
} from '@/lib/owner-alert';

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
  // Dedupe: já houve resposta atribuída ANTERIOR deste contato nesta campanha?
  // (exclui o log que acabou de ser marcado como respondido nesta atribuição)
  const priorReplies = await prisma.messageLog.count({
    where: {
      contactId: args.contactId,
      campaignId: args.campaignId,
      repliedAt: { not: null },
      id: { not: args.attributedLogId },
    },
  });

  // Empresa dona da campanha; sem empresa na campanha, usa a do contato.
  let companyId = args.campaignCompanyId;
  if (!companyId) {
    const contact = await prisma.contact.findUnique({
      where: { id: args.contactId },
      select: { companyId: true },
    });
    companyId = contact?.companyId || null;
  }

  // Telefone do dono: config da empresa; sem valor, a global é o padrão;
  // sem nenhum dos dois, a env OWNER_ALERT_PHONE (resolvido no helper).
  let configPhone: string | null = null;
  if (companyId) {
    const cfg = await prisma.chatbotConfig.findUnique({
      where: { companyId },
      select: { ownerAlertPhone: true },
    });
    configPhone = cfg?.ownerAlertPhone || null;
  }
  if (!configPhone) {
    const globalCfg = await prisma.chatbotConfig.findUnique({
      where: { id: 'global' },
      select: { ownerAlertPhone: true },
    });
    configPhone = globalCfg?.ownerAlertPhone || null;
  }
  const ownerPhone = resolveOwnerAlertPhone(
    configPhone,
    process.env.OWNER_ALERT_PHONE
  );

  // Instâncias da empresa, para o helper escolher a oficial como remetente.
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
    console.log(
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
  console.log(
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

      // Alerta ao dono na primeira resposta à campanha (fire-and-forget)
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
      }).catch((err: any) => {
        console.error('[OwnerAlert] Erro ao alertar o dono:', err.message);
      });
    }
  } catch {}
}
