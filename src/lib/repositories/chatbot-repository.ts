import { prisma } from '@/lib/prisma';

const GLOBAL_DEFAULT_CONTEXT =
  'Você é um atendente humano da nossa equipe de suporte. Seu objetivo é ajudar o cliente de forma prestativa, educada e natural.';

export interface SaveChatbotConfigInput {
  companyId?: string | null;
  aiEnabled: boolean;
  aiContext: string;
  flowScript: string | null;
  trialPanelConfig: string | null;
  agentMedia: string | null;
  ownerAlertPhone: string | null;
  aiModel: string | null;
  geminiApiKey?: string | null;
  businessHoursOnly: boolean;
  startHour: number;
  endHour: number;
}

export interface SaveChatbotRuleInput {
  id?: string | null;
  trigger: string;
  matchType: 'EXACT' | 'CONTAINS' | 'STARTS_WITH' | 'REGEX';
  response?: string | null;
  imageUrl?: string | null;
  isActive: boolean;
  priority?: number;
  category?: string | null;
  action?: 'REPLY' | 'TAG_ONLY' | 'TAG_AND_REPLY' | 'OPTOUT_AND_REPLY';
  autoTags?: string[];
}

export function resolveApiKeyToSave(
  incomingKey: string | null | undefined,
  existingKey: string | null | undefined
): string | null {
  if (incomingKey === undefined || incomingKey === '********') {
    return existingKey || null;
  }
  if (incomingKey === '' || incomingKey === null) {
    return null;
  }
  return incomingKey;
}

export function maskChatbotConfig<T extends { geminiApiKey: string | null }>(
  config: T
) {
  return {
    ...config,
    geminiApiKey: config.geminiApiKey ? '********' : null,
  };
}

export async function getOrCreateGlobalChatbotConfig() {
  const existing = await prisma.chatbotConfig.findUnique({
    where: { id: 'global' },
  });
  if (existing) return existing;

  return prisma.chatbotConfig.create({
    data: {
      id: 'global',
      aiEnabled: false,
      aiContext: GLOBAL_DEFAULT_CONTEXT,
      geminiApiKey: null,
      businessHoursOnly: false,
      startHour: 8,
      endHour: 18,
    },
  });
}

export async function getOrCreateCompanyChatbotConfig(companyId: string) {
  const company = await prisma.company.findUnique({ where: { id: companyId } });
  if (!company) return null;

  const existing = await prisma.chatbotConfig.findUnique({
    where: { companyId },
  });
  if (existing) return existing;

  const globalConfig = await getOrCreateGlobalChatbotConfig();
  return prisma.chatbotConfig.create({
    data: {
      id: `company-${companyId}`,
      companyId,
      aiEnabled: globalConfig.aiEnabled,
      aiContext: globalConfig.aiContext,
      flowScript: globalConfig.flowScript,
      trialPanelConfig: globalConfig.trialPanelConfig,
      agentMedia: globalConfig.agentMedia,
      ownerAlertPhone: globalConfig.ownerAlertPhone,
      aiModel: globalConfig.aiModel,
      geminiApiKey: globalConfig.geminiApiKey,
      businessHoursOnly: globalConfig.businessHoursOnly,
      startHour: globalConfig.startHour,
      endHour: globalConfig.endHour,
    },
  });
}

export async function upsertCompanyChatbotConfig(
  companyId: string,
  input: SaveChatbotConfigInput
) {
  const company = await prisma.company.findUnique({ where: { id: companyId } });
  if (!company) return null;

  const existingConfig = await prisma.chatbotConfig.findUnique({
    where: { companyId },
  });
  const finalApiKey = resolveApiKeyToSave(
    input.geminiApiKey,
    existingConfig?.geminiApiKey
  );
  const fields = {
    aiEnabled: input.aiEnabled,
    aiContext: input.aiContext,
    flowScript: input.flowScript,
    trialPanelConfig: input.trialPanelConfig,
    agentMedia: input.agentMedia,
    ownerAlertPhone: input.ownerAlertPhone,
    aiModel: input.aiModel,
    geminiApiKey: finalApiKey,
    businessHoursOnly: input.businessHoursOnly,
    startHour: input.startHour,
    endHour: input.endHour,
  };

  return prisma.chatbotConfig.upsert({
    where: { companyId },
    update: fields,
    create: {
      id: `company-${companyId}`,
      companyId,
      ...fields,
    },
  });
}

export async function upsertGlobalChatbotConfig(input: SaveChatbotConfigInput) {
  const existingConfig = await prisma.chatbotConfig.findUnique({
    where: { id: 'global' },
  });
  const finalApiKey = resolveApiKeyToSave(
    input.geminiApiKey,
    existingConfig?.geminiApiKey
  );
  const fields = {
    aiEnabled: input.aiEnabled,
    aiContext: input.aiContext,
    flowScript: input.flowScript,
    trialPanelConfig: input.trialPanelConfig,
    agentMedia: input.agentMedia,
    ownerAlertPhone: input.ownerAlertPhone,
    aiModel: input.aiModel,
    geminiApiKey: finalApiKey,
    businessHoursOnly: input.businessHoursOnly,
    startHour: input.startHour,
    endHour: input.endHour,
  };

  return prisma.chatbotConfig.upsert({
    where: { id: 'global' },
    update: fields,
    create: {
      id: 'global',
      ...fields,
    },
  });
}

export async function listChatbotRulesAndLogs() {
  const [rules, logs] = await Promise.all([
    prisma.chatbotRule.findMany({
      orderBy: [{ priority: 'asc' }, { createdAt: 'desc' }],
    }),
    prisma.chatbotLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
  ]);
  return { rules, logs };
}

export async function findChatbotRuleByTrigger(trigger: string) {
  return prisma.chatbotRule.findUnique({ where: { trigger } });
}

export async function saveChatbotRule(input: SaveChatbotRuleInput) {
  const data = {
    trigger: input.trigger,
    matchType: input.matchType,
    response: input.response || '',
    imageUrl: input.imageUrl || null,
    isActive: input.isActive,
    priority: input.priority ?? 0,
    category: input.category || null,
    action: input.action || 'REPLY',
    autoTags: input.autoTags || [],
  };

  if (input.id) {
    return prisma.chatbotRule.update({
      where: { id: input.id },
      data,
    });
  }

  return prisma.chatbotRule.create({ data });
}

export async function deleteChatbotRuleRecord(id: string) {
  return prisma.chatbotRule.delete({ where: { id } });
}
