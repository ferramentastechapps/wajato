import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getPhoneCandidates } from '@/lib/repositories/subscription-repository';
import {
  handleChatbotIncomingDebounced,
  isPhoneInCampaignCooldown,
  setChatbotCooldown,
} from '@/lib/chatbot-processor';
import { expandBrazilianPhoneVariants } from '@/lib/chat-phone';
import {
  cancelTemplateDownloadCheck,
  queueTemplateDownloadCheck,
} from '@/lib/template-followup-queue';
import {
  queueWarmupMessage,
  cancelCampaignWarmupJobs,
} from '@/lib/warmup-queue';
import { lidResolver } from '@/lib/lid-resolver';
import { handleOutgoingManualPauseFromWebhook } from '@/lib/chatbot-pause';
import { reportChipSuccess } from '@/lib/chip-router';
import { clearChipUnrepliedPausedAt } from '@/lib/chip-protection-telemetry';
import { formatMessageText } from '@/lib/spintax';
import { redisConnection } from '@/lib/redis';
import { recordChatMessage } from '@/lib/chat-store';
import { extractInboundMediaMeta, persistInboundMedia } from '@/lib/chat-media';
import type { ChatbotMediaAttachment } from '@/lib/chatbot/types';
import { detectOptOutRequest } from '@/lib/opt-out';
import { detectAlreadyHasApp } from '@/lib/chatbot/hook-reply-intent';
import {
  decideOwnerAlert,
  resolveOwnerAlertPhoneChain,
  buildOwnerAlertMessage,
} from '@/lib/owner-alert';
import { formatReactionBody } from '@/lib/chatbot/reactions';
import {
  handleConnectionUpdateEvent,
  handleGoReceiptEvent,
  handleMessagesUpdateEvent,
  handleQrTimeoutOrLogoutEvent,
} from '@/lib/webhook/status-event-handlers';
import { firstNonEmpty } from '@/lib/webhook/types';
import {
  advanceContactCrmStage,
  getDefaultNewLeadStageId,
} from '@/lib/crm-pipeline';
import { extractReferralCode } from '@/lib/referral-code';

/**
 * Normaliza um número de telefone removendo DDI duplicado, + e espaços.
 * Ex: "+5516982027796" -> "5516982027796"
 */
function normalizePhone(raw: string): string {
  return raw.replace(/\D/g, '');
}

/**
 * Compara dois números de telefone de forma flexível, tolerando a presença
 * ou ausência do 9º dígito (Brasil) e prefixos/DDI.
 */
function matchBrazilianPhone(phone1: string, phone2: string): boolean {
  const p1 = phone1.replace(/\D/g, '');
  const p2 = phone2.replace(/\D/g, '');

  if (p1 === p2) return true;

  // Extrai o DDD + número (remove o prefixo 55 se houver)
  const clean1 = p1.startsWith('55') ? p1.slice(2) : p1;
  const clean2 = p2.startsWith('55') ? p2.slice(2) : p2;

  if (clean1.length >= 10 && clean2.length >= 10) {
    const ddd1 = clean1.slice(0, 2);
    const num1 = clean1.slice(2);
    const ddd2 = clean2.slice(0, 2);
    const num2 = clean2.slice(2);

    if (ddd1 === ddd2) {
      // Normaliza removendo o '9' se o número tiver 9 dígitos e começar com '9'
      const norm1 =
        num1.length === 9 && num1.startsWith('9') ? num1.slice(1) : num1;
      const norm2 =
        num2.length === 9 && num2.startsWith('9') ? num2.slice(1) : num2;
      return norm1 === norm2;
    }
  }
  return false;
}

/**
 * Alerta ao dono (WhatsApp) quando um contato responde a uma campanha pela
 * PRIMEIRA vez naquela campanha: o chip principal (instância oficial da
 * empresa) avisa o telefone do dono, resolvido nesta ordem: cadastro da
 * empresa (Company.ownerAlertPhone), config do chatbot da empresa, config
 * global do chatbot e, por fim, a env OWNER_ALERT_PHONE.
 * Fire-and-forget: quem chama usa .catch — falha aqui NUNCA quebra o webhook.
 */
async function notifyOwnerOfCampaignReply(args: {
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

  // Telefone do dono: (1) cadastro da empresa; (2) config do chatbot da
  // empresa; (3) config global do chatbot; (4) env OWNER_ALERT_PHONE
  // (a env é o último elo, resolvido no helper).
  let companyPhone: string | null = null;
  let configPhone: string | null = null;
  if (companyId) {
    const company = await prisma.company.findUnique({
      where: { id: companyId },
      select: { ownerAlertPhone: true },
    });
    companyPhone = company?.ownerAlertPhone || null;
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
  const ownerPhone = resolveOwnerAlertPhoneChain(
    [companyPhone, configPhone],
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

export async function POST(request: Request) {
  try {
    const payload = await request.json();
    const { event, data } = payload;

    const rawInstance = firstNonEmpty([
      payload.instanceName,
      data?.instanceName,
      payload.instance,
      data?.instance,
      payload.name,
      data?.name,
    ]);
    console.log(
      `[Webhook] Evento recebido: ${event}${rawInstance ? ` (${rawInstance})` : ''}`
    );

    const eventUpper = String(event).toUpperCase().replace('.', '_');

    // ── MESSAGES_UPSERT / MESSAGE: novas mensagens recebidas (Evolution Node e Evolution Go) ────
    if (eventUpper === 'MESSAGES_UPSERT' || eventUpper === 'MESSAGE') {
      // Evolution API pode enviar de 3 formas:
      // 1. data.messages[] → array de mensagens (alguns endpoints v2)
      // 2. data diretamente com data.key → objeto mensagem único
      // 3. data como array → array direto
      const messagesArray: any[] = Array.isArray(data?.messages)
        ? data.messages
        : data?.key // objeto mensagem direto (tem key, message, pushName no mesmo nível)
          ? [data]
          : Array.isArray(data)
            ? data
            : [data];

      let instanceName =
        payload.instance ||
        data?.instance ||
        payload.instanceName ||
        data?.instanceName ||
        payload.name ||
        data?.name;
      if (instanceName) {
        try {
          const dbInst = await prisma.whatsAppInstance.findFirst({
            where: {
              OR: [{ name: instanceName }, { id: instanceName }],
            },
            select: { name: true },
          });
          if (dbInst?.name) {
            instanceName = dbInst.name;
          }
        } catch {}
      }
      if (!instanceName) {
        try {
          const single = await prisma.whatsAppInstance.findFirst({
            where: { status: 'CONNECTED' },
            select: { name: true },
          });
          if (single?.name) instanceName = single.name;
        } catch {}
      }

      console.log(
        `[Webhook Debug] MESSAGES_UPSERT - instance: ${instanceName}, mensagens: ${messagesArray.length}`
      );

      for (const messageData of messagesArray) {
        const info = messageData?.Info || messageData?.info;
        const msg = messageData?.Message || messageData?.message;

        const isFromMe =
          messageData?.key?.fromMe === true ||
          messageData?.fromMe === true ||
          info?.IsFromMe === true ||
          info?.fromMe === true;
        const remoteJid =
          info?.Chat ||
          messageData?.key?.remoteJid ||
          messageData?.remoteJid ||
          messageData?.from ||
          info?.Sender ||
          '';
        const incomingMessageId =
          info?.ID || info?.id || messageData?.key?.id || messageData?.id;

        const isGroupMessage = remoteJid.endsWith('@g.us');
        const isDirectMessage =
          remoteJid.endsWith('@s.whatsapp.net') ||
          (!remoteJid.includes('@') && remoteJid.length >= 8);
        const isLidMessage = remoteJid.endsWith('@lid');
        const isStatusUpdate = remoteJid === 'status@broadcast';

        console.log(
          `[Webhook Details] isFromMe:${isFromMe}, remoteJid:${remoteJid}, isDirect:${isDirectMessage}, isLid:${isLidMessage}, isGroup:${isGroupMessage}, instanceName:${instanceName}`
        );

        // Registra a mensagem no histórico local de conversas (entrada e saída).
        // A tela de Conversas lê deste histórico quando a Evolution não
        // devolve os chats/mensagens da instância.
        const mediaMeta = extractInboundMediaMeta({ msg, messageData, data });
        let persistedMedia: Awaited<ReturnType<typeof persistInboundMedia>> =
          null;
        if (
          instanceName &&
          remoteJid &&
          !isStatusUpdate &&
          (isDirectMessage || isLidMessage || isGroupMessage)
        ) {
          const isReactionRemoval =
            Boolean(msg?.reactionMessage) &&
            !String(msg?.reactionMessage?.text || '').trim();
          const reactionBody = msg?.reactionMessage?.text
            ? formatReactionBody(String(msg.reactionMessage.text))
            : '';
          if (!isReactionRemoval && mediaMeta) {
            try {
              persistedMedia = await persistInboundMedia({
                instanceName,
                messageId: incomingMessageId,
                remoteJid,
                isFromMe,
                msg,
                messageData,
                data,
              });
            } catch (mediaErr: any) {
              console.error(
                '[Webhook] Erro ao persistir mídia recebida:',
                mediaErr?.message
              );
            }
          }
          const mediaFallbackLabel =
            mediaMeta?.mediaType === 'audio'
              ? '[Áudio]'
              : mediaMeta?.mediaType === 'image'
                ? '[Imagem]'
                : mediaMeta?.mediaType === 'video'
                  ? '[Vídeo]'
                  : mediaMeta?.mediaType === 'sticker'
                    ? '[Figurinha]'
                    : mediaMeta?.mediaType === 'document'
                      ? '[Documento]'
                      : '';
          const recordBody =
            (typeof msg === 'string' ? msg : '') ||
            msg?.conversation ||
            msg?.extendedTextMessage?.text ||
            msg?.imageMessage?.caption ||
            msg?.videoMessage?.caption ||
            mediaMeta?.caption ||
            reactionBody ||
            (msg?.audioMessage ? '[Áudio]' : '') ||
            (msg?.imageMessage ? '[Imagem]' : '') ||
            (msg?.videoMessage ? '[Vídeo]' : '') ||
            (msg?.stickerMessage ? '[Figurinha]' : '') ||
            (msg?.documentMessage ? '[Documento]' : '') ||
            mediaFallbackLabel ||
            messageData?.text ||
            messageData?.body ||
            '';
          const recordTimestamp = Number(
            messageData?.messageTimestamp || info?.Timestamp || 0
          );
          let shouldRecordHistory = !isReactionRemoval;
          if (shouldRecordHistory && incomingMessageId) {
            try {
              const historyDedupKey = `wajato:chat_record:${instanceName}:${incomingMessageId}`;
              const claimed = await redisConnection.set(
                historyDedupKey,
                '1',
                'EX',
                60,
                'NX'
              );
              if (!claimed) shouldRecordHistory = false;
            } catch {}
          }
          if (shouldRecordHistory) {
            void recordChatMessage({
              instanceName,
              remoteJid,
              phone: remoteJid.endsWith('@s.whatsapp.net')
                ? normalizePhone(remoteJid.split('@')[0])
                : null,
              pushName:
                info?.PushName ||
                info?.pushName ||
                messageData?.pushName ||
                null,
              fromMe: isFromMe,
              body: recordBody,
              mediaUrl: persistedMedia?.mediaUrl || null,
              mediaType: mediaMeta?.mediaType || null,
              mimeType: mediaMeta?.mimeType || null,
              fileName: mediaMeta?.fileName || null,
              messageId: incomingMessageId || null,
              timestamp: recordTimestamp > 0 ? recordTimestamp : undefined,
            });
          }

          // Aprende o mapeamento LID <-> telefone sempre que o JID
          // alternativo vier na mensagem (recebidas e enviadas) — é esse
          // mapeamento que unifica o chat @lid com o do telefone na lista
          try {
            const altJid =
              messageData?.key?.remoteJidAlt ||
              messageData?.key?.participantAlt ||
              info?.RecipientAlt ||
              info?.ChatAlt ||
              (!isFromMe ? info?.SenderAlt : undefined);
            if (altJid && remoteJid) {
              if (
                remoteJid.endsWith('@lid') &&
                String(altJid).endsWith('@s.whatsapp.net')
              ) {
                lidResolver.addMapping(remoteJid, String(altJid));
              } else if (
                remoteJid.endsWith('@s.whatsapp.net') &&
                String(altJid).endsWith('@lid')
              ) {
                lidResolver.addMapping(String(altJid), remoteJid);
              }
            }
          } catch {}
        }

        if (
          !isFromMe &&
          remoteJid &&
          (isDirectMessage ||
            isLidMessage ||
            isGroupMessage ||
            isStatusUpdate) &&
          instanceName
        ) {
          // Desduplicação de webhook: ignora mensagens repetidas com o mesmo ID nos últimos 60 segundos
          if (incomingMessageId) {
            try {
              const dedupKey = `wajato:msg_dedup:${incomingMessageId}`;
              const isFirst = await redisConnection.set(
                dedupKey,
                '1',
                'EX',
                60,
                'NX'
              );
              if (!isFirst) {
                console.log(
                  `[Webhook] Mensagem duplicada ignorada (ID: ${incomingMessageId})`
                );
                continue;
              }
            } catch (dedupErr) {
              // Se Redis falhar, segue o processamento normal
            }
          }

          // Se for mensagem direta e tiver altJid (LID), prefere o altJid para obter o número real em vez do ID interno
          const altJid =
            info?.SenderAlt ||
            messageData?.key?.remoteJidAlt ||
            messageData?.key?.participantAlt;
          const senderJid =
            isGroupMessage || isStatusUpdate
              ? info?.Sender || messageData?.key?.participant || remoteJid
              : altJid && altJid.includes('@s.whatsapp.net')
                ? altJid
                : info?.Sender || remoteJid;

          let phone = normalizePhone(senderJid.split('@')[0]);
          if (senderJid.endsWith('@lid')) {
            const resolved = lidResolver.getPhone(senderJid);
            if (resolved) {
              phone = resolved;
            }
          }

          // Registrar mapeamento de LID se aplicável
          if (isLidMessage && altJid) {
            lidResolver.addMapping(remoteJid, altJid);
          }

          // Zera o contador de mensagens consecutivas sem resposta da instância
          try {
            await prisma.whatsAppInstance.updateMany({
              where: { name: instanceName },
              data: { unrepliedMsgCount: 0 },
            });
            await clearChipUnrepliedPausedAt(instanceName);
          } catch (err: any) {
            console.error(
              `[Webhook] Erro ao resetar unrepliedMsgCount para ${instanceName}:`,
              err.message
            );
          }

          const isReaction = !!msg?.reactionMessage;
          const isSticker = !!msg?.stickerMessage;
          const isAudio =
            !!msg?.audioMessage || mediaMeta?.mediaType === 'audio';

          const messageText =
            (typeof msg === 'string' ? msg : '') ||
            msg?.conversation ||
            msg?.extendedTextMessage?.text ||
            msg?.imageMessage?.caption ||
            msg?.videoMessage?.caption ||
            mediaMeta?.caption ||
            msg?.reactionMessage?.text ||
            messageData?.text ||
            messageData?.body ||
            '';

          const inboundMediaAttachments: ChatbotMediaAttachment[] = mediaMeta
            ? [
                {
                  mediaType: mediaMeta.mediaType,
                  mimeType: mediaMeta.mimeType,
                  base64: persistedMedia?.base64 || mediaMeta.base64,
                  mediaUrl: persistedMedia?.mediaUrl,
                  fileName: mediaMeta.fileName,
                  caption: mediaMeta.caption,
                  seconds: mediaMeta.seconds,
                },
              ]
            : [];
          const hasInboundMedia = inboundMediaAttachments.length > 0;

          // Nome do contato/grupo recebido pelo webhook
          const pushName =
            info?.PushName ||
            info?.pushName ||
            messageData?.pushName ||
            messageData?.notifyName ||
            data?.pushName ||
            payload?.pushName ||
            null;
          messageData?.pushName ||
            messageData?.notifyName ||
            data?.pushName ||
            payload?.pushName ||
            null;

          console.log(
            `[Webhook Debug] Mensagem de ${phone} (isFromMe:${isFromMe}, grupo:${isGroupMessage}, status:${isStatusUpdate}): "${messageText}" pushName:"${pushName}"`
          );

          // Se for uma atualização de Status do WhatsApp, salva e continua
          if (isStatusUpdate) {
            try {
              let mediaType = 'text';
              let content = messageText || '';
              let mediaUrl = null;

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
            continue;
          }

          // Salva ou atualiza o contato no banco de dados local com isolamento por empresa
          if ((isDirectMessage || isLidMessage) && phone) {
            try {
              const allInstances = await prisma.whatsAppInstance.findMany({
                select: { name: true, phone: true, companyId: true },
              });
              const isLocalSender = allInstances.some(
                (inst) => inst.phone && matchBrazilianPhone(phone, inst.phone)
              );

              // 1. Resolve a empresa vinculada à instância ou a empresa padrão
              let assignedCompanyId: string | null =
                allInstances.find((inst) => inst.name === instanceName)
                  ?.companyId || null;

              if (!assignedCompanyId) {
                const defaultComp = await prisma.company.findFirst({
                  where: { isDefault: true },
                  select: { id: true },
                });
                assignedCompanyId = defaultComp?.id || null;
              }

              const validName =
                pushName && !pushName.includes('@') ? pushName.trim() : null;
              const extractedReferralCode = isLocalSender
                ? null
                : extractReferralCode(messageText);
              const phoneCandidates = getPhoneCandidates(phone);
              const contact =
                (await prisma.contact.findUnique({ where: { phone } })) ||
                (phoneCandidates.length > 1
                  ? await prisma.contact.findFirst({
                      where: { phone: { in: phoneCandidates } },
                    })
                  : null);

              if (!contact) {
                if (!isLocalSender) {
                  const defaultStageId = await getDefaultNewLeadStageId();
                  await prisma.contact.create({
                    data: {
                      phone,
                      name: validName,
                      companyId: assignedCompanyId,
                      preferredInstanceName: instanceName || null,
                      ...(extractedReferralCode
                        ? { referralCode: extractedReferralCode }
                        : {}),
                      stageId: defaultStageId,
                      tags: ['inbound', 'whatsapp'],
                    },
                  });
                  console.log(
                    `[Webhook] Contato ${phone} cadastrado automaticamente (empresa: ${assignedCompanyId}, chip: ${instanceName}, nome: ${validName || 'Sem nome'})`
                  );
                }
              } else {
                const dataToUpdate: {
                  name?: string;
                  companyId?: string;
                  preferredInstanceName?: string;
                  referralCode?: string;
                } = {};
                if (!contact.name && validName) {
                  dataToUpdate.name = validName;
                }
                if (!contact.companyId && assignedCompanyId) {
                  dataToUpdate.companyId = assignedCompanyId;
                }
                if (
                  !isLocalSender &&
                  instanceName &&
                  contact.preferredInstanceName !== instanceName
                ) {
                  dataToUpdate.preferredInstanceName = instanceName;
                }
                if (
                  extractedReferralCode &&
                  contact.referralCode !== extractedReferralCode
                ) {
                  dataToUpdate.referralCode = extractedReferralCode;
                }
                if (Object.keys(dataToUpdate).length > 0) {
                  await prisma.contact.update({
                    where: { id: contact.id },
                    data: dataToUpdate,
                  });
                  console.log(
                    `[Webhook] Contato ${phone} atualizado:`,
                    dataToUpdate
                  );
                }
              }
            } catch (err: any) {
              console.error(
                `[Webhook] Erro ao cadastrar/atualizar contato ${phone}:`,
                err.message
              );
            }
          }

          if (messageText || hasInboundMedia || isGroupMessage) {
            // Verifica se o remetente é uma de nossas instâncias locais (para evitar loop bidirecional)
            const instances = await prisma.whatsAppInstance.findMany({
              select: { phone: true },
            });
            const isLocalInstance = instances.some(
              (inst) => inst.phone && matchBrazilianPhone(phone, inst.phone)
            );

            // Busca todas as campanhas ativas para esta instância no banco
            const runningCampaigns = !isLocalInstance
              ? await prisma.warmupCampaign.findMany({
                  where: {
                    sourceInstance: instanceName,
                    status: 'RUNNING',
                  },
                })
              : [];

            // Encontra a campanha correspondente usando comparação flexível
            const warmupCampaign =
              runningCampaigns.find((camp) => {
                const target = camp.targetPhone;
                const targetPhones = camp.targetPhones || '';
                if (isGroupMessage) {
                  return (
                    target === remoteJid || targetPhones.includes(remoteJid)
                  );
                }
                return (
                  matchBrazilianPhone(phone, target) ||
                  targetPhones
                    .split(',')
                    .some((p) => matchBrazilianPhone(phone, p))
                );
              }) || null;

            if (warmupCampaign && (messageText || hasInboundMedia)) {
              console.log(
                `[Webhook] ✅ Resposta de aquecimento de ${phone} (grupo: ${isGroupMessage}) mapeada para campanha ${warmupCampaign.id} (${warmupCampaign.targetPhone})`
              );

              // Salva no WarmupLog como mensagem recebida
              await prisma.warmupLog.create({
                data: {
                  campaignId: warmupCampaign.id,
                  fromInstance: isGroupMessage
                    ? phone
                    : warmupCampaign.targetPhone,
                  toPhone: instanceName,
                  message: messageText || (isAudio ? '[Áudio]' : '[Mídia]'),
                  messageType: isReaction
                    ? 'REACTION'
                    : isSticker
                      ? 'STICKER'
                      : isAudio
                        ? 'AUDIO'
                        : 'TEXT',
                  status: 'READ',
                  delayUsed: 0,
                  messageId: incomingMessageId || null,
                  senderName: pushName,
                },
              });

              // Cancela jobs agendados para esta campanha e agenda resposta rápida
              await cancelCampaignWarmupJobs(warmupCampaign.id);
              await queueWarmupMessage(
                {
                  campaignId: warmupCampaign.id,
                  sourceInstance: warmupCampaign.sourceInstance,
                  targetPhone: isGroupMessage ? remoteJid : phone,
                  isFirstMessageOfDay: false,
                },
                60000, // média 60s
                20000 // desvio 20s
              );
            } else if (
              !warmupCampaign &&
              !isLocalInstance &&
              (messageText || hasInboundMedia) &&
              (isDirectMessage || isLidMessage)
            ) {
              // ── Atribuição de resposta à campanha (estatística por variação) ──
              // Marca a última mensagem de campanha enviada a este contato (últimos 7 dias)
              // como respondida, para medir qual variação gera mais respostas.
              try {
                const lastSentLog = await prisma.messageLog.findFirst({
                  where: {
                    contact: { phone },
                    repliedAt: null,
                    sentAt: {
                      not: null,
                      gte: new Date(Date.now() - 7 * 24 * 3600 * 1000),
                    },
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

                  // Alerta ao dono na primeira resposta à campanha (fire-and-forget:
                  // não awaita e qualquer falha é só logada — nunca afeta o webhook)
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
                    replyText:
                      messageText || (isAudio ? '[Áudio]' : '[Imagem/Mídia]'),
                    receivingInstanceName: instanceName,
                  }).catch((err: any) => {
                    console.error(
                      '[OwnerAlert] Erro ao alertar o dono:',
                      err.message
                    );
                  });
                }
              } catch {}

              // ── Detecção de opt-out por palavras-chave ────────────────────────────
              const isOptOutRequest = detectOptOutRequest(messageText);

              if (isOptOutRequest) {
                try {
                  // Resolve empresa para mensagem personalizada
                  let companyName = '';
                  try {
                    const contactForCompany = await prisma.contact.findUnique({
                      where: { phone },
                      include: { company: true },
                    });
                    if (contactForCompany?.company?.name) {
                      companyName = contactForCompany.company.name;
                    } else {
                      // Busca pela última campanha
                      const lastLog = await prisma.messageLog.findFirst({
                        where: {
                          contact: { phone },
                          campaign: { companyId: { not: null } },
                        },
                        include: { campaign: { include: { company: true } } },
                        orderBy: { updatedAt: 'desc' },
                      });
                      if (lastLog?.campaign?.company?.name) {
                        companyName = lastLog.campaign.company.name;
                      }
                    }
                  } catch {}

                  // Atualiza contato: opt-out + tag "opt-out"
                  const existingContact = await (prisma.contact as any).upsert({
                    where: { phone },
                    update: { optOut: true, optOutAt: new Date() },
                    create: {
                      phone,
                      name: pushName || null,
                      optOut: true,
                      optOutAt: new Date(),
                    },
                  });

                  // Adiciona a tag 'opt-out' ao array de tags do contato
                  try {
                    const currentTags: string[] = existingContact.tags || [];
                    if (!currentTags.includes('opt-out')) {
                      await (prisma.contact as any).update({
                        where: { phone },
                        data: { tags: [...currentTags, 'opt-out'] },
                      });
                    }
                  } catch (tagErr: any) {
                    console.error(
                      `[Webhook] Erro ao adicionar tag opt-out para ${phone}:`,
                      tagErr.message
                    );
                  }

                  // Envia mensagem de confirmação personalizada
                  const confirmMsg = companyName
                    ? `✅ Tudo bem! Você foi removido da lista da *${companyName}* e não receberá mais mensagens. Se mudar de ideia, é só responder "quero receber" aqui mesmo! 😊`
                    : `✅ Você foi removido da nossa lista de contatos e não receberá mais mensagens. Se mudar de ideia, é só responder "quero receber" aqui mesmo! 😊`;

                  await import('@/lib/evolution').then(
                    async ({ evolutionApi }) => {
                      await evolutionApi.sendTextMessage(
                        instanceName,
                        phone,
                        confirmMsg
                      );
                    }
                  );

                  console.log(
                    `[Webhook] Opt-out automático registrado para ${phone} (palavra-chave: "${messageText}")`
                  );
                  await advanceContactCrmStage({ phone, targetRole: 'LOST' });
                } catch (optErr: any) {
                  console.error(
                    `[Webhook] Erro ao registrar opt-out para ${phone}:`,
                    optErr.message
                  );
                }
              } else {
                await cancelTemplateDownloadCheck(phone);
                await advanceContactCrmStage({ phone, targetRole: 'REPLIED' });
                // ── Detecção de Resposta a Mensagem Prévia (Hook Anti-Bloqueio) ──────
                let hookHandled = false;

                // 1. Checa se o contato já está na janela de resguardo pós-gancho (ex: mandou 2 msgs seguidas como "Oi" e "Quem é")
                const isCooldownActive = await isPhoneInCampaignCooldown(phone);
                if (isCooldownActive) {
                  hookHandled = true;
                  console.log(
                    `[Webhook] 🔇 Contato ${phone} enviou mensagem durante a janela pós-gancho ("${messageText}"). Chatbot suprimido para evitar mensagens duplicadas.`
                  );
                } else {
                  try {
                    const phoneVariants = expandBrazilianPhoneVariants(phone);
                    const pendingHookLog = await prisma.messageLog.findFirst({
                      where: {
                        contact: {
                          phone: {
                            in:
                              phoneVariants.length > 0
                                ? phoneVariants
                                : [phone],
                          },
                        },
                        hookStatus: 'SENT',
                        status: 'PENDING',
                      },
                      include: {
                        contact: true,
                        campaign: {
                          include: {
                            template: true,
                            group: true,
                          },
                        },
                      },
                      orderBy: { hookSentAt: 'desc' },
                    });

                    // Cliente leu o gancho e respondeu que JÁ TEM o
                    // aplicativo (30/12): NÃO disparar o template de
                    // apresentação — marca o log e deixa o agente ler a
                    // mensagem e responder conforme (hookHandled segue
                    // false e cai no chatbot abaixo).
                    if (
                      pendingHookLog &&
                      pendingHookLog.campaign.status === 'SENDING' &&
                      detectAlreadyHasApp(messageText)
                    ) {
                      console.log(
                        `[Webhook] 📱 Contato ${phone} já tem o aplicativo ("${messageText}") — template principal NÃO enviado, agente responde conforme.`
                      );
                      await prisma.messageLog.update({
                        where: { id: pendingHookLog.id },
                        data: {
                          hookStatus: 'REPLIED',
                          hookRepliedAt: new Date(),
                          status: 'FAILED',
                          error:
                            'Template não enviado: cliente já tem o aplicativo',
                        },
                      });
                    } else if (
                      pendingHookLog &&
                      pendingHookLog.campaign.status === 'SENDING'
                    ) {
                      // Lock atômico distribuído no Redis para prevenir disparo duplicado caso 2 requisições cheguem em paralelo
                      const lockKey = `wajato:lock:hook:${phone}`;
                      let lockAcquired = false;
                      try {
                        const lockRes = await redisConnection.set(
                          lockKey,
                          '1',
                          'EX',
                          15,
                          'NX'
                        );
                        lockAcquired = lockRes === 'OK';
                      } catch {
                        lockAcquired = true;
                      }

                      if (!lockAcquired) {
                        console.log(
                          `[Webhook] ⏳ Resposta ao gancho de ${phone} já está sendo processada por outra requisição simultânea.`
                        );
                        hookHandled = true;
                      } else {
                        console.log(
                          `[Webhook] 🎯 Contato ${phone} respondeu à mensagem prévia! Disparando template principal...`
                        );
                        hookHandled = true;

                        // Cooldown curto (4s) apenas para absorver rajada imediata pré-entrega;
                        // após o template chegar, o cliente volta a ser atendido normalmente pela IA.
                        await setChatbotCooldown(phone, 4);

                        // Marca hookStatus como REPLIED
                        await prisma.messageLog.update({
                          where: { id: pendingHookLog.id },
                          data: {
                            hookStatus: 'REPLIED',
                            hookRepliedAt: new Date(),
                          },
                        });

                        // Monta o texto do template principal
                        const template = pendingHookLog.campaign.template;
                        const contactName =
                          pendingHookLog.contact.name || pushName || 'Cliente';
                        const groupLink =
                          pendingHookLog.campaign.group?.description || '';

                        const allVariants = [
                          template.body,
                          ...(pendingHookLog.campaign.messageVariants || []),
                        ];
                        const chosenVariantIndex = Math.floor(
                          Math.random() * allVariants.length
                        );
                        const chosenVariant = allVariants[chosenVariantIndex];
                        const mainMessageText = formatMessageText(
                          chosenVariant,
                          { name: contactName, link: groupLink }
                        );

                        const { evolutionApi, extractSentMessageId } =
                          await import('@/lib/evolution');
                        let mainSendRes: any = null;
                        if (template.imageUrl) {
                          mainSendRes = await evolutionApi.sendMediaMessage(
                            instanceName,
                            phone,
                            template.imageUrl,
                            'image',
                            mainMessageText
                          );
                        } else {
                          mainSendRes = await evolutionApi.sendTextMessage(
                            instanceName,
                            phone,
                            mainMessageText
                          );
                        }
                        const mainMessageId = extractSentMessageId(mainSendRes);

                        await prisma.messageLog.update({
                          where: { id: pendingHookLog.id },
                          data: {
                            status: 'SENT',
                            sentAt: new Date(),
                            deliveredAt: null,
                            readAt: null,
                            variantIndex: chosenVariantIndex,
                            variantText: chosenVariant,
                            error: null,
                            ...(mainMessageId
                              ? { messageId: mainMessageId }
                              : {}),
                          },
                        });

                        await reportChipSuccess(instanceName, 'CAMPAIGN');

                        await queueTemplateDownloadCheck({
                          phone,
                          instanceName,
                          templateSentAtMs: Date.now(),
                          companyId: pendingHookLog.campaign.companyId ?? null,
                          contactName,
                          templateName: template.name ?? null,
                        });

                        console.log(
                          `[Webhook] ✅ Template principal entregue com sucesso para ${phone} pós-resposta.`
                        );

                        try {
                          await redisConnection.del(lockKey);
                        } catch {}
                      }
                    }
                  } catch (hookDeliverErr: any) {
                    console.error(
                      `[Webhook] Erro ao entregar template principal pós-resposta para ${phone}:`,
                      hookDeliverErr?.message
                    );
                  }
                }

                // Chatbot normal apenas se não foi entrega de hook
                if (!hookHandled) {
                  // Resolve companyId do contato para contexto de IA mais preciso
                  let contactCompanyId: string | null = null;
                  try {
                    const contactRow = await prisma.contact.findUnique({
                      where: { phone },
                      select: { companyId: true },
                    });
                    contactCompanyId = contactRow?.companyId || null;
                  } catch {}

                  // Debounce: agrupa as mensagens picadas (e mídias) do cliente
                  // e o agente responde uma vez só, com a conversa completa.
                  handleChatbotIncomingDebounced(
                    phone,
                    messageText,
                    instanceName,
                    {
                      companyId: contactCompanyId,
                      mediaAttachments: hasInboundMedia
                        ? inboundMediaAttachments
                        : undefined,
                    }
                  );
                }
              }
            }
          }
        } else if (
          isFromMe &&
          remoteJid &&
          (isDirectMessage || isLidMessage) &&
          instanceName
        ) {
          // Mensagem enviada a partir da nossa própria instância (WhatsApp no celular/Web)
          const altJid =
            messageData?.key?.remoteJidAlt ||
            messageData?.key?.participantAlt ||
            info?.RecipientAlt ||
            info?.ChatAlt ||
            null;
          const outgoingMsg = messageData?.Message || messageData?.message;
          const outgoingText =
            (typeof outgoingMsg === 'string' ? outgoingMsg : '') ||
            outgoingMsg?.conversation ||
            outgoingMsg?.extendedTextMessage?.text ||
            outgoingMsg?.imageMessage?.caption ||
            outgoingMsg?.videoMessage?.caption ||
            messageData?.text ||
            messageData?.body ||
            null;
          await handleOutgoingManualPauseFromWebhook({
            remoteJid,
            altJid,
            incomingMessageId,
            messageText: outgoingText,
          });
        }
      }
    }

    // ── RECEIPT (Evolution Go): confirmação de entrega/leitura ─────────────
    // A Go (whatsmeow) NÃO emite MESSAGES_UPDATE: ela emite o evento "Receipt"
    // com payload.state = "Delivered" | "Read" | "ReadSelf" e
    // data.MessageIDs[] trazendo os IDs das mensagens confirmadas. E esse
    // evento só é despachado se a instância assinar READ_RECEIPT na conexão
    // (ver setWebhook em lib/evolution.ts). O casamento é pelo messageId
    // salvo no envio — sem ele, entregue/lido nunca anda (fica 0).
    if (eventUpper === 'RECEIPT') {
      await handleGoReceiptEvent(payload, data);
    }

    // ── MESSAGES_UPDATE / SEND_MESSAGE: atualização de status de entrega/leitura ─────
    if (eventUpper === 'MESSAGES_UPDATE' || eventUpper === 'SEND_MESSAGE') {
      if (eventUpper === 'SEND_MESSAGE' && data) {
        const sendInfo = data?.Info || data?.info;
        const sendFromMe =
          data?.key?.fromMe === true ||
          data?.fromMe === true ||
          sendInfo?.IsFromMe === true ||
          sendInfo?.fromMe === true;
        const sendRemoteJid =
          sendInfo?.Chat ||
          data?.key?.remoteJid ||
          data?.remoteJid ||
          data?.from ||
          '';
        if (
          sendFromMe &&
          sendRemoteJid &&
          !sendRemoteJid.endsWith('@g.us') &&
          sendRemoteJid !== 'status@broadcast'
        ) {
          const sendMsgId =
            sendInfo?.ID || sendInfo?.id || data?.key?.id || data?.id;
          const sendAltJid =
            data?.key?.remoteJidAlt ||
            data?.key?.participantAlt ||
            sendInfo?.RecipientAlt ||
            sendInfo?.ChatAlt ||
            null;
          const sendMsg = data?.Message || data?.message;
          const sendText =
            (typeof sendMsg === 'string' ? sendMsg : '') ||
            sendMsg?.conversation ||
            sendMsg?.extendedTextMessage?.text ||
            sendMsg?.imageMessage?.caption ||
            sendMsg?.videoMessage?.caption ||
            data?.text ||
            data?.body ||
            null;
          await handleOutgoingManualPauseFromWebhook({
            remoteJid: sendRemoteJid,
            altJid: sendAltJid,
            incomingMessageId: sendMsgId,
            messageText: sendText,
          });
        }
      }
      await handleMessagesUpdateEvent(payload, data);
    }

    // ── CONNECTION_UPDATE / CONNECTED / DISCONNECTED: estado da conexão da instância ───
    if (
      eventUpper === 'CONNECTION_UPDATE' ||
      eventUpper === 'CONNECTED' ||
      eventUpper === 'DISCONNECTED'
    ) {
      await handleConnectionUpdateEvent(eventUpper, payload, data);
    }

    // ── QRTIMEOUT / LOGGEDOUT: QR code expirou ou logout forçado (evita loop infinito) ───
    if (eventUpper === 'QRTIMEOUT' || eventUpper === 'LOGGEDOUT') {
      await handleQrTimeoutOrLogoutEvent(eventUpper, payload, data);
    }

    return NextResponse.json({ status: 'ok' });
  } catch (error: any) {
    console.error('Erro ao processar webhook:', error);
    return NextResponse.json({ status: 'ignored', error: error.message });
  }
}
