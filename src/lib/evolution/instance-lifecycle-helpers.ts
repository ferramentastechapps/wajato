import {
  evolutionClient,
  formatPhone,
  getInstanceToken,
  parseProxyUrl,
  type CreateInstanceResponse,
} from './client';
import type { EvolutionInstanceSummary } from './types';

export interface EvolutionGoRawInstance {
  id?: string;
  name?: string;
  connected?: boolean;
  qrcode?: string;
  jid?: string;
  profilePicUrl?: string | null;
  token?: string;
  [key: string]: unknown;
}

export interface CreateInstancePayload {
  name: string;
  instanceName: string;
  token: string;
  qrcode: boolean;
  integration: string;
  number?: string;
  phone?: string;
  proxy?: {
    host: string;
    port: string;
    protocol: string;
    username?: string;
    password?: string;
  };
}

export interface RawCreateInstanceData {
  data?: {
    name?: string;
    connected?: boolean;
    qrcode?: string;
  };
  instance?: {
    instanceName?: string;
  };
  qrcode?: {
    base64?: string;
    pairingCode?: string;
    code?: string;
  };
}

export function buildCreateInstancePayload(
  instanceName: string,
  token: string,
  number?: string,
  proxyUrl?: string | null
): CreateInstancePayload {
  const payload: CreateInstancePayload = {
    name: instanceName,
    instanceName,
    token,
    qrcode: true,
    integration: 'WHATSAPP-BAILEYS',
  };
  if (number) {
    payload.number = formatPhone(number);
    payload.phone = formatPhone(number);
  }
  if (proxyUrl) {
    const parsed = parseProxyUrl(proxyUrl);
    if (parsed) {
      payload.proxy = {
        host: parsed.host,
        port: parsed.port,
        protocol: parsed.protocol,
        ...(parsed.username ? { username: parsed.username } : {}),
        ...(parsed.password ? { password: parsed.password } : {}),
      };
    }
  }
  return payload;
}

export function mapCreateInstanceResponse(
  instanceName: string,
  token: string,
  data: RawCreateInstanceData | null | undefined
): CreateInstanceResponse {
  const inner = data?.data;
  const resolvedName =
    inner?.name ?? data?.instance?.instanceName ?? instanceName;
  const status = inner?.connected ? 'connected' : 'created';
  const qrcode = inner?.qrcode ? { base64: inner.qrcode } : data?.qrcode;
  return {
    instance: { instanceName: resolvedName, status },
    hash: { apikey: token },
    qrcode,
  };
}

export function mapEvolutionGoInstance(
  inst: EvolutionGoRawInstance
): EvolutionInstanceSummary {
  const name = inst.name || '';
  const connectionStatus = inst.connected
    ? 'open'
    : inst.qrcode
      ? 'connecting'
      : 'close';
  return {
    id: inst.id || name,
    name,
    connectionStatus,
    ownerJid: inst.jid || null,
    profileName: name,
    profilePicUrl: inst.profilePicUrl || null,
    qrcode: inst.qrcode ? { base64: inst.qrcode } : undefined,
    token: inst.token || getInstanceToken(name),
    _count: { Message: 0, Contact: 0, Chat: 0 },
    raw: inst,
  };
}

export function extractValidPairingCode(
  data:
    | {
        pairingCode?: unknown;
        qrcode?: { pairingCode?: unknown };
        pairing_code?: unknown;
      }
    | null
    | undefined
): string | null {
  const rawCandidates = [
    data?.pairingCode,
    data?.qrcode?.pairingCode,
    data?.pairing_code,
  ];
  const validCode = rawCandidates.find(
    (c): c is string =>
      typeof c === 'string' &&
      c.trim().length >= 6 &&
      c.trim().length <= 12 &&
      !c.includes('+') &&
      !c.includes('/') &&
      !c.includes('@')
  );
  return validCode ? validCode.trim() : null;
}

export async function tryEnsureInstanceCreated(
  createFn: (name: string, qr: boolean) => Promise<CreateInstanceResponse>,
  instanceName: string,
  waitMs = 0
): Promise<void> {
  try {
    await createFn(instanceName, true);
    if (waitMs > 0) {
      await new Promise((r) => setTimeout(r, waitMs));
    }
  } catch {
    // Ignora erro caso já exista
  }
}

export async function readEvolutionGoStatus(
  token: string
): Promise<'CONNECTED' | 'INITIALIZING' | 'DISCONNECTED' | null> {
  try {
    const goRes = await evolutionClient.get<{
      data?: { LoggedIn?: boolean; Connected?: boolean };
    }>('/instance/status', {
      headers: { apikey: token },
    });
    const data = goRes.data?.data;
    if (!data) return null;
    if (data.LoggedIn) return 'CONNECTED';
    if (data.Connected) return 'INITIALIZING';
    return 'DISCONNECTED';
  } catch {
    return null;
  }
}
