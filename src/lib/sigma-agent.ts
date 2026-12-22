import { sigma } from './sigma';
import { prisma } from './prisma';
import { logger } from './logger';
import { createTrialViaPanelLinks, parseTrialPanelConfig } from './panel-links';
import { recordTrialSubscription } from './subscriptions';
import { advanceContactCrmStage } from './crm-pipeline';
import { buildTrialCopyButtons } from './trial-dispatch';
import {
  APP_PACKAGE_MAP,
  type SigmaPackageTarget,
  detectDeviceType,
  detectAppKey,
} from './sigma-device-map';

export { detectDeviceType, detectAppKey };

export interface SigmaActionOutcome {
  success: boolean;
  message: string;
  data?: Record<string, unknown>;
}

const TRIAL_EXEMPT_PHONES = new Set(
  (process.env.TRIAL_EXEMPT_PHONES || '5516994201706')
    .split(',')
    .map((p) => p.replace(/\D/g, ''))
    .filter(Boolean)
);

async function upsertTrialContact(params: {
  normPhone: string;
  appKey: string;
  notes: string;
  instanceName?: string | null;
}) {
  const { normPhone, appKey, notes, instanceName } = params;
  const cleanInstance = instanceName?.trim() || null;
  const contact = await prisma.contact.upsert({
    where: { phone: normPhone },
    create: {
      phone: normPhone,
      tags: ['teste-gerado', `app-${appKey}`],
      notes,
      ...(cleanInstance ? { preferredInstanceName: cleanInstance } : {}),
    },
    update: {
      tags: { push: ['teste-gerado', `app-${appKey}`] },
      notes,
    },
  });
  if (cleanInstance && !contact.preferredInstanceName) {
    await prisma.contact
      .updateMany({
        where: { id: contact.id, preferredInstanceName: null },
        data: { preferredInstanceName: cleanInstance },
      })
      .catch(() => {});
  }
  await advanceContactCrmStage({
    contactId: contact?.id,
    phone: normPhone,
    targetRole: 'TRIAL_GENERATED',
  });
  return contact;
}

async function createPanelLinkTrialOutcome(params: {
  normPhone: string;
  appKey: string;
  deviceInput: string;
  deviceKey: string;
  trialPanelConfigRaw?: string | null;
  instanceName?: string | null;
}): Promise<SigmaActionOutcome | null> {
  const {
    normPhone,
    appKey,
    deviceInput,
    deviceKey,
    trialPanelConfigRaw,
    instanceName,
  } = params;
  const linkTrial = await createTrialViaPanelLinks(
    deviceInput,
    deviceKey,
    parseTrialPanelConfig(trialPanelConfigRaw)
  );
  if (!linkTrial) return null;

  const contact = await upsertTrialContact({
    normPhone,
    appKey,
    notes: `Login ${linkTrial.panel}: ${linkTrial.username}`,
    instanceName,
  });

  await recordTrialSubscription({
    phone: normPhone,
    contactId: contact?.id,
    panel: linkTrial.panel,
    username: linkTrial.username,
    planName: linkTrial.packageName,
    connections: 1,
    expiresAt: linkTrial.expiresAt,
    payUrl: linkTrial.payUrl,
    trialInstanceName: instanceName ?? null,
  });

  logger.info('[Sigma Agent] Teste criado via link de painel', {
    phone: normPhone,
    username: linkTrial.username,
    panel: linkTrial.panel,
    server: linkTrial.server,
  });

  const copyButtons = buildTrialCopyButtons({
    serverCode: linkTrial.serverCode,
    dns: linkTrial.dns,
    hideDns: linkTrial.hideDns,
    username: linkTrial.username,
    password: linkTrial.password,
  });

  return {
    success: true,
    message: linkTrial.reply,
    data: {
      appKey,
      username: linkTrial.username,
      password: linkTrial.password,
      serverCode: linkTrial.serverCode,
      serverDns: linkTrial.dns,
      hideDns: linkTrial.hideDns,
      expiresAt: linkTrial.expiresAt,
      panel: linkTrial.panel,
      server: linkTrial.server,
      copyButtons,
    },
  };
}

async function createSigmaApiTrialOutcome(params: {
  normPhone: string;
  appKey: string;
  target: SigmaPackageTarget;
  instanceName?: string | null;
}): Promise<SigmaActionOutcome> {
  const { normPhone, appKey, target, instanceName } = params;
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  const username = `teste${normPhone.slice(-4)}${randomSuffix}`;
  const password = `${Math.floor(10000000 + Math.random() * 90000000)}`;

  const newCustomer = (await sigma.customers.create({
    username,
    password,
    server_id: target.serverId,
    package_id: target.packageId,
    connections: 1,
    notes: `Lead WhatsApp: ${normPhone} (App: ${target.label})`,
  })) as { id: string; expires_at?: string; m3u_url?: string };

  const contact = await upsertTrialContact({
    normPhone,
    appKey,
    notes: `Login Sigma: ${username}`,
    instanceName,
  });

  await recordTrialSubscription({
    phone: normPhone,
    contactId: contact?.id,
    panel: 'SmartPlay',
    username,
    planName: target.label,
    connections: 1,
    expiresAt: newCustomer.expires_at,
    payUrl: null,
    trialInstanceName: instanceName ?? null,
  });

  logger.info('[Sigma Agent] Teste criado com sucesso', {
    phone: normPhone,
    username,
  });

  const serverDns = newCustomer.m3u_url
    ? new URL(newCustomer.m3u_url).origin
    : 'http://td.ntxv8s.site';
  const serverCode = 'slim';
  const copyButtons = buildTrialCopyButtons({
    serverCode,
    username,
    password,
    hideDns: true,
  });

  const isZuxo = appKey === 'zuxo';
  const appDisplayName = isZuxo ? 'ZUXO Player' : target.appName;
  const bodyLines = [
    '✅ *Seu Teste Grátis está liberado!*',
    '',
    `*Preencha o ${appDisplayName} conforme abaixo:*`,
    `*Código:* ${serverCode}`,
    `*Usuário:* ${username}`,
    `*Senha:* ${password}`,
  ];
  if (!isZuxo) {
    bodyLines.push(
      '',
      'Coloque esses dados no aplicativo que você abriu. Se tiver qualquer dúvida, é só me chamar aqui!'
    );
  }

  return {
    success: true,
    message: bodyLines.join('\n'),
    data: {
      id: newCustomer.id,
      appKey,
      username,
      password,
      serverCode,
      serverDns,
      hideDns: true,
      expiresAt: newCustomer.expires_at,
      copyButtons,
    },
  };
}

async function hasExistingAppTrial(
  normPhone: string,
  appKey: string
): Promise<boolean> {
  if (TRIAL_EXEMPT_PHONES.has(normPhone)) return false;
  const existing = await prisma.contact.findUnique({
    where: { phone: normPhone },
  });
  return Boolean(existing?.tags?.includes(`app-${appKey}`));
}

/**
 * 1. Gerador Automático de Teste Grátis no Sigma
 */
export async function createTrialForLead(
  phone: string,
  deviceInput?: string,
  trialPanelConfigRaw?: string | null,
  options?: { force?: boolean; instanceName?: string | null }
): Promise<SigmaActionOutcome> {
  const normPhone = phone.replace(/\D/g, '');
  // Se não vier deviceInput, força Zuxo como padrão
  const finalDeviceInput =
    deviceInput && deviceInput.trim() ? deviceInput : 'zuxo';
  const deviceKey = detectDeviceType(finalDeviceInput);
  const target = APP_PACKAGE_MAP[deviceKey] || APP_PACKAGE_MAP.default;

  try {
    const appKey = detectAppKey(finalDeviceInput, deviceKey);
    if (!options?.force && (await hasExistingAppTrial(normPhone, appKey))) {
      return {
        success: false,
        message:
          'Você já gerou um teste grátis neste aplicativo. Ofereça outro aplicativo da lista para a pessoa testar.',
        data: { alreadyExists: true, appKey },
      };
    }

    const linkOutcome = await createPanelLinkTrialOutcome({
      normPhone,
      appKey,
      deviceInput: finalDeviceInput,
      deviceKey,
      trialPanelConfigRaw,
      instanceName: options?.instanceName ?? null,
    });
    if (linkOutcome) return linkOutcome;

    return await createSigmaApiTrialOutcome({
      normPhone,
      appKey,
      target,
      instanceName: options?.instanceName ?? null,
    });
  } catch (error: unknown) {
    logger.error(
      '[Sigma Agent] Erro ao criar teste no Sigma',
      error instanceof Error ? error : { error: String(error) }
    );
    return {
      success: false,
      message:
        'Não foi possível gerar seu teste agora no sistema. Um de nossos atendentes irá te enviar manualmente em instantes.',
    };
  }
}

/**
 * 2. Consultar Vencimento e Status de Cliente
 */
export async function checkCustomerExpiry(
  phone: string
): Promise<SigmaActionOutcome> {
  const normPhone = phone.replace(/\D/g, '');
  try {
    const searchNumber = normPhone.slice(-6);
    const list = await sigma.customers.list({
      username: searchNumber,
      per_page: 5,
    });

    const customer = list.data?.find(
      (c) => c.notes?.includes(normPhone) || c.username.includes(searchNumber)
    );
    if (!customer) {
      return {
        success: false,
        message:
          'Não encontrei uma assinatura ativa com o seu número de WhatsApp cadastrado. Me informe seu nome de usuário da assinatura para eu consultar?',
      };
    }

    const expiry = new Date(customer.expires_at);
    const formattedExpiry = expiry.toLocaleDateString('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });

    const isExpired = expiry.getTime() < Date.now();

    return {
      success: true,
      message: isExpired
        ? `⚠️ Seu acesso (*${customer.username}*) venceu no dia *${formattedExpiry}*. Deseja que eu gere o Pix de renovação para reativar seu sinal agora?`
        : `📅 O seu acesso (*${customer.username}*) está ativo e vence no dia *${formattedExpiry}*. Se precisar de algo ou quiser renovar antecipado, estou à disposição!`,
      data: {
        username: customer.username,
        expiresAt: customer.expires_at,
        status: customer.status,
      },
    };
  } catch (error: unknown) {
    logger.error(
      '[Sigma Agent] Erro ao consultar cliente no Sigma',
      error instanceof Error ? error : { error: String(error) }
    );
    return {
      success: false,
      message:
        'Não consegui consultar seu vencimento no sistema agora. Me informe seu usuário ou aguarde um momento.',
    };
  }
}

/**
 * 3. Ressincronizar Conexão / Linha (Suporte Técnico)
 */
export async function resyncCustomer(
  phone: string
): Promise<SigmaActionOutcome> {
  const normPhone = phone.replace(/\D/g, '');
  try {
    const searchNumber = normPhone.slice(-6);
    const list = await sigma.customers.list({
      username: searchNumber,
      per_page: 5,
    });

    const customer = list.data?.find(
      (c) => c.notes?.includes(normPhone) || c.username.includes(searchNumber)
    );
    if (!customer) {
      return {
        success: false,
        message:
          'Não localizei seu cadastro pelo número. Me passe seu usuário de login para eu reiniciar sua linha no servidor.',
      };
    }

    await sigma.customers.resync(customer.id);
    logger.info('[Sigma Agent] Linha ressincronizada', {
      phone: normPhone,
      username: customer.username,
    });

    return {
      success: true,
      message: `🔄 *Sua conexão foi ressincronizada com sucesso!*

Reinicie o aplicativo na sua TV ou aparelho e teste novamente. A rota foi atualizada para garantir estabilidade máxima.`,
    };
  } catch (error: unknown) {
    logger.error(
      '[Sigma Agent] Erro ao ressincronizar no Sigma',
      error instanceof Error ? error : { error: String(error) }
    );
    return {
      success: false,
      message:
        'Não consegui ressincronizar automaticamente seu login agora. Por favor, reinicie seu aplicativo ou modem por 1 minuto.',
    };
  }
}
