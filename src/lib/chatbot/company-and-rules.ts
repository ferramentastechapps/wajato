import { prisma } from '../prisma';
import { evolutionApi } from '../evolution';
import { logger } from '../logger';
import { markResponded } from './cooldown-and-debounce';
import type {
  ChatbotConfigRecordLike,
  ChatbotRuleLike,
  CompanyRecordLike,
  ContactRecordLike,
} from './types';

export type {
  ChatbotConfigRecordLike,
  ChatbotRuleLike,
  CompanyRecordLike,
  ContactRecordLike,
};

const OPT_IN_PATTERNS = [
  /\b(quero\s+receber|me\s+cadastra|cadastrar\s+de\s+volta|pode\s+mandar|aceito\s+mensagens|ativa\s+de\s+novo|reativar|sim\s+quero\s+receber)\b/i,
];

function getErrorMessage(err: unknown): string | undefined {
  return err instanceof Error ? err.message : undefined;
}

export function detectOptIn(text: string): boolean {
  const norm = text
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  return OPT_IN_PATTERNS.some((p) => p.test(norm));
}

export function matchesRule(cleanText: string, rule: ChatbotRuleLike): boolean {
  const triggerClean = rule.trigger.trim().toLowerCase();

  switch (rule.matchType) {
    case 'EXACT':
      return cleanText === triggerClean;
    case 'CONTAINS':
      return cleanText.includes(triggerClean);
    case 'STARTS_WITH':
      return cleanText.startsWith(triggerClean);
    case 'REGEX':
      try {
        return new RegExp(rule.trigger, 'i').test(cleanText);
      } catch {
        return false;
      }
    default:
      return false;
  }
}

export async function applyTagsToContact(
  phone: string,
  tagsToAdd: string[]
): Promise<void> {
  if (!tagsToAdd.length) return;
  try {
    const contact = await prisma.contact.findUnique({
      where: { phone },
      select: { id: true, tags: true },
    });
    if (!contact) return;
    const existing = contact.tags || [];
    const merged = Array.from(new Set([...existing, ...tagsToAdd]));
    await prisma.contact.update({
      where: { phone },
      data: { tags: merged },
    });
  } catch (err: unknown) {
    logger.warn('[Chatbot] Erro ao aplicar tags ao contato', {
      phone,
      tags: tagsToAdd,
      error: getErrorMessage(err),
    });
  }
}

export async function removeTagFromContact(
  phone: string,
  tagToRemove: string
): Promise<void> {
  try {
    const contact = await prisma.contact.findUnique({
      where: { phone },
      select: { id: true, tags: true },
    });
    if (!contact) return;
    const filtered = (contact.tags || []).filter((t) => t !== tagToRemove);
    await prisma.contact.update({
      where: { phone },
      data: { tags: filtered },
    });
  } catch (err: unknown) {
    logger.warn('[Chatbot] Erro ao remover tag do contato', {
      phone,
      tag: tagToRemove,
      error: getErrorMessage(err),
    });
  }
}

async function lookupCompanyByInstanceOrOverride(
  instanceName?: string,
  overrideCompanyId?: string | null
): Promise<CompanyRecordLike | null> {
  if (instanceName) {
    const inst = await prisma.whatsAppInstance.findUnique({
      where: { name: instanceName },
      include: { company: true },
    });
    if (inst?.company) return inst.company;
  }
  if (overrideCompanyId) {
    const company = await prisma.company.findUnique({
      where: { id: overrideCompanyId },
    });
    if (company) return company;
  }
  return null;
}

async function lookupCompanyFromContact(
  contactRecord: ContactRecordLike | null
): Promise<CompanyRecordLike | null> {
  if (contactRecord?.companyId) {
    const company = await prisma.company.findUnique({
      where: { id: contactRecord.companyId },
    });
    if (company) return company;
  }
  if (!contactRecord?.id) return null;

  const lastLog = await prisma.messageLog.findFirst({
    where: {
      contactId: contactRecord.id,
      campaign: { companyId: { not: null } },
    },
    orderBy: { updatedAt: 'desc' },
    include: { campaign: { include: { company: true } } },
  });
  return lastLog?.campaign?.company || null;
}

export async function resolveCompany(
  contactRecord: ContactRecordLike | null,
  overrideCompanyId?: string | null,
  instanceName?: string
): Promise<CompanyRecordLike | null> {
  try {
    const direct = await lookupCompanyByInstanceOrOverride(
      instanceName,
      overrideCompanyId
    );
    if (direct) return direct;

    const fromContact = await lookupCompanyFromContact(contactRecord);
    if (fromContact) return fromContact;

    const def = await prisma.company.findFirst({ where: { isDefault: true } });
    if (def) return def;
    return await prisma.company.findFirst({ orderBy: { createdAt: 'asc' } });
  } catch (err: unknown) {
    logger.warn('[Chatbot] Erro ao resolver empresa', {
      error: getErrorMessage(err),
    });
    return null;
  }
}

async function findInstanceCompanyConfig(
  instanceName?: string
): Promise<ChatbotConfigRecordLike | null> {
  if (!instanceName) return null;
  try {
    const inst = await prisma.whatsAppInstance.findUnique({
      where: { name: instanceName },
      select: { companyId: true },
    });
    if (!inst?.companyId) return null;
    return await prisma.chatbotConfig.findUnique({
      where: { companyId: inst.companyId },
    });
  } catch (err: unknown) {
    logger.warn('[Chatbot] Erro ao resolver config da empresa da instância', {
      instanceName,
      error: getErrorMessage(err),
    });
    return null;
  }
}

export async function resolveChatbotConfig(
  instanceName?: string,
  contactCompanyId?: string | null
): Promise<ChatbotConfigRecordLike> {
  const companyConfig = await findInstanceCompanyConfig(instanceName);
  if (companyConfig) return companyConfig;

  if (contactCompanyId) {
    try {
      const contactCfg = await prisma.chatbotConfig.findUnique({
        where: { companyId: contactCompanyId },
      });
      if (contactCfg) return contactCfg;
    } catch (err: unknown) {
      logger.warn('[Chatbot] Erro ao resolver config da empresa do contato', {
        contactCompanyId,
        error: getErrorMessage(err),
      });
    }
  }

  const existing = await prisma.chatbotConfig.findUnique({
    where: { id: 'global' },
  });
  if (existing) return existing;

  return prisma.chatbotConfig.create({
    data: {
      id: 'global',
      aiEnabled: false,
      aiContext:
        'Você é um atendente humano da nossa equipe de suporte. Seu objetivo é ajudar o cliente de forma prestativa, educada e natural.',
      businessHoursOnly: false,
      startHour: 8,
      endHour: 18,
    },
  });
}

export function buildCompanyKnowledgeSection(
  company: CompanyRecordLike | null
): string {
  if (!company) return '';
  const segmentNote = company.segment ? ` (Segmento: ${company.segment})` : '';
  const fields: Array<[string, string | null | undefined]> = [
    ['- Sobre a Empresa: ', company.description],
    ['- Catálogo de Produtos, Serviços e Preços:\n', company.productsServices],
    ['- Formas de Pagamento, Prazos e Políticas:\n', company.policies],
    ['- Perguntas e Respostas Frequentes (FAQ):\n', company.faq],
    ['- Canais de Contato e Atendente Humano:\n', company.contactInfo],
    ['- Tom de Voz Desejado: ', company.toneOfVoice],
    ['- Orientações Especiais para a IA:\n', company.aiInstructions],
  ];

  const sections = [`EMPRESA: ${company.name}${segmentNote}`];
  for (const [prefix, value] of fields) {
    if (value) sections.push(`${prefix}${value}`);
  }

  return `
[BASE DE CONHECIMENTO OFICIAL DA EMPRESA - USE ESTAS INFORMAÇÕES EXATAS PARA RESPONDER O CLIENTE COM PRECISÃO]:
${sections.join('\n\n')}
`;
}

async function registerRuleOptOut(
  phone: string,
  contactName: string | null,
  trigger: string
): Promise<void> {
  try {
    await prisma.contact.upsert({
      where: { phone },
      update: { optOut: true, optOutAt: new Date() },
      create: {
        phone,
        name: contactName || null,
        optOut: true,
        optOutAt: new Date(),
      },
    });
    await applyTagsToContact(phone, ['opt-out']);
    logger.info('[Chatbot] Opt-out via regra registrado', { phone, trigger });
  } catch (optErr: unknown) {
    logger.error('[Chatbot] Erro ao registrar opt-out via regra', {
      phone,
      error: getErrorMessage(optErr),
    });
  }
}

async function dispatchRuleResponse(
  instanceName: string,
  phone: string,
  matchedRule: ChatbotRuleLike
): Promise<void> {
  const responseText = matchedRule.response;
  if (!responseText?.trim()) return;

  if (!matchedRule.imageUrl) {
    await evolutionApi.sendTextMessage(instanceName, phone, responseText);
    return;
  }

  try {
    await evolutionApi.sendMediaMessage(
      instanceName,
      phone,
      matchedRule.imageUrl,
      'image',
      responseText
    );
  } catch (mediaErr: unknown) {
    logger.error(
      `[ChatbotMedia] Falha ao enviar a imagem da regra '${matchedRule.trigger}' para ${phone} — enviando a resposta só em texto`,
      mediaErr instanceof Error ? mediaErr : { error: String(mediaErr) }
    );
    await evolutionApi.sendTextMessage(instanceName, phone, responseText);
  }
}

export async function executeMatchedRuleAction(params: {
  matchedRule: ChatbotRuleLike;
  phone: string;
  contactName: string | null;
  text: string;
  instanceName: string;
}): Promise<void> {
  const { matchedRule, phone, contactName, text, instanceName } = params;
  logger.info('Regra de chatbot correspondente encontrada', {
    trigger: matchedRule.trigger,
    action: matchedRule.action,
    phone,
  });

  const action = matchedRule.action || 'REPLY';
  if (matchedRule.autoTags && matchedRule.autoTags.length > 0) {
    await applyTagsToContact(phone, matchedRule.autoTags);
  }

  if (action === 'TAG_ONLY') {
    await prisma.chatbotLog.create({
      data: {
        phone,
        messageIn: text,
        messageOut: '[TAG_ONLY]',
        source: 'RULE',
      },
    });
    markResponded(phone);
    return;
  }

  if (action === 'OPTOUT_AND_REPLY') {
    await registerRuleOptOut(phone, contactName, matchedRule.trigger);
  }

  await dispatchRuleResponse(instanceName, phone, matchedRule);

  await prisma.chatbotLog.create({
    data: {
      phone,
      messageIn: text,
      messageOut: matchedRule.response || '',
      source: 'RULE',
    },
  });
  markResponded(phone);
}
