import { logger } from './logger';

export interface PanelLinkTrial {
  panel: 'Painel Plus' | 'SmartPlay';
  server?: string;
  serverCode?: string;
  hideDns?: boolean;
  username: string;
  password: string;
  dns?: string;
  packageName?: string;
  expiresAt?: string;
  expiresAtFormatted?: string;
  payUrl?: string;
  reply: string;
}

const PANEL_TIMEOUT_MS = 20000;

export interface TrialPanelConfig {
  plusUrl?: string;
  /** Código do servidor exibido no lugar do DNS (apps tipo Zuxo). Padrão: slim */
  serverCode?: string;
  smartplayBase?: string;
  smartplayServers?: Array<{
    name: string;
    packages: Partial<Record<SmartPackageKind, string>>;
  }>;
}

export function parseTrialPanelConfig(
  raw?: string | null
): TrialPanelConfig | null {
  if (!raw || !raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed as TrialPanelConfig;
  } catch {
    return null;
  }
}

type SmartPackageKind =
  | 'completo'
  | 'android'
  | 'ios'
  | 'pc'
  | 'tvbox'
  | 'unitv'
  | 'lotus'
  | 'classeplay'
  | 'rxpurple'
  | 'xciptv'
  | 'zink'
  | 'thunder'
  | 'titan'
  | 'marksman'
  | 'panic';

const PLUS_ROUTE_KEYWORDS = [
  'zuxo',
  'ibo',
  'slim',
  'smarters',
  'media station',
  'msx',
  'navegador',
  'browser',
  'portal',
  'slimweb',
];

function isPlusRoute(deviceInput: string): boolean {
  const clean = deviceInput.toLowerCase();
  return PLUS_ROUTE_KEYWORDS.some((kw) => clean.includes(kw));
}

const SMART_INPUT_MATCHERS: Array<[string[], SmartPackageKind[]]> = [
  [['xciptv'], ['xciptv']],
  [['lótus', 'lotus'], ['lotus']],
  [['classe'], ['classeplay']],
  [['purple'], ['rxpurple']],
  [['zink'], ['zink', 'android']],
  [['thunder'], ['thunder', 'classeplay', 'lotus', 'rxpurple']],
  [['titan'], ['titan', 'classeplay', 'lotus', 'rxpurple']],
  [['marksman'], ['marksman', 'completo']],
  [
    ['panic', 'cactus'],
    ['panic', 'completo'],
  ],
];

const SMART_DEVICE_KEY_MAP: Record<string, SmartPackageKind[]> = {
  unitv: ['unitv'],
  ios: ['ios'],
  pc: ['pc'],
  firestick: ['xciptv'],
  roku: ['classeplay', 'lotus', 'rxpurple'],
  samsung: ['classeplay', 'lotus'],
  lg: ['lotus'],
};

function resolveSmartKinds(
  deviceInput: string,
  deviceKey: string
): SmartPackageKind[] {
  const clean = deviceInput.toLowerCase();
  const matched = SMART_INPUT_MATCHERS.find(([terms]) =>
    terms.some((t) => clean.includes(t))
  );
  if (matched) return matched[1];

  if (deviceKey === 'android') {
    return clean.includes('box') ? ['tvbox', 'xciptv'] : ['android'];
  }
  return SMART_DEVICE_KEY_MAP[deviceKey] ?? ['completo'];
}

interface TextItemLike {
  text?: unknown;
  message?: unknown;
  reply?: unknown;
}

function extractTextFromObject(obj: TextItemLike): string {
  const candidate = obj.text ?? obj.message ?? obj.reply;
  return typeof candidate === 'string' ? candidate.trim() : '';
}

function normalizeParts(data: unknown): string[] {
  if (!data) return [];
  if (typeof data === 'string') return data.trim() ? [data.trim()] : [];
  if (Array.isArray(data)) {
    return data
      .map((p: unknown) => {
        if (typeof p === 'string') return p.trim();
        if (p && typeof p === 'object') {
          return extractTextFromObject(p as TextItemLike);
        }
        return '';
      })
      .filter(Boolean);
  }
  if (typeof data === 'object') {
    const t = extractTextFromObject(data as TextItemLike);
    return t ? [t] : [];
  }
  return [];
}

interface PanelLinkApiPayload {
  username?: unknown;
  password?: unknown;
  dns?: unknown;
  package?: unknown;
  expiresAt?: unknown;
  expiresAtFormatted?: unknown;
  payUrl?: unknown;
  reply?: unknown;
  data?: unknown;
}

function extractReplyText(json: PanelLinkApiPayload): string {
  if (typeof json.reply === 'string' && json.reply.trim()) {
    return json.reply.trim();
  }

  const parts = normalizeParts(json.data);
  if (parts.length) return parts.join('\n\n');

  const lines = [
    '✅ *Seu Teste Grátis está liberado!*',
    '',
    `👤 *Usuário:* \`${String(json.username || '')}\``,
    `🔑 *Senha:* \`${String(json.password || '')}\``,
  ];
  if (typeof json.dns === 'string' && json.dns) {
    lines.push(`🌐 *URL / DNS:* \`${json.dns}\``);
  }
  if (typeof json.expiresAtFormatted === 'string' && json.expiresAtFormatted) {
    lines.push(`⏳ *Válido até:* ${json.expiresAtFormatted}`);
  }
  lines.push(
    '',
    'Coloque esses dados no aplicativo que você abriu. Se tiver qualquer dúvida, é só me chamar aqui!'
  );
  return lines.join('\n');
}

function asOptionalString(v: unknown): string | undefined {
  return typeof v === 'string' && v.length > 0 ? v : undefined;
}

async function generateFromLink(
  url: string
): Promise<Omit<PanelLinkTrial, 'panel' | 'server'> | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), PANEL_TIMEOUT_MS);
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      logger.warn('[Panel Links] Link respondeu sem sucesso', {
        url,
        status: res.status,
      });
      return null;
    }

    const json = (await res
      .json()
      .catch(() => null)) as PanelLinkApiPayload | null;
    if (!json?.username || !json?.password) {
      logger.warn('[Panel Links] Resposta do link sem login', { url });
      return null;
    }

    return {
      username: String(json.username),
      password: String(json.password),
      dns: asOptionalString(json.dns),
      packageName: asOptionalString(json.package),
      expiresAt: asOptionalString(json.expiresAt),
      expiresAtFormatted: asOptionalString(json.expiresAtFormatted),
      payUrl: asOptionalString(json.payUrl),
      reply: extractReplyText(json),
    };
  } catch (error: unknown) {
    logger.error(
      '[Panel Links] Falha ao gerar teste pelo link',
      error instanceof Error ? error : { error: String(error) }
    );
    return null;
  }
}

function formatExpiry(trial: {
  expiresAt?: string;
  expiresAtFormatted?: string;
}): string | null {
  if (trial.expiresAtFormatted) return trial.expiresAtFormatted;
  if (!trial.expiresAt) return null;
  const d = new Date(trial.expiresAt);
  if (Number.isNaN(d.getTime())) return trial.expiresAt;
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return trial.expiresAt;
  }
}

function composeTrialMessage(
  trial: {
    username: string;
    password: string;
    dns?: string;
    expiresAt?: string;
    expiresAtFormatted?: string;
    payUrl?: string;
  },
  hideDns = false,
  serverCode?: string
): string {
  const expiry = formatExpiry(trial);
  const lines = ['✅ *Seu teste grátis está liberado!*'];
  if (expiry) lines.push(`🗓️ *Vencimento:* ${expiry}`);
  lines.push(
    '',
    hideDns
      ? '*Preencha o ZUXO Player conforme abaixo:*'
      : '*Preencha o aplicativo conforme abaixo:*'
  );
  if (hideDns && serverCode) lines.push(`*Código:* ${serverCode}`);
  if (trial.dns && !hideDns) lines.push(`*URL / DNS:* ${trial.dns}`);
  lines.push(`*Usuário:* ${trial.username}`, `*Senha:* ${trial.password}`);
  if (trial.payUrl) {
    lines.push(
      '',
      '💳 *Renovar o Plano:*',
      '_Liberação Automática_',
      trial.payUrl
    );
  }
  return lines.join('\n');
}

export async function createTrialViaPanelLinks(
  deviceInput: string,
  deviceKey: string,
  panelConfig?: TrialPanelConfig | null
): Promise<PanelLinkTrial | null> {
  if (!panelConfig) return null;

  const hideDns = /(zuxo|msx|media\s*station)/i.test(deviceInput);
  const serverCode = panelConfig.serverCode || 'slim';

  if (isPlusRoute(deviceInput)) {
    if (!panelConfig.plusUrl) return null;
    const trial = await generateFromLink(panelConfig.plusUrl);
    return trial
      ? {
          ...trial,
          panel: 'Painel Plus',
          serverCode: hideDns ? serverCode : undefined,
          hideDns,
          reply: composeTrialMessage(trial, hideDns, serverCode),
        }
      : null;
  }

  const base = panelConfig.smartplayBase;
  const servers = panelConfig.smartplayServers || [];
  if (!base || !servers.length) return null;

  const kinds = resolveSmartKinds(deviceInput, deviceKey);
  for (const server of servers) {
    const token =
      kinds.map((k) => server.packages[k]).find(Boolean) ||
      server.packages.completo;
    if (!token) continue;

    const trial = await generateFromLink(`${base}/${token}`);
    if (trial) {
      return {
        ...trial,
        panel: 'SmartPlay',
        server: server.name,
        serverCode: hideDns ? serverCode : undefined,
        hideDns,
        reply: composeTrialMessage(trial, hideDns, serverCode),
      };
    }
  }

  return null;
}
