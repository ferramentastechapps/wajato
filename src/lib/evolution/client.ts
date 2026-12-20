import axios from 'axios';
import { logger } from '../logger';
import { sentMessagesCache } from '../sent-messages-cache';
import { recordChatMessage } from '../chat-store';
import {
  asEvolutionError,
  readAxiosStatus,
  toEvolutionErrorMeta,
  type EvolutionErrorResponseData,
} from './types';

const EVOLUTION_API_URL =
  process.env.EVOLUTION_API_URL || 'http://localhost:8080';
const EVOLUTION_NODE_URL =
  process.env.EVOLUTION_NODE_URL || 'http://localhost:8082';
export const EVOLUTION_API_KEY = process.env.EVOLUTION_API_KEY;
if (!EVOLUTION_API_KEY) {
  throw new Error('EVOLUTION_API_KEY não configurado no .env');
}

export const evolutionClient = axios.create({
  baseURL: EVOLUTION_API_URL,
  headers: {
    'Content-Type': 'application/json',
    apikey: EVOLUTION_API_KEY,
  },
});

export const evolutionNodeClient = axios.create({
  baseURL: EVOLUTION_NODE_URL,
  headers: {
    'Content-Type': 'application/json',
    apikey: EVOLUTION_API_KEY,
  },
});

export interface CreateInstanceResponse {
  instance: {
    instanceName: string;
    status: string;
  };
  hash?: {
    apikey: string;
  };
  qrcode?: {
    base64?: string;
    pairingCode?: string;
    code?: string;
  };
  pairingCode?: string;
}

export interface GroupParticipant {
  id: string;
  admin: 'admin' | 'superadmin' | null;
  phoneNumber?: string;
  name?: string;
}

export interface WhatsAppGroup {
  id: string;
  subject: string;
  subjectOwner?: string;
  creation?: number;
  desc?: string;
  participants: GroupParticipant[];
  size?: number;
}

export interface ConnectionStateResponse {
  instance: {
    instanceName: string;
    state: 'open' | 'connecting' | 'close';
  };
}

function asRecord(val: unknown): Record<string, unknown> | null {
  if (!val || typeof val !== 'object') return null;
  return val as Record<string, unknown>;
}

function readIdCandidate(obj: Record<string, unknown> | null): string | null {
  if (!obj) return null;
  const keyObj = asRecord(obj.key);
  const infoObj = asRecord(obj.Info);
  const candidates = [
    obj.id,
    obj.ID,
    obj.messageId,
    obj.MessageId,
    obj.MessageID,
    keyObj?.id,
    infoObj?.ID,
    infoObj?.id,
  ];
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim()) return c;
  }
  return null;
}

/**
 * Extrai o ID da mensagem no WhatsApp da resposta de envio da Evolution.
 * - Evolution Node (Baileys): { key: { id } } ou { id }
 * - Evolution Go (whatsmeow): { data: { Info: { ID } } } (corpo completo da
 *   resposta) ou { Info: { ID } } (quando o chamador já desceu um nível)
 */
export function extractSentMessageId(data: unknown): string | null {
  const first = Array.isArray(data) ? data[0] : data;
  const obj = asRecord(first);
  if (!obj) return null;
  const top = readIdCandidate(obj);
  if (top) return top;
  return readIdCandidate(asRecord(obj.data));
}

export async function registerSentMessage(data: unknown) {
  try {
    if (!data) return;
    const messages = Array.isArray(data) ? data : [data];
    for (const m of messages) {
      const id = extractSentMessageId(m);
      if (id) {
        await sentMessagesCache.add(id);
      }
    }
  } catch (err: unknown) {
    logger.error(
      '[Evolution API] Erro ao registrar mensagem enviada',
      toEvolutionErrorMeta(err)
    );
  }
}

/**
 * Registra um texto enviado no histórico local de conversas (ChatMessage),
 * para a tela de Conversas exibir a conversa mesmo quando a Evolution não
 * devolve o histórico da instância.
 */
export async function recordSentChatMessage(
  instanceName: string,
  formattedPhone: string,
  text: string,
  data: unknown
) {
  const first = Array.isArray(data) ? data[0] : data;
  const messageId = extractSentMessageId(first);
  logger.info('[recordSentChatMessage] Gravando mensagem enviada', {
    instanceName,
    phone: formattedPhone,
    messageId,
    textLength: text.length,
  });
  await recordChatMessage({
    instanceName,
    remoteJid: `${formattedPhone}@s.whatsapp.net`,
    phone: formattedPhone,
    fromMe: true,
    body: text,
    messageId,
  });
}

export async function recordSentMediaChatMessage(params: {
  instanceName: string;
  formattedPhone: string;
  text: string;
  data: unknown;
  mediaUrl: string;
  mediaType: string;
  mimeType?: string;
  fileName?: string;
}) {
  const first = Array.isArray(params.data) ? params.data[0] : params.data;
  const messageId = extractSentMessageId(first);
  await recordChatMessage({
    instanceName: params.instanceName,
    remoteJid: params.formattedPhone.includes('@')
      ? params.formattedPhone
      : `${params.formattedPhone}@s.whatsapp.net`,
    phone: params.formattedPhone.includes('@') ? null : params.formattedPhone,
    fromMe: true,
    body: params.text,
    mediaUrl: params.mediaUrl,
    mediaType: params.mediaType,
    mimeType: params.mimeType || null,
    fileName: params.fileName || null,
    messageId,
  });
}

function formatMessageValue(val: unknown): string | null {
  if (Array.isArray(val) && val.length > 0) {
    const joined = val.filter(Boolean).join(', ');
    return joined || null;
  }
  if (typeof val === 'string' && val.trim()) {
    return val.trim();
  }
  return null;
}

function extractMessageFromData(
  data: EvolutionErrorResponseData
): string | null {
  return (
    formatMessageValue(data.response?.message) ??
    formatMessageValue(data.message) ??
    formatMessageValue(data.error)
  );
}

/**
 * Extrai a mensagem de erro real retornada pela Evolution API (mesmo aninhada em response.message)
 */
export function extractEvolutionError(
  error: unknown,
  defaultMsg: string
): string {
  const axiosLike = asEvolutionError(error);
  const data = axiosLike?.response?.data;
  if (!data) return axiosLike?.message || defaultMsg;
  return extractMessageFromData(data) ?? axiosLike?.message ?? defaultMsg;
}

/**
 * Calcula delay proporcional ao tamanho da mensagem para simular digitação humana (60ms/char, 1-8s)
 */
export function computeTypingDelay(text: string): number {
  return Math.min(8000, Math.max(1000, text.length * 60));
}

/**
 * Gera um token determinístico para a instância no Evolution Go
 */
export function getInstanceToken(instanceName: string): string {
  const safeName = String(instanceName || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  return `wajato_token_${safeName}`;
}

/**
 * Formata o número do telefone para o padrão do WhatsApp (sem caracteres especiais)
 * Garante o DDI (55 para Brasil). Retorna intacto se contiver '@'.
 */
export function formatPhone(phone: string): string {
  if (phone.includes('@')) {
    return phone;
  }
  let cleaned = phone.replace(/\D/g, '');
  if (cleaned.startsWith('55')) {
    return cleaned;
  }
  if (cleaned.length === 10 || cleaned.length === 11) {
    cleaned = '55' + cleaned;
  }
  return cleaned;
}

export function resolvePublicMediaUrl(mediaUrl: string): string {
  if (!mediaUrl.startsWith('/')) return mediaUrl;
  const baseUrl = (
    process.env.NEXT_PUBLIC_APP_URL || 'https://wajato.ftech-apps.com.br'
  ).replace(/\/$/, '');
  return `${baseUrl}${mediaUrl}`;
}

/**
 * Função utilitária para fazer parse da URL do proxy no formato esperado pela Evolution API v2
 */
export function parseProxyUrl(proxyUrl: string) {
  try {
    const url = new URL(proxyUrl);
    const protocol = url.protocol.replace(':', '');
    const host = url.hostname;
    const port = String(url.port || '80');
    const username = url.username
      ? decodeURIComponent(url.username)
      : undefined;
    const password = url.password
      ? decodeURIComponent(url.password)
      : undefined;

    return {
      enabled: true,
      host,
      port,
      protocol,
      username,
      password,
    };
  } catch (error: unknown) {
    logger.error('Erro ao fazer parse da URL do proxy', {
      proxyUrl,
      ...toEvolutionErrorMeta(error),
    });
    return null;
  }
}

function isNotRegisteredError(err: unknown): boolean {
  const status = readAxiosStatus(err);
  if (status === 404) return false;
  const msg = extractEvolutionError(err, '').toLowerCase();
  return (
    msg.includes('not registered on whatsapp') ||
    msg.includes('not on whatsapp')
  );
}

/**
 * Envia POST ao Evolution Go preservando o número exato (`formatJid: false`)
 * para não remover o 9º dígito de DDDs fora de SP, com fallback para
 * `formatJid: true` caso a conta exista apenas no formato legado sem o 9.
 */
export async function postEvolutionGoWithJidFallback<T>(
  endpoint: string,
  payload: Record<string, unknown> & { number: string },
  token: string
): Promise<T> {
  const headers = { apikey: token };
  try {
    const res = await evolutionClient.post<T>(
      endpoint,
      { ...payload, formatJid: false },
      { headers }
    );
    return res.data;
  } catch (err: unknown) {
    if (!isNotRegisteredError(err)) {
      throw err;
    }
    const fallbackRes = await evolutionClient.post<T>(
      endpoint,
      { ...payload, formatJid: true },
      { headers }
    );
    return fallbackRes.data;
  }
}
