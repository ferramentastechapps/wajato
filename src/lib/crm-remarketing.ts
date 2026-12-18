import type { Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { evolutionApi, extractSentMessageId } from './evolution';
import { recordChatMessage } from './chat-store';
import { formatMessageText } from './spintax';
import { queueMessage, cancelCampaignJobs } from './queue';
import {
  resolveContactsForSegment,
  type SegmentFilters,
  type SegmentFunnelPreset,
} from './segment-resolver';
import {
  createCampaignRecord,
  prepareCampaignLogsForStart,
  setCampaignStatus,
  countConnectedCampaignInstances,
} from './repositories/campaign-repository';
import { pickInstanceWithFallback } from './subscriptions-warnings';
import { resolveTrialRenewalLink } from './trial-alerts-messages';
import { advanceContactCrmStage } from './crm-pipeline';

export interface RemarketingPresetOption {
  id: SegmentFunnelPreset;
  label: string;
  description: string;
  defaultMessage: string;
  count: number;
}

export const REMARKETING_PRESET_SPECS: Array<{
  id: SegmentFunnelPreset;
  label: string;
  description: string;
  defaultMessage: string;
}> = [
  {
    id: 'TRIAL_EXPIRED',
    label: 'Recuperação de Testes Vencidos',
    description:
      'Leads que geraram teste grátis, o teste venceu e ainda não assinaram.',
    defaultMessage:
      'Oi {{nome}}, tudo bem? 😊 Vi que seu teste venceu! Conseguiu testar os canais e filmes? Se quiser ativar sua assinatura hoje ou tirar alguma dúvida, me chama aqui!',
  },
  {
    id: 'REPLIED_NO_TRIAL',
    label: 'Responderam e Não Geraram Teste',
    description:
      'Leads que responderam no WhatsApp mas ainda não pediram/geraram teste.',
    defaultMessage:
      'Oi {{nome}}! Tudo certinho? Vi que conversamos por aqui antes. Quer que eu libere um teste grátis rapidinho pra você experimentar no seu aparelho hoje? 📺✨',
  },
  {
    id: 'SENT_NO_REPLY',
    label: 'Receberam Mensagem e Não Responderam',
    description:
      'Contatos que receberam disparo mas ainda não responderam (repescagem).',
    defaultMessage:
      'Olá {{nome}}, passando só pra confirmar se você conseguiu ver nossa mensagem anterior! Se tiver interesse em testar sem compromisso, me dá um oi aqui 👍',
  },
  {
    id: 'TRIAL_ACTIVE',
    label: 'Em Teste Ativo (Fechamento)',
    description:
      'Leads com teste rodando agora que ainda não converteram em plano pago.',
    defaultMessage:
      'Oi {{nome}}! Como está indo o seu teste até agora? Gostou da qualidade? Se já quiser garantir seu plano ativo sem interrupção, posso te enviar o link agora 😊',
  },
];

export async function buildRemarketingOverview(companyId?: string | null) {
  const [templates, stages, instances] = await Promise.all([
    prisma.template.findMany({
      orderBy: { createdAt: 'desc' },
      select: { id: true, name: true, body: true },
    }),
    prisma.crmStage.findMany({
      orderBy: { order: 'asc' },
      select: { id: true, name: true, color: true },
    }),
    prisma.whatsAppInstance.findMany({
      where: {
        status: 'CONNECTED',
        ...(companyId ? { companyId } : {}),
      },
      select: { name: true, isOfficial: true },
      orderBy: [{ isOfficial: 'desc' }, { name: 'asc' }],
    }),
  ]);

  const presets: RemarketingPresetOption[] = await Promise.all(
    REMARKETING_PRESET_SPECS.map(async (spec) => {
      const contacts = await resolveContactsForSegment({
        funnelPreset: spec.id,
        excludeActiveSubscribers: true,
        excludeOptOut: true,
      });
      return { ...spec, count: contacts.length };
    })
  );

  return { presets, templates, stages, connectedInstances: instances };
}

export async function previewRemarketingAudience(params: {
  funnelPreset?: SegmentFunnelPreset;
  stageId?: string | null;
}) {
  const filters: SegmentFilters = {
    funnelPreset: params.funnelPreset ?? 'ALL',
    stageIds: params.stageId ? [params.stageId] : [],
    excludeActiveSubscribers: true,
    excludeOptOut: true,
  };
  const contacts = await resolveContactsForSegment(filters);
  return {
    count: contacts.length,
    sample: contacts.slice(0, 8).map((c) => ({
      id: c.id,
      name: c.name,
      phone: c.phone,
    })),
  };
}

export async function upsertRemarketingSegment(params: {
  name: string;
  description?: string | null;
  filters: SegmentFilters;
}) {
  const existing = await prisma.contactSegment.findUnique({
    where: { name: params.name },
  });
  const filtersJson = params.filters as unknown as Prisma.InputJsonValue;
  if (existing) {
    return prisma.contactSegment.update({
      where: { id: existing.id },
      data: {
        description: params.description ?? existing.description,
        filters: filtersJson,
      },
    });
  }
  return prisma.contactSegment.create({
    data: {
      name: params.name,
      description: params.description ?? null,
      filters: filtersJson,
    },
  });
}

export async function launchRemarketingCampaign(params: {
  campaignName: string;
  funnelPreset?: SegmentFunnelPreset;
  stageId?: string | null;
  templateId?: string | null;
  customMessage?: string | null;
  companyId?: string | null;
  delayMin?: number;
  delayMax?: number;
  startHour?: number;
  endHour?: number;
  startNow?: boolean;
}) {
  const filters: SegmentFilters = {
    funnelPreset: params.funnelPreset ?? 'ALL',
    stageIds: params.stageId ? [params.stageId] : [],
    excludeActiveSubscribers: true,
    excludeOptOut: true,
  };

  const contacts = await resolveContactsForSegment(filters);
  if (contacts.length === 0) {
    return {
      ok: false as const,
      status: 400,
      message: 'Nenhum lead elegível encontrado para este público.',
    };
  }

  let resolvedTemplateId = params.templateId?.trim() || '';
  if (!resolvedTemplateId) {
    const body = params.customMessage?.trim();
    if (!body) {
      return {
        ok: false as const,
        status: 400,
        message: 'Selecione um template ou escreva a mensagem de remarketing.',
      };
    }
    const tpl = await prisma.template.create({
      data: {
        name: `Remarketing - ${params.campaignName}`.slice(0, 80),
        body,
      },
    });
    resolvedTemplateId = tpl.id;
  }

  const segName = `CRM: ${params.campaignName}`.slice(0, 80);
  const segment = await upsertRemarketingSegment({
    name: segName,
    description: 'Segmentação gerada automaticamente pelo funil CRM',
    filters,
  });

  const delayMin = Math.max(5, params.delayMin ?? 25);
  const delayMax = Math.max(delayMin, params.delayMax ?? 60);
  const campaign = await createCampaignRecord({
    name: params.campaignName,
    templateId: resolvedTemplateId,
    segmentId: segment.id,
    companyId: params.companyId ?? null,
    delayMin,
    delayMax,
    startHour: params.startHour ?? 8,
    endHour: params.endHour ?? 21,
  });

  let started = false;
  if (params.startNow !== false) {
    const connected = await countConnectedCampaignInstances(
      campaign.instanceMode,
      campaign.instanceNames || []
    );
    if (connected > 0) {
      await setCampaignStatus(campaign.id, 'SENDING');
      await cancelCampaignJobs(campaign.id);
      const firstPending = await prepareCampaignLogsForStart(
        campaign.id,
        contacts
      );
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
        started = true;
      }
    }
  }

  return {
    ok: true as const,
    campaignId: campaign.id,
    segmentId: segment.id,
    targetCount: contacts.length,
    started,
  };
}

export async function sendDirectRecoveryMessage(params: {
  contactId: string;
  message?: string | null;
}) {
  const contact = await prisma.contact.findUnique({
    where: { id: params.contactId },
    select: {
      id: true,
      name: true,
      phone: true,
      optOut: true,
      companyId: true,
      preferredInstanceName: true,
      subscriptions: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: { payUrl: true, username: true },
      },
    },
  });
  if (!contact) {
    return {
      ok: false as const,
      status: 404,
      message: 'Lead não encontrado.',
    };
  }
  if (contact.optOut) {
    return {
      ok: false as const,
      status: 400,
      message: 'Este contato está marcado como opt-out.',
    };
  }

  const instance = await pickInstanceWithFallback(
    contact.companyId,
    contact.phone,
    contact.preferredInstanceName
  );
  if (!instance) {
    return {
      ok: false as const,
      status: 400,
      message: 'Nenhuma instância de WhatsApp conectada para envio.',
    };
  }

  const latestSub = contact.subscriptions[0];
  const renewalLink = resolveTrialRenewalLink(latestSub?.payUrl);
  const firstName =
    contact.name && !/^\+?\d+$/.test(contact.name.trim())
      ? contact.name.trim().split(/\s+/)[0]
      : '';

  const fallbackText = renewalLink
    ? `Oi${firstName ? ` ${firstName}` : ''}! Tudo bem? 😊 Passando pra saber se conseguiu aproveitar o teste. Se quiser ativar sua assinatura agora, é só acessar aqui:\n${renewalLink}`
    : `Oi${firstName ? ` ${firstName}` : ''}! Tudo bem? 😊 Passando pra saber o que achou do teste! Se quiser ativar seu plano ou precisar de ajuda pra configurar, me chama aqui.`;

  const finalText = formatMessageText(params.message?.trim() || fallbackText, {
    name: contact.name || 'Cliente',
    link: renewalLink || '',
  });

  const sent = await evolutionApi.sendTextMessage(
    instance.name,
    contact.phone,
    finalText
  );
  const messageId = extractSentMessageId(sent);
  const remoteJid = `${contact.phone.replace(/\D/g, '')}@s.whatsapp.net`;

  await recordChatMessage({
    instanceName: instance.name,
    remoteJid,
    phone: contact.phone,
    fromMe: true,
    body: finalText,
    messageId,
  });

  await advanceContactCrmStage({
    contactId: contact.id,
    phone: contact.phone,
    targetRole: 'MESSAGE_SENT',
  });

  return {
    ok: true as const,
    instanceName: instance.name,
    message: finalText,
  };
}
