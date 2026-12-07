import { prisma } from '../prisma';
import { evolutionApi } from '../evolution';
import { logger } from '../logger';
import { markResponded } from './cooldown-and-debounce';

const OPT_IN_PATTERNS = [
  /\b(quero\s+receber|me\s+cadastra|cadastrar\s+de\s+volta|pode\s+mandar|aceito\s+mensagens|ativa\s+de\s+novo|reativar|sim\s+quero\s+receber)\b/i,
];

export function detectOptIn(text: string): boolean {
  const norm = text
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  return OPT_IN_PATTERNS.some((p) => p.test(norm));
}

export function matchesRule(cleanText: string, rule: any): boolean {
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
    const contact = await (prisma.contact as any).findUnique({
      where: { phone },
      select: { id: true, tags: true },
    });
    if (!contact) return;
    const existing: string[] = contact.tags || [];
    const merged = Array.from(new Set([...existing, ...tagsToAdd]));
    await (prisma.contact as any).update({
      where: { phone },
      data: { tags: merged },
    });
  } catch (err: any) {
    logger.warn?.('[Chatbot] Erro ao aplicar tags ao contato', {
      phone,
      tags: tagsToAdd,
      error: err?.message,
    });
  }
}

export async function removeTagFromContact(
  phone: string,
  tagToRemove: string
): Promise<void> {
  try {
    const contact = await (prisma.contact as any).findUnique({
      where: { phone },
      select: { id: true, tags: true },
    });
    if (!contact) return;
    const filtered = (contact.tags || []).filter(
      (t: string) => t !== tagToRemove
    );
    await (prisma.contact as any).update({
      where: { phone },
      data: { tags: filtered },
    });
  } catch (err: any) {
    logger.warn?.('[Chatbot] Erro ao remover tag do contato', {
      phone,
      tag: tagToRemove,
      error: err?.message,
    });
  }
}

export async function resolveCompany(
  contactRecord: any,
  overrideCompanyId?: string | null,
  instanceName?: string
): Promise<any> {
  try {
    if (instanceName) {
      const inst = await prisma.whatsAppInstance.findUnique({
        where: { name: instanceName },
        include: { company: true },
      });
      if (inst?.company) return inst.company;
    }

    if (overrideCompanyId) {
      const c = await prisma.company.findUnique({
        where: { id: overrideCompanyId },
      });
      if (c) return c;
    }

    if (contactRecord?.companyId) {
      const c = await prisma.company.findUnique({
        where: { id: contactRecord.companyId },
      });
      if (c) return c;
    }

    if (contactRecord?.id) {
      const lastLog = await prisma.messageLog.findFirst({
        where: {
          contactId: contactRecord.id,
          campaign: { companyId: { not: null } },
        },
        orderBy: { updatedAt: 'desc' },
        include: { campaign: { include: { company: true } } },
      });
      if (lastLog?.campaign?.company) return lastLog.campaign.company;
    }

    const def = await prisma.company.findFirst({ where: { isDefault: true } });
    if (def) return def;
    return await prisma.company.findFirst({ orderBy: { createdAt: 'asc' } });
  } catch (err: any) {
    logger.warn?.('[Chatbot] Erro ao resolver empresa', {
      error: err?.message,
    });
    return null;
  }
}

export async function resolveChatbotConfig(
  instanceName?: string
): Promise<any> {
  try {
    if (instanceName) {
      const inst = await prisma.whatsAppInstance.findUnique({
        where: { name: instanceName },
        select: { companyId: true },
      });
      if (inst?.companyId) {
        const companyConfig = await prisma.chatbotConfig.findUnique({
          where: { companyId: inst.companyId },
        });
        if (companyConfig) return companyConfig;
      }
    }
  } catch (err: any) {
    logger.warn?.('[Chatbot] Erro ao resolver config da empresa da instância', {
      instanceName,
      error: err?.message,
    });
  }

  let config = await prisma.chatbotConfig.findUnique({
    where: { id: 'global' },
  });

  if (!config) {
    config = await prisma.chatbotConfig.create({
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

  return config;
}

export function buildCompanyKnowledgeSection(company: any): string {
  if (!company) return '';
  const sections: string[] = [];
  sections.push(
    `EMPRESA: ${company.name}${company.segment ? ` (Segmento: ${company.segment})` : ''}`
  );
  if (company.description)
    sections.push(`- Sobre a Empresa: ${company.description}`);
  if (company.productsServices) {
    sections.push(
      `- Catálogo de Produtos, Serviços e Preços:\n${company.productsServices}`
    );
  }
  if (company.policies)
    sections.push(
      `- Formas de Pagamento, Prazos e Políticas:\n${company.policies}`
    );
  if (company.faq)
    sections.push(`- Perguntas e Respostas Frequentes (FAQ):\n${company.faq}`);
  if (company.contactInfo)
    sections.push(
      `- Canais de Contato e Atendente Humano:\n${company.contactInfo}`
    );
  if (company.toneOfVoice)
    sections.push(`- Tom de Voz Desejado: ${company.toneOfVoice}`);
  if (company.aiInstructions)
    sections.push(
      `- Orientações Especiais para a IA:\n${company.aiInstructions}`
    );

  return `
[BASE DE CONHECIMENTO OFICIAL DA EMPRESA - USE ESTAS INFORMAÇÕES EXATAS PARA RESPONDER O CLIENTE COM PRECISÃO]:
${sections.join('\n\n')}
`;
}

export async function executeMatchedRuleAction(params: {
  matchedRule: any;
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

  if (matchedRule.autoTags?.length > 0) {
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
    try {
      await (prisma.contact as any).upsert({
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
      logger.info('[Chatbot] Opt-out via regra registrado', {
        phone,
        trigger: matchedRule.trigger,
      });
    } catch (optErr: any) {
      logger.error('[Chatbot] Erro ao registrar opt-out via regra', {
        phone,
        error: optErr?.message,
      });
    }
  }

  if (matchedRule.response?.trim()) {
    if (matchedRule.imageUrl) {
      try {
        await evolutionApi.sendMediaMessage(
          instanceName,
          phone,
          matchedRule.imageUrl,
          'image',
          matchedRule.response
        );
      } catch (mediaErr: any) {
        logger.error(
          `[ChatbotMedia] Falha ao enviar a imagem da regra '${matchedRule.trigger}' para ${phone} — enviando a resposta só em texto`,
          mediaErr
        );
        await evolutionApi.sendTextMessage(
          instanceName,
          phone,
          matchedRule.response
        );
      }
    } else {
      await evolutionApi.sendTextMessage(
        instanceName,
        phone,
        matchedRule.response
      );
    }
  }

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
