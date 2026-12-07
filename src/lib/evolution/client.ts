import axios from 'axios';
import { sentMessagesCache } from '../sent-messages-cache';
import { recordChatMessage } from '../chat-store';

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
  id: string; // JID ex: "5511999998888@s.whatsapp.net"
  admin: 'admin' | 'superadmin' | null;
  phoneNumber?: string;
  name?: string;
}

export interface WhatsAppGroup {
  id: string; // JID ex: "120363...@g.us"
  subject: string; // Nome do grupo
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

/**
 * Extrai o ID da mensagem no WhatsApp da resposta de envio da Evolution.
 * - Evolution Node (Baileys): { key: { id } } ou { id }
 * - Evolution Go (whatsmeow): { data: { Info: { ID } } } (corpo completo da
 *   resposta) ou { Info: { ID } } (quando o chamador já desceu um nível)
 */
export function extractSentMessageId(data: any): string | null {
  const first = Array.isArray(data) ? data[0] : data;
  if (!first || typeof first !== 'object') return null;
  const id =
    first?.key?.id ||
    first?.id ||
    first?.data?.Info?.ID ||
    first?.data?.Info?.id ||
    first?.Info?.ID ||
    first?.Info?.id ||
    first?.data?.key?.id ||
    first?.data?.id ||
    null;
  return typeof id === 'string' && id.trim() ? id : null;
}

export async function registerSentMessage(data: any) {
  try {
    if (!data) return;
    const messages = Array.isArray(data) ? data : [data];
    for (const m of messages) {
      const id = extractSentMessageId(m);
      if (id) {
        await sentMessagesCache.add(id);
      }
    }
  } catch (err) {
    console.error('[Evolution API] Erro ao registrar mensagem enviada:', err);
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
  data: any
) {
  const first = Array.isArray(data) ? data[0] : data;
  await recordChatMessage({
    instanceName,
    remoteJid: `${formattedPhone}@s.whatsapp.net`,
    phone: formattedPhone,
    fromMe: true,
    body: text,
    messageId: extractSentMessageId(first),
  });
}

/**
 * Extrai a mensagem de erro real retornada pela Evolution API (mesmo aninhada em response.message)
 */
export function extractEvolutionError(error: any, defaultMsg: string): string {
  const data = error?.response?.data;
  if (!data) return error?.message || defaultMsg;

  const respMsg = data?.response?.message;
  if (Array.isArray(respMsg) && respMsg.length > 0) {
    return respMsg.filter(Boolean).join(', ');
  }
  if (typeof respMsg === 'string' && respMsg.trim()) {
    return respMsg.trim();
  }
  if (Array.isArray(data?.message) && data.message.length > 0) {
    return data.message.filter(Boolean).join(', ');
  }
  if (typeof data?.message === 'string' && data.message.trim()) {
    return data.message.trim();
  }
  if (typeof data?.error === 'string' && data.error.trim()) {
    return data.error.trim();
  }
  return error?.message || defaultMsg;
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
  } catch (error) {
    console.error('Erro ao fazer parse da URL do proxy:', proxyUrl, error);
    return null;
  }
}
