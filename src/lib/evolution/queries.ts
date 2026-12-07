import { logger } from '../logger';
import { getLocalContactName } from '../chat-store';
import {
  evolutionClient,
  evolutionNodeClient,
  formatPhone,
  type GroupParticipant,
  type WhatsAppGroup,
} from './client';
import {
  toEvolutionErrorMeta,
  type EvolutionChatSummary,
  type EvolutionGroupSummary,
  type EvolutionMediaBase64,
  type EvolutionMessageRecord,
} from './types';

export { checkWhatsAppNumber, checkWhatsAppNumbers } from './number-checks';

interface ContactInfoResult {
  name: string | null;
  pushName: string | null;
  profilePicUrl: string | null;
  about?: string | null;
  isGroup: boolean;
  groupSubject: string | null;
}

interface ProfileFetchData {
  name?: string;
  pushName?: string;
  picture?: string;
  profilePicUrl?: string;
  status?: string;
}

/**
 * Busca todos os grupos em que a instância está participando (sem participantes — listagem rápida)
 */
export async function fetchGroups(
  instanceName: string
): Promise<EvolutionGroupSummary[]> {
  try {
    const response = await evolutionNodeClient.get<EvolutionGroupSummary[]>(
      `/group/fetchAllGroups/${instanceName}?getParticipants=false`
    );
    return Array.isArray(response.data) ? response.data : [];
  } catch (error: unknown) {
    logger.error(
      `Erro ao buscar grupos da instância ${instanceName}`,
      toEvolutionErrorMeta(error)
    );
    return [];
  }
}

/**
 * Busca todos os grupos com a lista de participantes incluída.
 */
export async function fetchGroupsWithParticipants(
  instanceName: string
): Promise<WhatsAppGroup[]> {
  try {
    const response = await evolutionClient.get<WhatsAppGroup[]>(
      `/group/fetchAllGroups/${instanceName}?getParticipants=true`
    );
    return Array.isArray(response.data) ? response.data : [];
  } catch (error: unknown) {
    logger.error(
      `Erro ao buscar grupos com participantes para ${instanceName}`,
      toEvolutionErrorMeta(error)
    );
    return [];
  }
}

/**
 * Busca os participantes de um grupo específico pelo JID.
 */
export async function fetchGroupParticipants(
  instanceName: string,
  groupJid: string
): Promise<GroupParticipant[]> {
  try {
    const response = await evolutionClient.get<
      GroupParticipant[] | { participants?: GroupParticipant[] }
    >(`/group/participants/${instanceName}`, { params: { groupJid } });
    const data = response.data;
    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data.participants)) return data.participants;
    return [];
  } catch (error: unknown) {
    logger.error(
      `Erro ao buscar participantes do grupo ${groupJid}`,
      toEvolutionErrorMeta(error)
    );
    return [];
  }
}

async function fetchGroupContactInfo(
  instanceName: string,
  phone: string
): Promise<ContactInfoResult> {
  const groupJid = phone.includes('@') ? phone : `${phone}@g.us`;
  const response = await evolutionClient.get<{
    subject?: string;
    profilePicUrl?: string;
  }>(`/group/findGroupInfos/${instanceName}`, { params: { groupJid } });
  const data = response.data;
  const subject = data?.subject || null;
  return {
    name: subject,
    pushName: subject,
    profilePicUrl: data?.profilePicUrl || null,
    about: null,
    isGroup: true,
    groupSubject: subject,
  };
}

function buildPersonInfoFromProfile(
  data?: ProfileFetchData
): ContactInfoResult {
  const profile = data ?? {};
  const name = profile.name || profile.pushName || null;
  const pushName = profile.pushName || profile.name || null;
  const profilePicUrl = profile.picture || profile.profilePicUrl || null;
  return {
    name,
    pushName,
    profilePicUrl,
    about: profile.status || null,
    isGroup: false,
    groupSubject: null,
  };
}

async function fetchPersonContactInfo(
  instanceName: string,
  phone: string
): Promise<ContactInfoResult> {
  const formattedPhone = formatPhone(phone);
  const response = await evolutionClient.post<ProfileFetchData>(
    `/chat/fetchProfile/${instanceName}`,
    { number: formattedPhone }
  );
  const info = buildPersonInfoFromProfile(response.data);
  if (!info.name && !info.pushName) {
    const localName = await getLocalContactName(instanceName, formattedPhone);
    if (localName) {
      info.name = localName;
      info.pushName = localName;
    }
  }
  return info;
}

/**
 * Busca informações de um contato (nome, foto de perfil) via Evolution API.
 * Funciona para contatos individuais (@s.whatsapp.net) e grupos (@g.us).
 */
export async function fetchContactInfo(
  instanceName: string,
  phone: string
): Promise<ContactInfoResult> {
  const isGroup = phone.includes('@g.us');
  try {
    return isGroup
      ? await fetchGroupContactInfo(instanceName, phone)
      : await fetchPersonContactInfo(instanceName, phone);
  } catch {
    return {
      name: null,
      pushName: null,
      profilePicUrl: null,
      about: null,
      isGroup,
      groupSubject: null,
    };
  }
}

/**
 * Busca todos os chats/conversas ativos de uma instância
 */
export async function findChats(
  instanceName: string
): Promise<EvolutionChatSummary[]> {
  try {
    const response = await evolutionClient.post<
      | EvolutionChatSummary[]
      | {
          records?: EvolutionChatSummary[];
          chats?: EvolutionChatSummary[];
          data?: EvolutionChatSummary[];
        }
    >(`/chat/findChats/${instanceName}`, {});
    const d = response.data;
    if (Array.isArray(d)) return d;
    return d?.records || d?.chats || d?.data || [];
  } catch (error: unknown) {
    logger.error(
      `Erro ao buscar conversas para ${instanceName}`,
      toEvolutionErrorMeta(error)
    );
    return [];
  }
}

/**
 * Busca as mensagens de uma conversa específica pelo remoteJid
 */
export async function findMessages(
  instanceName: string,
  remoteJid: string,
  limit = 50
): Promise<EvolutionMessageRecord[]> {
  try {
    const response = await evolutionClient.post<
      | EvolutionMessageRecord[]
      | {
          messages?: { records?: EvolutionMessageRecord[] };
          records?: EvolutionMessageRecord[];
        }
    >(`/chat/findMessages/${instanceName}`, {
      where: { key: { remoteJid } },
      limit,
    });
    const d = response.data;
    if (Array.isArray(d)) return d;
    return d?.messages?.records || d?.records || [];
  } catch (error: unknown) {
    logger.error(
      `Erro ao buscar mensagens do chat ${remoteJid} na instância ${instanceName}`,
      toEvolutionErrorMeta(error)
    );
    return [];
  }
}

/**
 * Busca a representação em base64 de um anexo de mídia de uma mensagem recebida.
 */
export async function getBase64Media(
  instanceName: string,
  key: { id: string; fromMe: boolean; remoteJid: string }
): Promise<EvolutionMediaBase64 | null> {
  try {
    const response = await evolutionClient.post<EvolutionMediaBase64>(
      `/chat/getBase64FromMediaMessage/${instanceName}`,
      {
        message: { key },
        convertToMp4: false,
      }
    );
    return response.data;
  } catch (error: unknown) {
    logger.error(
      `Erro ao obter base64 de mídia na instância ${instanceName}`,
      toEvolutionErrorMeta(error)
    );
    return null;
  }
}
