export interface EvolutionErrorResponseData {
  message?: string | string[];
  error?: string;
  response?: {
    message?: string | string[];
  };
}

export interface EvolutionAxiosErrorLike {
  response?: {
    status?: number;
    data?: EvolutionErrorResponseData;
  };
  message?: string;
}

export interface EvolutionApiResponse {
  id?: string;
  key?: {
    id?: string;
    remoteJid?: string;
    fromMe?: boolean;
  };
  Info?: {
    ID?: string;
    id?: string;
  };
  data?: {
    id?: string;
    key?: { id?: string };
    Info?: { ID?: string; id?: string };
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export interface EvolutionInstanceSummary {
  id?: string;
  name?: string;
  instanceName?: string;
  instance?: {
    instanceName?: string;
    owner?: string;
    profileName?: string;
    profilePicUrl?: string;
    status?: string;
  };
  connectionStatus?: string;
  status?: string;
  ownerJid?: string | null;
  profileName?: string | null;
  profilePicUrl?: string | null;
  qrcode?: { base64?: string; pairingCode?: string; code?: string };
  token?: string;
  _count?: { Message: number; Contact: number; Chat: number };
  raw?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface EvolutionGroupSummary {
  id?: string;
  subject?: string;
  size?: number;
  [key: string]: unknown;
}

export interface EvolutionChatSummary {
  id?: string;
  remoteJid?: string;
  jid?: string;
  name?: string;
  pushName?: string;
  unreadCount?: number;
  lastMessage?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface EvolutionMessageRecord {
  id?: string;
  key?: {
    id?: string;
    remoteJid?: string;
    remoteJidAlt?: string;
    fromMe?: boolean;
    participant?: string;
    participantAlt?: string;
  };
  pushName?: string;
  messageTimestamp?: number;
  messageType?: string;
  message?: Record<string, unknown> & {
    conversation?: string;
    extendedTextMessage?: { text?: string };
    imageMessage?: { caption?: string };
    videoMessage?: { caption?: string };
  };
  [key: string]: unknown;
}

export interface EvolutionMediaBase64 {
  base64?: string;
  mimetype?: string;
  [key: string]: unknown;
}

export function asEvolutionError(err: unknown): EvolutionAxiosErrorLike | null {
  if (!err || typeof err !== 'object') return null;
  return err as EvolutionAxiosErrorLike;
}

export function readAxiosStatus(err: unknown): number | undefined {
  return asEvolutionError(err)?.response?.status;
}

export function toLogMeta(err: unknown): Record<string, unknown> {
  const axiosLike = asEvolutionError(err);
  if (axiosLike?.response?.data !== undefined) {
    return {
      status: axiosLike.response.status,
      data: axiosLike.response.data,
      message: axiosLike.message,
    };
  }
  if (err instanceof Error) return { error: err.message, stack: err.stack };
  return { error: String(err) };
}

export function toEvolutionErrorMeta(
  err: unknown
): Error | Record<string, unknown> {
  const axiosLike = asEvolutionError(err);
  if (axiosLike?.response?.data !== undefined) {
    return toLogMeta(err);
  }
  if (err instanceof Error) return err;
  return { error: String(err) };
}
