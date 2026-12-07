import { sigma } from './sigma';
import { prisma } from './prisma';
import { logger } from './logger';
import { createTrialViaPanelLinks, parseTrialPanelConfig } from './panel-links';
import { recordTrialSubscription } from './subscriptions';
import {
  APP_PACKAGE_MAP,
  detectDeviceType,
  detectAppKey,
} from './sigma-device-map';

export { detectDeviceType, detectAppKey };

export interface SigmaActionOutcome {
  success: boolean;
  message: string;
  data?: Record<string, unknown>;
}

// Números isentos do bloqueio de teste duplicado (ex.: o número do dono, para testar o agente)
// Configurável via env TRIAL_EXEMPT_PHONES (separados por vírgula); padrão: número pessoal do dono
const TRIAL_EXEMPT_PHONES = new Set(
  (process.env.TRIAL_EXEMPT_PHONES || '5516994201706')
    .split(',')
    .map((p) => p.replace(/\D/g, ''))
    .filter(Boolean)
);

/**
 * 1. Gerador Automático de Teste Grátis no Sigma
 */
export async function createTrialForLead(
  phone: string,
  deviceInput?: string,
  trialPanelConfigRaw?: string | null
): Promise<SigmaActionOutcome> {
  const normPhone = phone.replace(/\D/g, '');
  const deviceKey = detectDeviceType(deviceInput || '');
  const target = APP_PACKAGE_MAP[deviceKey] || APP_PACKAGE_MAP.default;

  try {
    // Evita duplicar o teste NO MESMO aplicativo (números isentos nunca
    // bloqueiam): já testou este app → bloqueia; outro app da lista, libera
    const appKey = detectAppKey(deviceInput || '', deviceKey);
    const existing = await (prisma.contact as any).findUnique({
      where: { phone: normPhone },
    });
    if (
      !TRIAL_EXEMPT_PHONES.has(normPhone) &&
      existing?.tags?.includes(`app-${appKey}`)
    ) {
      return {
        success: false,
        message:
          'Você já gerou um teste grátis neste aplicativo. Ofereça outro aplicativo da lista para a pessoa testar.',
      };
    }

    // Primeiro tenta gerar pelos links dos painéis DA EMPRESA (Painel Plus /
    // SmartPlay da config dela); se ela não tiver links ou nenhum gerar, cai
    // para a API do Sigma mais abaixo (reserva)
    const linkTrial = await createTrialViaPanelLinks(
      deviceInput || '',
      deviceKey,
      parseTrialPanelConfig(trialPanelConfigRaw)
    );
    if (linkTrial) {
      // Registra tag no contato local (mesmo registro do fluxo do Sigma)
      const contact = await (prisma.contact as any).upsert({
        where: { phone: normPhone },
        create: {
          phone: normPhone,
          tags: ['teste-gerado', `app-${appKey}`],
          notes: `Login ${linkTrial.panel}: ${linkTrial.username}`,
        },
        update: {
          tags: { push: ['teste-gerado', `app-${appKey}`] },
          notes: `Login ${linkTrial.panel}: ${linkTrial.username}`,
        },
      });

      // Auto-registro do teste como assinatura (status 'trial' — nunca é avisado)
      await recordTrialSubscription({
        phone: normPhone,
        contactId: contact?.id,
        panel: linkTrial.panel,
        username: linkTrial.username,
        planName: linkTrial.packageName,
        connections: 1,
        expiresAt: linkTrial.expiresAt,
        payUrl: linkTrial.payUrl,
      });

      logger.info('[Sigma Agent] Teste criado via link de painel', {
        phone: normPhone,
        username: linkTrial.username,
        panel: linkTrial.panel,
        server: linkTrial.server,
      });

      return {
        success: true,
        // Mensagem curta montada em panel-links (dados do teste + link de
        // renovação) — o texto pronto do painel NÃO vai ao cliente.
        message: linkTrial.reply,
        data: {
          username: linkTrial.username,
          password: linkTrial.password,
          serverDns: linkTrial.dns,
          expiresAt: linkTrial.expiresAt,
          panel: linkTrial.panel,
          server: linkTrial.server,
        },
      };
    }

    // Cria cliente de teste no Sigma (senha com mínimo 8 caracteres exigido pela API)
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const username = `teste${normPhone.slice(-4)}${randomSuffix}`;
    const password = `${Math.floor(10000000 + Math.random() * 90000000)}`;

    const newCustomer = await sigma.customers.create({
      username,
      password,
      server_id: target.serverId,
      package_id: target.packageId,
      connections: 1,
      notes: `Lead WhatsApp: ${normPhone} (App: ${target.label})`,
    });

    // Registra tag no contato local
    const contact = await (prisma.contact as any).upsert({
      where: { phone: normPhone },
      create: {
        phone: normPhone,
        tags: ['teste-gerado', `app-${appKey}`],
        notes: `Login Sigma: ${username}`,
      },
      update: {
        tags: { push: ['teste-gerado', `app-${appKey}`] },
        notes: `Login Sigma: ${username}`,
      },
    });

    // Auto-registro do teste como assinatura (status 'trial' — nunca é avisado)
    await recordTrialSubscription({
      phone: normPhone,
      contactId: contact?.id,
      panel: 'SmartPlay',
      username,
      planName: target.label,
      connections: 1,
      expiresAt: newCustomer.expires_at,
      payUrl: null,
    });

    logger.info('[Sigma Agent] Teste criado com sucesso', {
      phone: normPhone,
      username,
    });

    const serverDns = (newCustomer as any).m3u_url
      ? new URL((newCustomer as any).m3u_url).origin
      : 'http://td.ntxv8s.site';

    return {
      success: true,
      message: `✅ *Seu Teste Grátis está liberado!*

📱 *Aplicativo:* ${target.label}
👤 *Usuário:* \`${username}\`
🔑 *Senha:* \`${password}\`
${/zuxo/i.test(deviceInput || '') ? '' : `🌐 *URL / DNS:* \`${serverDns}\`\n`}
Coloque esses dados no aplicativo que você abriu. Se tiver qualquer dúvida, é só me chamar aqui!`,
      data: {
        id: newCustomer.id,
        username,
        password,
        serverDns,
        expiresAt: newCustomer.expires_at,
      },
    };
  } catch (error: any) {
    logger.error('[Sigma Agent] Erro ao criar teste no Sigma', error);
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
    // Busca cliente no Sigma com busca parcial pelo final do número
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
  } catch (error: any) {
    logger.error('[Sigma Agent] Erro ao consultar cliente no Sigma', error);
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
  } catch (error: any) {
    logger.error('[Sigma Agent] Erro ao ressincronizar no Sigma', error);
    return {
      success: false,
      message:
        'Não consegui ressincronizar automaticamente seu login agora. Por favor, reinicie seu aplicativo ou modem por 1 minuto.',
    };
  }
}
