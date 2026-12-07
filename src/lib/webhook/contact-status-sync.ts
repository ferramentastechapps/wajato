import { prisma } from '@/lib/prisma';
import { sentMessagesCache } from '@/lib/sent-messages-cache';
import { resolvePhoneFromJid } from '@/lib/webhook/jid-phone';

/**
 * Salva atualização de Status do WhatsApp (status@broadcast).
 */
export async function saveStatusBroadcastUpdate(params: {
  instanceName: string;
  senderJid: string;
  phone: string;
  pushName: string | null;
  messageText: string;
  messageData: any;
  incomingMessageId: string | undefined;
}): Promise<void> {
  const {
    instanceName,
    senderJid,
    phone,
    pushName,
    messageText,
    messageData,
    incomingMessageId,
  } = params;
  try {
    let mediaType = 'text';
    let content = messageText || '';
    let mediaUrl: string | null = null;

    const messageObj = messageData?.message;
    if (messageObj?.imageMessage) {
      mediaType = 'image';
      content = messageObj.imageMessage.caption || '';
      mediaUrl = `/api/chat/media?instanceName=${instanceName}&messageId=${incomingMessageId}&fromMe=false&remoteJid=status@broadcast`;
    } else if (messageObj?.videoMessage) {
      mediaType = 'video';
      content = messageObj.videoMessage.caption || '';
      mediaUrl = `/api/chat/media?instanceName=${instanceName}&messageId=${incomingMessageId}&fromMe=false&remoteJid=status@broadcast`;
    } else if (messageObj?.audioMessage) {
      mediaType = 'audio';
      mediaUrl = `/api/chat/media?instanceName=${instanceName}&messageId=${incomingMessageId}&fromMe=false&remoteJid=status@broadcast`;
    }

    await prisma.whatsAppStatus.create({
      data: {
        instanceName,
        senderJid,
        senderName: pushName || phone,
        mediaType,
        content,
        mediaUrl,
      },
    });
    console.log(
      `[Webhook] Novo status de ${pushName || phone} salvo para a instância ${instanceName}`
    );
  } catch (err: any) {
    console.error(
      '[Webhook] Erro ao processar atualização de status:',
      err.message
    );
  }
}

/**
 * Cadastra ou atualiza o contato no banco local com isolamento por empresa.
 */
export async function upsertInboundContact(params: {
  phone: string;
  pushName: string | null;
  instanceName: string;
}): Promise<void> {
  const { phone, pushName, instanceName } = params;
  try {
    let assignedCompanyId: string | null = null;
    if (instanceName) {
      const instRecord = await prisma.whatsAppInstance.findUnique({
        where: { name: instanceName },
        select: { companyId: true },
      });
      if (instRecord?.companyId) {
        assignedCompanyId = instRecord.companyId;
      }
    }

    if (!assignedCompanyId) {
      const defaultComp = await prisma.company.findFirst({
        where: { isDefault: true },
        select: { id: true },
      });
      assignedCompanyId = defaultComp?.id || null;
    }

    const validName =
      pushName && !pushName.includes('@') ? pushName.trim() : null;
    const contact = await prisma.contact.findUnique({ where: { phone } });

    if (!contact) {
      await prisma.contact.create({
        data: {
          phone,
          name: validName,
          companyId: assignedCompanyId,
          tags: ['inbound', 'whatsapp'],
        },
      });
      console.log(
        `[Webhook] Contato ${phone} cadastrado automaticamente (empresa: ${assignedCompanyId}, nome: ${validName || 'Sem nome'})`
      );
    } else {
      const dataToUpdate: any = {};
      if (!contact.name && validName) {
        dataToUpdate.name = validName;
      }
      if (!contact.companyId && assignedCompanyId) {
        dataToUpdate.companyId = assignedCompanyId;
      }
      if (Object.keys(dataToUpdate).length > 0) {
        await prisma.contact.update({
          where: { id: contact.id },
          data: dataToUpdate,
        });
        console.log(`[Webhook] Contato ${phone} atualizado:`, dataToUpdate);
      }
    }
  } catch (err: any) {
    console.error(
      `[Webhook] Erro ao cadastrar/atualizar contato ${phone}:`,
      err.message
    );
  }
}

/**
 * Trata mensagens enviadas pela própria instância (`fromMe = true`):
 * pausa o chatbot por 30m quando a interação foi manual.
 */
export async function handleOutgoingFromMe(params: {
  messageData: any;
  remoteJid: string;
  incomingMessageId: string | undefined;
}): Promise<void> {
  const { messageData, remoteJid, incomingMessageId } = params;
  const altJid =
    messageData?.key?.remoteJidAlt || messageData?.key?.participantAlt;
  const senderJid =
    altJid && altJid.includes('@s.whatsapp.net') ? altJid : remoteJid;
  const phone = resolvePhoneFromJid(senderJid);

  const isSystem = incomingMessageId
    ? await sentMessagesCache.has(incomingMessageId)
    : false;
  if (!isSystem) {
    const pausedUntil = new Date(Date.now() + 30 * 60 * 1000);
    try {
      await prisma.contact.upsert({
        where: { phone },
        update: { chatbotPausedUntil: pausedUntil },
        create: { phone, name: `+${phone}`, chatbotPausedUntil: pausedUntil },
      });
      console.log(
        `[Webhook] Chatbot pausado para ${phone} até ${pausedUntil.toISOString()} devido a resposta manual.`
      );
    } catch (err: any) {
      console.error(
        `[Webhook] Erro ao pausar chatbot para ${phone}:`,
        err.message
      );
    }
  } else if (incomingMessageId) {
    await sentMessagesCache.delete(incomingMessageId);
  }
}
