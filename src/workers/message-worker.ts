import { Worker, Job } from 'bullmq';
import { redisConfiguration } from '../lib/redis';
import { prisma } from '../lib/prisma';
import { evolutionApi, extractSentMessageId } from '../lib/evolution';
import { MessageJobData, queueMessage } from '../lib/queue';
import { getNextWhatsAppInstance, reportChipSuccess, reportChipFailure } from '../lib/chip-router';
import { logger } from '../lib/logger';
import { formatMessageText } from '../lib/spintax';
import './warmup-worker'; // Importa para iniciar o worker de aquecimento junto
import './warmup-pool-worker'; // Importa o worker de pool mútuo
import './scheduler-worker'; // Importa o worker de agendamento de campanhas

logger.info('Iniciando o Worker de Mensagens do WaJato...');

/**
 * Gera número aleatório entre min e max (inclusivo)
 */
function randomBetween(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Detecta se o erro é uma oscilação temporária de socket / conexão do Baileys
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

const worker = new Worker(
  'message-queue',
  async (job: Job<MessageJobData>) => {
    const { messageLogId, campaignId, contactId, phone } = job.data;

    // ── Disparo de Follow-up (2º Template após 24h sem resposta) ───────────────
    if (job.data.isFollowUp) {
      logger.info('Processando disparo de follow-up (2º template)', { messageLogId, phone });

      const followLog = await prisma.messageLog.findUnique({
        where: { id: messageLogId },
        include: {
          contact: true,
          campaign: {
            include: {
              followUpTemplate: true,
            },
          },
        },
      });

      if (!followLog || !followLog.campaign?.followUpTemplate) {
        logger.info('[FollowUp] Log ou template de follow-up não encontrado.');
        return;
      }

      if (followLog.followUpStatus !== 'SCHEDULED') {
        logger.info(`[FollowUp] Status "${followLog.followUpStatus}" não é SCHEDULED. Abortando.`, { messageLogId });
        return;
      }

      if (followLog.contact.optOut) {
        await prisma.messageLog.update({
          where: { id: messageLogId },
          data: { followUpStatus: 'CANCELLED' },
        });
        logger.info('[FollowUp] Contato em opt-out, cancelando follow-up.');
        return;
      }

      // Dupla checagem: o contato mandou mensagem desde o disparo principal?
      if (followLog.sentAt) {
        const replyCheck = await prisma.chatMessage.findFirst({
          where: {
            phone,
            fromMe: false,
            timestamp: { gte: Math.floor(followLog.sentAt.getTime() / 1000) },
          },
        });
        if (replyCheck) {
          await prisma.messageLog.update({
            where: { id: messageLogId },
            data: { followUpStatus: 'CANCELLED' },
          });
          logger.info('[FollowUp] Contato respondeu antes das 24h, cancelando follow-up.', { phone });
          return;
        }
      }

      const followTemplate = followLog.campaign.followUpTemplate;
      const contactName = followLog.contact.name || 'Cliente';
      const mainText = formatMessageText(followTemplate.body, { name: contactName });

      const campaignAllowedInstances =
        followLog.campaign.instanceMode === 'SPECIFIC' && followLog.campaign.instanceNames?.length > 0
          ? followLog.campaign.instanceNames
          : null;
      const isOnlyMature = followLog.campaign.instanceMode !== 'SPECIFIC';

      let instanceName = await getNextWhatsAppInstance([], campaignAllowedInstances, isOnlyMature);
      let sentSuccess = false;

      try {
        if (followTemplate.imageUrl) {
          await evolutionApi.sendMediaMessage(instanceName, phone, followTemplate.imageUrl, 'image', mainText);
        } else {
          await evolutionApi.sendTextMessage(instanceName, phone, mainText);
        }
        sentSuccess = true;
        await reportChipSuccess(instanceName);
      } catch (err: any) {
        logger.warn('[FollowUp] Falha ao enviar follow-up com chip primário, tentando fallback...', { error: err?.message });
        const fallback = await getNextWhatsAppInstance([instanceName], campaignAllowedInstances, isOnlyMature);
        if (fallback && fallback !== instanceName) {
          try {
            if (followTemplate.imageUrl) {
              await evolutionApi.sendMediaMessage(fallback, phone, followTemplate.imageUrl, 'image', mainText);
            } else {
              await evolutionApi.sendTextMessage(fallback, phone, mainText);
            }
            sentSuccess = true;
            instanceName = fallback;
            await reportChipSuccess(fallback);
          } catch (fbErr: any) {
            logger.error('[FollowUp] Falha total ao enviar follow-up:', fbErr?.message);
          }
        }
      }

      if (sentSuccess) {
        await prisma.messageLog.update({
          where: { id: messageLogId },
          data: {
            followUpStatus: 'SENT',
            followUpSentAt: new Date(),
          },
        });

        try {
          const followTag = `template:${followTemplate.name.trim()}`;
          const chipTag = instanceName ? `chip:${instanceName.trim()}` : null;
          const curTags = followLog.contact.tags || [];
          const merged = Array.from(new Set([...curTags, followTag, 'follow-up', ...(chipTag ? [chipTag] : [])]));
          if (merged.length !== curTags.length) {
            await prisma.contact.update({
              where: { id: followLog.contactId },
              data: { tags: merged },
            });
          }
        } catch {}
        logger.info('[FollowUp] ✅ 2º Template enviado com sucesso após 24h sem resposta!', { phone, template: followTemplate.name });
      }
      return;
    }

    logger.info('Processando mensagem no worker', { messageLogId, campaignId, contactId, phone });

    // 1. Busca os detalhes da campanha e do contato
    const log = await prisma.messageLog.findUnique({
      where: { id: messageLogId },
      include: {
        contact: true,
        campaign: {
          include: {
            template: true,
            group: true,
          },
        },
      },
    });

    if (!log) {
      logger.error('Log de mensagem não encontrado no banco', { messageLogId });
      return;
    }

    // 1b. VERIFICAÇÃO ANTI-DUPLICATA: Checa se contato já recebeu este template
    const templateTag = log.campaign.template?.name ? `template:${log.campaign.template.name.trim()}` : null;
    if (templateTag && log.contact.tags && log.contact.tags.includes(templateTag)) {
      logger.warn('[Anti-duplicata] Contato já recebeu este template. Pulando envio.', {
        phone: log.contact.phone,
        template: log.campaign.template?.name,
        existingTags: log.contact.tags
      });

      // Marca mensagem como cancelada
      await prisma.messageLog.update({
        where: { id: messageLogId },
        data: {
          status: 'FAILED',
          error: `Duplicata prevenida: contato já recebeu template "${log.campaign.template?.name}"`
        }
      });

      // Agenda próxima mensagem da campanha
      const delay = randomBetween(log.campaign.delayMin * 1000, log.campaign.delayMax * 1000);
      await scheduleNextInCampaign(delay);
      return;
    }

    // Função auxiliar para agendar o próximo disparo da campanha dinamicamente
    const scheduleNextInCampaign = async (delayMs: number) => {
      try {
        const currentCampaign = await prisma.campaign.findUnique({
          where: { id: campaignId },
          select: { status: true },
        });

        // Se a campanha não estiver em SENDING, interrompe o encadeamento
        if (!currentCampaign || currentCampaign.status !== 'SENDING') {
          logger.info(`[Worker] Campanha ${campaignId} com status "${currentCampaign?.status}". Encadeamento pausado.`);
          return;
        }

        const nextLog = await prisma.messageLog.findFirst({
          where: { campaignId, status: 'PENDING' },
          orderBy: { updatedAt: 'asc' },
          include: { contact: true },
        });

        if (nextLog) {
          logger.info(`[Worker] ⏭️ Próximo contato da campanha agendado em ${Math.round(delayMs / 1000)}s: ${nextLog.contact.name || nextLog.contact.phone}`);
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
          await prisma.campaign.update({
            where: { id: campaignId },
            data: { status: 'COMPLETED' },
          });
          logger.info(`[Worker] 🏁 Campanha ${campaignId} concluída com sucesso! Todos os contatos processados.`);
        }
      } catch (err: any) {
        logger.error('[Worker] Erro ao agendar próximo contato da campanha:', err?.message);
      }
    };

    // 2a. Bloqueia envio se contato está em opt-out
    if (log.contact.optOut) {
      logger.info('Contato em opt-out — envio bloqueado', { contactId, phone, messageLogId });
      await prisma.messageLog.update({
        where: { id: messageLogId },
        data: { status: 'FAILED', error: 'Contato em opt-out (não deseja receber mensagens)' },
      });
      await checkAndUpdateCampaignStatus(campaignId);
      await scheduleNextInCampaign(1000);
      return;
    }

    // 2b. Bloqueia reenvio se este contato já recebeu mensagem desta campanha com sucesso
    const alreadySent = await prisma.messageLog.findFirst({
      where: {
        campaignId,
        contactId,
        id: { not: messageLogId },
        status: { in: ['SENT', 'DELIVERED', 'READ'] },
      },
    });
    if (alreadySent) {
      logger.info('Contato já recebeu mensagem nesta campanha — ignorando duplicata', { contactId, phone, campaignId, messageLogId });
      await prisma.messageLog.update({
        where: { id: messageLogId },
        data: { status: 'FAILED', error: 'Mensagem já enviada anteriormente nesta campanha' },
      });
      await checkAndUpdateCampaignStatus(campaignId);
      await scheduleNextInCampaign(1000);
      return;
    }

    // 2c. Se a campanha não estiver em andamento (ex: pausada ou cancelada), cancela o envio
    if (log.campaign.status !== 'SENDING') {
      logger.info('Campanha não está ativa, ignorando envio', { campaignId, status: log.campaign.status, messageLogId });
      await prisma.messageLog.update({
        where: { id: messageLogId },
        data: { status: 'PENDING', error: 'Campanha não está ativa' },
      });
      return;
    }

    // 2d. Janela de Horários e Dias Permitidos (Pausa Automática Noturna / Fim de Semana)
    const startHour = log.campaign.startHour ?? 8;
    const endHour = log.campaign.endHour ?? 20;
    const allowedDays = log.campaign.allowedDays?.length ? log.campaign.allowedDays : [1, 2, 3, 4, 5, 6];

    // Obtém data e hora atuais no fuso de Brasília (America/Sao_Paulo)
    const nowBRT = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }));
    const currentHour = nowBRT.getHours();
    const currentDay = nowBRT.getDay(); // 0 = Dom, 1 = Seg, ..., 6 = Sáb

    const isDayAllowed = allowedDays.includes(currentDay);
    const isHourAllowed = currentHour >= startHour && currentHour < endHour;

    if (!isDayAllowed || !isHourAllowed) {
      // Calcula a data exata da próxima janela válida para retomar
      let nextAllowedDate = new Date(nowBRT);

      if (currentHour >= endHour) {
        // Passou do horário de término de hoje: agenda para o início de amanhã
        nextAllowedDate.setDate(nextAllowedDate.getDate() + 1);
        nextAllowedDate.setHours(startHour, 0, 0, 0);
      } else if (currentHour < startHour) {
        // Antes do horário de início de hoje: agenda para o início de hoje
        nextAllowedDate.setHours(startHour, 0, 0, 0);
      }

      // Se o dia da semana não for permitido, avança dia a dia até encontrar um dia permitido
      while (!allowedDays.includes(nextAllowedDate.getDay())) {
        nextAllowedDate.setDate(nextAllowedDate.getDate() + 1);
        nextAllowedDate.setHours(startHour, 0, 0, 0);
      }

      const delayMs = Math.max(60_000, nextAllowedDate.getTime() - nowBRT.getTime());

      logger.info(
        `🌙 [Janela de Horários] Fora do horário permitido (${startHour}h-${endHour}h). Pausando e reagendando mensagem para ${nextAllowedDate.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}`,
        {
          campaignId,
          messageLogId,
          phone,
          delayMinutes: Math.round(delayMs / 60000),
        }
      );

      // Re-agenda o envio no BullMQ sem marcar falha
      await queueMessage({ messageLogId, campaignId, contactId, phone }, delayMs);
      return;
    }

    // Determina as instâncias permitidas para esta campanha
    const campaignAllowedInstances =
      log.campaign.instanceMode === 'SPECIFIC' && log.campaign.instanceNames?.length > 0
        ? log.campaign.instanceNames
        : null;
    const isOnlyMature = log.campaign.instanceMode !== 'SPECIFIC';

    // 2e. Pre-flight Check Just-in-Time: Valida se o número possui conta ativa no WhatsApp antes de qualquer disparo
    try {
      const probeInstance = await getNextWhatsAppInstance([], campaignAllowedInstances, isOnlyMature);
      if (probeInstance) {
        const waCheck = await evolutionApi.checkWhatsAppNumber(probeInstance, phone);
        if (!waCheck.exists) {
          logger.warn('🚫 [Pre-flight Check] Número sem WhatsApp ativo detectado antes do envio — disparo cancelado e contato marcado!', { phone, contactId, messageLogId });

          // Marca o contato no banco com tag 'sem-whatsapp' e opt-out automático para nunca mais tentar
          const currentTags = log.contact.tags || [];
          const updatedTags = currentTags.includes('sem-whatsapp') ? currentTags : [...currentTags, 'sem-whatsapp'];

          await prisma.contact.update({
            where: { id: contactId },
            data: {
              tags: updatedTags,
              optOut: true,
              optOutAt: new Date(),
            },
          });

          // Registra falha clara no log da campanha
          await prisma.messageLog.update({
            where: { id: messageLogId },
            data: {
              status: 'FAILED',
              error: 'Número de telefone não possui conta ativa no WhatsApp',
            },
          });

          await checkAndUpdateCampaignStatus(campaignId);
          // Número sem WhatsApp não realizou envio no chip! Avança para o próximo contato em apenas 2 segundos!
          await scheduleNextInCampaign(2000);
          return;
        }
      }
    } catch (checkErr: any) {
      logger.warn('[Pre-flight Check] Erro ao verificar WhatsApp (prosseguindo com envio normal):', checkErr?.message);
    }

    // 3. Monta a mensagem interpolando variáveis
    const contactName = log.contact.name || 'Cliente';
    // Se houver {{link}} no template, substitui pela descrição do grupo (onde salvamos o link do grupo)
    const groupLink = log.campaign.group?.description || '';

    // ── 3a. Proteção Anti-Bloqueio (Envio em 2 Etapas / Mensagem Prévia) ──────
    const template = log.campaign.template;
    const hasHookEnabled = template.enableHook && (template.hookMessage || (template.hookVariants && template.hookVariants.length > 0));

    if (hasHookEnabled && log.hookStatus !== 'SENT' && log.hookStatus !== 'REPLIED') {
      const allHooks = [template.hookMessage, ...(template.hookVariants || [])].filter((h): h is string => Boolean(h && h.trim().length > 0));
      const chosenHook = allHooks.length > 0 ? allHooks[Math.floor(Math.random() * allHooks.length)] : 'Olá {{nome}}, tudo bem?';
      const hookText = formatMessageText(chosenHook, { name: contactName, link: groupLink });

      let hookInstanceName = await getNextWhatsAppInstance([], campaignAllowedInstances, isOnlyMature);
      let hookSentSuccess = false;
      let hookMessageId: string | null = null;

      try {
        const hookResp = await evolutionApi.sendTextMessage(hookInstanceName, phone, hookText);
        hookMessageId = extractSentMessageId(hookResp);
        hookSentSuccess = true;
        await reportChipSuccess(hookInstanceName);
        logger.info('🛡️ Mensagem prévia anti-bloqueio enviada!', { messageLogId, phone, instance: hookInstanceName, hookMessageId });
      } catch (hookErr: any) {
        logger.warn('Falha no envio da mensagem prévia anti-bloqueio com chip primário, tentando fallback...', { error: hookErr?.message });
        await reportChipFailure(hookInstanceName, hookErr?.message);

        const fallback = await getNextWhatsAppInstance([hookInstanceName], campaignAllowedInstances, isOnlyMature);
        if (fallback && fallback !== hookInstanceName) {
          try {
            const hookFbResp = await evolutionApi.sendTextMessage(fallback, phone, hookText);
            hookMessageId = extractSentMessageId(hookFbResp);
            hookSentSuccess = true;
            await reportChipSuccess(fallback);
          } catch (fbErr: any) {
            await reportChipFailure(fallback, fbErr?.message);
          }
        }
      }

      if (hookSentSuccess) {
        await prisma.messageLog.update({
          where: { id: messageLogId },
          data: {
            hookStatus: 'SENT',
            hookMessageId,
            hookSentAt: new Date(),
          },
        });

        // Se o modo for ON_REPLY, pausa o envio para este contato até ele responder via webhook
        if (template.hookMode === 'ON_REPLY') {
          logger.info('Aguardando resposta do contato para disparar o template principal', { phone, messageLogId });
          await checkAndUpdateCampaignStatus(campaignId);

          // Mensagem de gancho enviada com sucesso no chip! Aplica o delay anti-ban antes de chamar o próximo contato
          const delayMinMs = (log.campaign.delayMin || 5) * 1000;
          const delayMaxMs = (log.campaign.delayMax || 15) * 1000;
          let nextDelayMs = Math.floor(Math.random() * (delayMaxMs - delayMinMs + 1)) + delayMinMs;

          if (log.campaign.batchSize > 0) {
            const sentCount = await prisma.messageLog.count({
              where: { campaignId, status: { in: ['SENT', 'DELIVERED', 'READ'] } },
            });
            if (sentCount % log.campaign.batchSize === 0) {
              nextDelayMs = (log.campaign.batchCooldown || 600) * 1000;
              logger.info(`[Worker] Pausa de lote atingida (${sentCount} mensagens enviadas). Aguardando ${nextDelayMs / 1000}s.`);
            }
          }

          await scheduleNextInCampaign(nextDelayMs);
          return;
        }

        // Se o modo for DELAY, aguarda os segundos configurados antes de enviar o template principal
        if (template.hookMode === 'DELAY') {
          const delayMs = (template.hookDelay || 15) * 1000;
          logger.info(`Aguardando ${template.hookDelay || 15}s para envio do template principal (2 balões)...`, { phone });
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
      }
    }

    // Variantes de mensagem: inclui o corpo do template + variantes do template (novo) + variantes da campanha (retrocompatibilidade)
    const allVariants = [
      template.body,
      ...(template.bodyVariants || []),        // ← variantes definidas no template
      ...(log.campaign.messageVariants || []), // ← retrocompatibilidade com campanhas antigas
    ];
    // Seleciona aleatoriamente uma variante para parecer humano e evitar detecção de spam
    const chosenVariantIndex = Math.floor(Math.random() * allVariants.length);
    const chosenVariant = allVariants[chosenVariantIndex];

    let messageText = formatMessageText(chosenVariant, { name: contactName, link: groupLink });

    // 4. Seleciona dinamicamente o chip ativo / saudável respeitando a maturação
    let activeInstanceName = await getNextWhatsAppInstance([], campaignAllowedInstances, isOnlyMature);

    // 4a. Gate de limite diário: rejeita chip que já atingiu o teto de hoje
    const chipData = await prisma.whatsAppInstance.findUnique({
      where: { name: activeInstanceName },
      select: { dailyMsgCount: true, dailyLimitToday: true, maxDailyLimit: true },
    });
    if (chipData) {
      const cap = chipData.dailyLimitToday || chipData.maxDailyLimit || 200;
      if (chipData.dailyMsgCount >= cap) {
        logger.warn(`[Worker] Chip ${activeInstanceName} atingiu limite diário (${chipData.dailyMsgCount}/${cap}). Reagendando mensagem em 60s.`, { messageLogId, phone });
        await queueMessage({ messageLogId, campaignId, contactId, phone }, 60_000);
        return;
      }
    }

    // 4b. Salva contato na agenda do chip antes de disparar (reduz risco de ban)
    // await evolutionApi.saveContactOnChip(activeInstanceName, phone, log.contact.name || phone);
    // TODO: Método saveContactOnChip não existe na API Evolution atual

    // 5. Executa o envio pela Evolution API com suporte a fallback de chip alternativo
    let sentSuccess = false;
    let lastErrorMsg = '';
    let sentMessageId: string | null = null;

    try {
      if (log.campaign.template.imageUrl) {
        // Envia mensagem de mídia (Imagem) com legenda
        try {
          const mediaResp = await evolutionApi.sendMediaMessage(
            activeInstanceName,
            phone,
            log.campaign.template.imageUrl,
            'image',
            messageText
          );
          sentMessageId = extractSentMessageId(mediaResp);
        } catch (mediaErr: any) {
          const isTransient = isTransientSocketError(mediaErr?.message);
          logger.warn(`[Worker] Falha ao enviar mídia (${mediaErr?.message}).`, {
            phone,
            instance: activeInstanceName,
            imageUrl: log.campaign.template.imageUrl,
            isTransient,
          });

          // Se for oscilação de socket, não tenta texto no mesmo socket imediatamente (vai para catch de fallback)
          if (isTransient) {
            throw mediaErr;
          }

          // Se for erro de mídia (ex: formato/url), tenta texto simples de segurança no mesmo chip
          const textResp = await evolutionApi.sendTextMessage(activeInstanceName, phone, messageText);
          sentMessageId = extractSentMessageId(textResp);
        }
      } else {
        // Envia texto simples
        const textResp = await evolutionApi.sendTextMessage(activeInstanceName, phone, messageText);
        sentMessageId = extractSentMessageId(textResp);
      }

      sentSuccess = true;
      logger.info('Mensagem enviada com sucesso', { messageLogId, phone, instance: activeInstanceName, messageId: sentMessageId });
      await reportChipSuccess(activeInstanceName);
    } catch (primaryError: any) {
      lastErrorMsg = primaryError?.message || 'Falha no envio primário';
      const isPrimaryTransient = isTransientSocketError(lastErrorMsg);

      logger.warn('Falha no envio com chip primário, tentando chip alternativo...', {
        instance: activeInstanceName,
        error: lastErrorMsg,
        isTransient: isPrimaryTransient,
        messageLogId,
      });

      // Reporta falha no chip primário
      await reportChipFailure(activeInstanceName, lastErrorMsg);

      // Se for oscilação de socket, aguarda 2s antes do fallback para estabilização
      if (isPrimaryTransient) {
        await new Promise((r) => setTimeout(r, 2000));
      }

      // Tenta obter um chip secundário diferente do que falhou
      const fallbackInstance = await getNextWhatsAppInstance([activeInstanceName], campaignAllowedInstances, isOnlyMature);
      if (fallbackInstance && fallbackInstance !== activeInstanceName) {
        try {
          if (log.campaign.template.imageUrl) {
            try {
              const fbMediaResp = await evolutionApi.sendMediaMessage(
                fallbackInstance,
                phone,
                log.campaign.template.imageUrl,
                'image',
                messageText
              );
              sentMessageId = extractSentMessageId(fbMediaResp);
            } catch (mediaFbErr: any) {
              if (isTransientSocketError(mediaFbErr?.message)) {
                throw mediaFbErr;
              }
              logger.warn(`[Worker Fallback] Falha na mídia no chip reserva (${mediaFbErr?.message}). Enviando texto simples.`);
              const fbTextResp = await evolutionApi.sendTextMessage(fallbackInstance, phone, messageText);
              sentMessageId = extractSentMessageId(fbTextResp);
            }
          } else {
            const fbTextResp = await evolutionApi.sendTextMessage(fallbackInstance, phone, messageText);
            sentMessageId = extractSentMessageId(fbTextResp);
          }

          sentSuccess = true;
          activeInstanceName = fallbackInstance;
          logger.info('Mensagem enviada com sucesso via chip fallback!', { messageLogId, phone, instance: fallbackInstance, messageId: sentMessageId });
          await reportChipSuccess(fallbackInstance);
        } catch (fallbackError: any) {
          lastErrorMsg = fallbackError?.message || lastErrorMsg;
          await reportChipFailure(fallbackInstance, lastErrorMsg);
        }
      }
    }

    if (sentSuccess) {
      // 6. Atualiza o status no banco local para SENT
      await prisma.messageLog.update({
        where: { id: messageLogId },
        data: {
          status: 'SENT',
          messageId: sentMessageId,
          sentAt: new Date(),
          variantIndex: chosenVariantIndex,
          variantText: chosenVariant,
          error: null,
        },
      });

      // Atualiza tags (template enviado + chip utilizado) e empresa do contato
      try {
        const templateTag = log.campaign.template?.name ? `template:${log.campaign.template.name.trim()}` : null;
        const chipTag = activeInstanceName ? `chip:${activeInstanceName.trim()}` : null;
        const tagsToAdd = [templateTag, chipTag].filter(Boolean) as string[];

        const contactRow = await prisma.contact.findUnique({
          where: { id: log.contactId },
          select: { tags: true, companyId: true },
        });

        if (contactRow) {
          const currentTags = contactRow.tags || [];
          const mergedTags = Array.from(new Set([...currentTags, ...tagsToAdd]));
          const updateData: any = {};

          if (mergedTags.length !== currentTags.length) {
            updateData.tags = mergedTags;
          }
          if (log.campaign.companyId && contactRow.companyId !== log.campaign.companyId) {
            updateData.companyId = log.campaign.companyId;
          }

          if (Object.keys(updateData).length > 0) {
            await prisma.contact.update({
              where: { id: log.contactId },
              data: updateData,
            });
          }
        }
      } catch (tagErr: any) {
        logger.warn?.('[Worker] Aviso ao aplicar tags/empresa no contato:', tagErr?.message);
      }

      // Se a campanha tiver follow-up automático ativado, agenda o 2º template
      if (log.campaign.followUpEnabled && log.campaign.followUpTemplateId) {
        try {
          const { queueFollowUpMessage } = await import('@/lib/queue');
          const delayHours = log.campaign.followUpDelayHours || 24;
          const delayMs = delayHours * 3600 * 1000;
          await queueFollowUpMessage({ messageLogId, campaignId, contactId, phone }, delayMs);
          await prisma.messageLog.update({
            where: { id: messageLogId },
            data: {
              followUpStatus: 'SCHEDULED',
              followUpScheduledFor: new Date(Date.now() + delayMs),
            },
          });
          logger.info(`[Worker] ⏰ Follow-up agendado para daqui a ${delayHours}h caso não responda.`, { phone });
        } catch (fErr: any) {
          logger.warn?.('[Worker] Erro ao agendar follow-up:', fErr?.message);
        }
      }

      // 7. Verifica se esta foi a última mensagem da campanha para finalizá-la
      await checkAndUpdateCampaignStatus(campaignId);

      // 8. Mensagem enviada com sucesso no chip! Aplica o delay anti-ban antes de chamar o próximo contato
      const delayMinMs = (log.campaign.delayMin || 5) * 1000;
      const delayMaxMs = (log.campaign.delayMax || 15) * 1000;
      let nextDelayMs = Math.floor(Math.random() * (delayMaxMs - delayMinMs + 1)) + delayMinMs;

      if (log.campaign.batchSize > 0) {
        const sentCount = await prisma.messageLog.count({
          where: { campaignId, status: { in: ['SENT', 'DELIVERED', 'READ'] } },
        });
        if (sentCount % log.campaign.batchSize === 0) {
          nextDelayMs = (log.campaign.batchCooldown || 600) * 1000;
          logger.info(`[Worker] Pausa de lote atingida (${sentCount} mensagens enviadas). Aguardando ${nextDelayMs / 1000}s.`);
        }
      }

      await scheduleNextInCampaign(nextDelayMs);
    } else {
      logger.error('Erro ao enviar mensagem após todas as tentativas', {
        messageLogId,
        error: lastErrorMsg,
        instance: activeInstanceName,
      });

      const isTransient = isTransientSocketError(lastErrorMsg);

      // Se foi oscilação temporária de socket em todos os chips tentados (ex: Baileys 428 que reconecta em 5s):
      // Re-agenda o contato para daqui a 15s sem marcar FAILED definitivo e sem pausar a campanha!
      if (isTransient) {
        logger.warn(`[Worker] Oscilação transitória de conexão em todos os chips (${lastErrorMsg}). Aguardando 15s para reconexão automática do Baileys e retentando contato...`, {
          messageLogId,
          phone,
        });

        await prisma.messageLog.update({
          where: { id: messageLogId },
          data: {
            status: 'PENDING',
            error: `Oscilação temporária de conexão (${lastErrorMsg}) - retentando`,
          },
        });

        await queueMessage({ messageLogId, campaignId, contactId, phone }, 15000);
        return;
      }

      await prisma.messageLog.update({
        where: { id: messageLogId },
        data: {
          status: 'FAILED',
          error: lastErrorMsg,
        },
      });

      // Circuit Breaker: Verifica taxa de falha da campanha
      await checkCampaignDegradation(campaignId);
      await checkAndUpdateCampaignStatus(campaignId);

      // Em caso de erro de envio, aguarda 5 segundos de segurança e tenta o próximo
      await scheduleNextInCampaign(5000);

      throw new Error(lastErrorMsg); // Lança para que o BullMQ registre a falha no job
    }
  },
  {
    connection: redisConfiguration,
    concurrency: 1, // Envia de um em um para respeitar o delay e evitar banimentos
  }
);

/**
 * Circuit Breaker: Pausa a campanha automaticamente se a taxa de falha técnica de envio real for excessiva
 */
async function checkCampaignDegradation(campaignId: string) {
  try {
    // Erros legítimos de negócio ou de estado que NÃO são falhas de chip/servidor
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
        error: { notIn: nonTechnicalErrors },
      },
      select: { status: true, error: true },
    });

    // Ignora oscilações transitórias de socket no cálculo do Circuit Breaker
    const technicalLogs = allProcessed.filter((l) => !isTransientSocketError(l.error || ''));
    const totalProcessed = technicalLogs.length;

    // Exige pelo menos 10 mensagens técnicas processadas e no mínimo 4 falhas reais antes de avaliar
    if (totalProcessed >= 10) {
      const totalFailed = technicalLogs.filter((l) => l.status === 'FAILED').length;
      const failureRate = totalFailed / totalProcessed;
      // Pausa apenas se a taxa de falha técnica real for > 35% com pelo menos 4 falhas
      if (failureRate > 0.35 && totalFailed >= 4) {
        await prisma.campaign.update({
          where: { id: campaignId },
          data: { status: 'PAUSED' },
        });
        logger.warn('⚠️ Circuit Breaker: Campanha pausada automaticamente devido à taxa de falha técnica excessiva (>35%)', {
          campaignId,
          totalFailed,
          totalProcessed,
          failureRate: Math.round(failureRate * 100) + '%',
        });
      }
    }
  } catch (err: any) {
    logger.error('Erro ao verificar degradação da campanha', { campaignId, error: err?.message });
  }
}

/**
 * Verifica o status de todos os logs da campanha e a finaliza se necessário
 */
async function checkAndUpdateCampaignStatus(campaignId: string) {
  // Conta quantas mensagens ainda estão pendentes
  const pendingCount = await prisma.messageLog.count({
    where: {
      campaignId,
      status: 'PENDING',
    },
  });

  if (pendingCount === 0) {
    // Nenhuma mensagem pendente. Campanha concluída!
    await prisma.campaign.update({
      where: { id: campaignId },
      data: { status: 'COMPLETED' },
    });
    logger.info('Campanha concluída com sucesso', { campaignId });
  }
}

worker.on('failed', (job, err) => {
  logger.error('Job de disparo de mensagem falhou', { jobId: job?.id, error: err.message });
});

worker.on('error', (err) => {
  logger.error('Erro fatal no Message Worker', err);
});

