export interface WebhookMessageKey {
  id?: string;
  remoteJid?: string;
  remoteJidAlt?: string;
  participant?: string;
  participantAlt?: string;
  fromMe?: boolean;
}

export interface WebhookMessageInfo {
  ID?: string;
  id?: string;
  Chat?: string;
  Sender?: string;
  SenderAlt?: string;
  PushName?: string;
  pushName?: string;
  Timestamp?: number | string;
  IsFromMe?: boolean;
  fromMe?: boolean;
}

export interface WebhookMessageContent {
  conversation?: string;
  extendedTextMessage?: { text?: string };
  imageMessage?: { caption?: string };
  videoMessage?: { caption?: string };
  audioMessage?: Record<string, unknown>;
  stickerMessage?: Record<string, unknown>;
  documentMessage?: Record<string, unknown>;
  reactionMessage?: { text?: string };
}

export interface WebhookMessageData {
  id?: string;
  fromMe?: boolean;
  remoteJid?: string;
  from?: string;
  pushName?: string;
  notifyName?: string;
  text?: string;
  body?: string;
  status?: string | number;
  messageTimestamp?: number | string;
  key?: WebhookMessageKey;
  Info?: WebhookMessageInfo;
  info?: WebhookMessageInfo;
  Message?: WebhookMessageContent | string;
  message?: WebhookMessageContent | string;
  [key: string]: unknown;
}

export interface WebhookPayload {
  event?: string;
  instance?: string;
  instanceName?: string;
  instanceId?: string;
  name?: string;
  state?: string;
  pushName?: string;
  data?: WebhookPayloadData;
  [key: string]: unknown;
}

export interface WebhookPayloadData extends WebhookMessageData {
  instance?: string;
  instanceName?: string;
  name?: string;
  state?: string;
  Type?: string;
  type?: string;
  jid?: string;
  ownerJid?: string;
  profileName?: string;
  profilePicUrl?: string;
  me?: { id?: string; jid?: string; name?: string };
  messages?: WebhookMessageData[];
  message?: WebhookMessageContent & {
    key?: WebhookMessageKey;
    status?: string | number;
  };
  [key: string]: unknown;
}

// Alias para compatibilidade com código existente
export type EvolutionWebhookPayload = WebhookPayload;

export function firstNonEmpty(
  candidates: Array<string | null | undefined>
): string | null {
  for (const c of candidates) {
    if (typeof c === 'string' && c.length > 0) return c;
  }
  return null;
}

export function toWebhookErrMeta(
  err: unknown
): Error | Record<string, unknown> {
  if (err instanceof Error) return err;
  return { error: String(err) };
}
