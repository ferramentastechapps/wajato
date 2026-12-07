import { getLocalContactName } from '../chat-store';
import {
  evolutionClient,
  evolutionNodeClient,
  formatPhone,
  type GroupParticipant,
  type WhatsAppGroup,
} from './client';

/**
 * Busca todos os grupos em que a instância está participando (sem participantes — listagem rápida)
 */
export async function fetchGroups(instanceName: string): Promise<any[]> {
  try {
    const response = await evolutionNodeClient.get(
      `/group/fetchAllGroups/${instanceName}?getParticipants=false`
    );
    return Array.isArray(response.data) ? response.data : [];
  } catch (error: any) {
    console.error(
      `Erro ao buscar grupos da instância ${instanceName}:`,
      error?.response?.data || error.message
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
  } catch (error: any) {
    console.error(
      `Erro ao buscar grupos com participantes para ${instanceName}:`,
      error?.response?.data || error.message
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
    const response = await evolutionClient.get<{
      participants: GroupParticipant[];
    }>(`/group/participants/${instanceName}`, { params: { groupJid } });
    const data = response.data as any;
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.participants)) return data.participants;
    return [];
  } catch (error: any) {
    console.error(
      `Erro ao buscar participantes do grupo ${groupJid}:`,
      error?.response?.data || error.message
    );
    return [];
  }
}

/**
 * Busca informações de um contato (nome, foto de perfil) via Evolution API.
 * Funciona para contatos individuais (@s.whatsapp.net) e grupos (@g.us).
 */
export async function fetchContactInfo(
  instanceName: string,
  phone: string
): Promise<{
  name: string | null;
  pushName: string | null;
  profilePicUrl: string | null;
  about?: string | null;
  isGroup: boolean;
  groupSubject: string | null;
}> {
  const isGroup = phone.includes('@g.us');
  try {
    if (isGroup) {
      const groupJid = phone.includes('@') ? phone : `${phone}@g.us`;
      const response = await evolutionClient.get(
        `/group/findGroupInfos/${instanceName}`,
        { params: { groupJid } }
      );
      const data = response.data as any;
      return {
        name: data?.subject || null,
        pushName: data?.subject || null,
        profilePicUrl: data?.profilePicUrl || null,
        about: null,
        isGroup: true,
        groupSubject: data?.subject || null,
      };
    }

    const formattedPhone = formatPhone(phone);
    const response = await evolutionClient.post(
      `/chat/fetchProfile/${instanceName}`,
      { number: formattedPhone }
    );
    const data = response.data as any;
    const info = {
      name: data?.name || data?.pushName || null,
      pushName: data?.pushName || data?.name || null,
      profilePicUrl: data?.picture || data?.profilePicUrl || null,
      about: data?.status || null,
      isGroup: false,
      groupSubject: null,
    };
    if (!info.name && !info.pushName) {
      const localName = await getLocalContactName(instanceName, formattedPhone);
      if (localName) {
        info.name = localName;
        info.pushName = localName;
      }
    }
    return info;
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
export async function findChats(instanceName: string): Promise<any[]> {
  try {
    const response = await evolutionClient.post(
      `/chat/findChats/${instanceName}`,
      {}
    );
    return Array.isArray(response.data)
      ? response.data
      : response.data?.records ||
          response.data?.chats ||
          response.data?.data ||
          [];
  } catch (error: any) {
    console.error(
      `Erro ao buscar conversas para ${instanceName}:`,
      error?.response?.data || error.message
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
): Promise<any[]> {
  try {
    const response = await evolutionClient.post(
      `/chat/findMessages/${instanceName}`,
      {
        where: { key: { remoteJid } },
        limit,
      }
    );
    return Array.isArray(response.data)
      ? response.data
      : response.data?.messages?.records || response.data?.records || [];
  } catch (error: any) {
    console.error(
      `Erro ao buscar mensagens do chat ${remoteJid} na instância ${instanceName}:`,
      error?.response?.data || error.message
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
): Promise<any> {
  try {
    const response = await evolutionClient.post(
      `/chat/getBase64FromMediaMessage/${instanceName}`,
      {
        message: { key },
        convertToMp4: false,
      }
    );
    return response.data;
  } catch (error: any) {
    console.error(
      `Erro ao obter base64 de mídia na instância ${instanceName}:`,
      error?.response?.data || error.message
    );
    return null;
  }
}

/**
 * Verifica se um número de telefone está registrado no WhatsApp.
 */
export async function checkWhatsAppNumber(
  instanceName: string,
  phone: string
): Promise<{ exists: boolean; jid: string | null; name: string | null }> {
  try {
    const formattedPhone = formatPhone(phone);
    const numbersToCheck = [formattedPhone];

    if (formattedPhone.startsWith('55') && formattedPhone.length === 13) {
      numbersToCheck.push(formattedPhone.slice(0, 4) + formattedPhone.slice(5));
    } else if (
      formattedPhone.startsWith('55') &&
      formattedPhone.length === 12
    ) {
      numbersToCheck.push(
        formattedPhone.slice(0, 4) + '9' + formattedPhone.slice(4)
      );
    }

    const response = await evolutionClient.post(
      `/chat/whatsappNumbers/${instanceName}`,
      { numbers: numbersToCheck }
    );
    const data = response.data;
    const results: any[] = Array.isArray(data) ? data : data?.numbers || [];
    const found = results.find((r: any) => r.exists === true);
    if (found) {
      return {
        exists: true,
        jid: found.jid ?? `${formattedPhone}@s.whatsapp.net`,
        name: found.name ?? null,
      };
    }
    return { exists: false, jid: null, name: null };
  } catch (error: any) {
    console.warn(
      `[Pre-flight] Falha técnica ao verificar WhatsApp para ${phone} via ${instanceName} (${error?.message || error}), prosseguindo com envio normal.`
    );
    return { exists: true, jid: null, name: null };
  }
}

/**
 * Verifica em lote uma lista de telefones no WhatsApp.
 */
export async function checkWhatsAppNumbers(
  instanceName: string,
  phones: string[]
): Promise<
  Array<{
    phone: string;
    formattedPhone: string;
    exists: boolean;
    jid: string | null;
    name: string | null;
  }>
> {
  try {
    const formattedList = phones.map((p) => ({
      original: p,
      formatted: formatPhone(p),
    }));
    const numbersToSend = formattedList
      .map((item) => item.formatted)
      .filter(Boolean);

    if (numbersToSend.length === 0) return [];

    const response = await evolutionClient.post(
      `/chat/whatsappNumbers/${instanceName}`,
      { numbers: numbersToSend }
    );
    const data = response.data;
    const results: any[] = Array.isArray(data) ? data : data?.numbers || [];

    return formattedList.map((item) => {
      const match = results.find((r: any) => {
        const rNum = String(r.number || r.jid || '').replace(/\D/g, '');
        const myNum = item.formatted.replace(/\D/g, '');
        return rNum.includes(myNum) || myNum.includes(rNum);
      });
      return {
        phone: item.original,
        formattedPhone: item.formatted,
        exists: match?.exists === true,
        jid:
          match?.jid ??
          (match?.exists ? `${item.formatted}@s.whatsapp.net` : null),
        name: match?.name ?? null,
      };
    });
  } catch (error: any) {
    console.error(
      `Erro ao verificar lote de números no WhatsApp:`,
      error?.response?.data || error.message
    );
    return phones.map((p) => ({
      phone: p,
      formattedPhone: formatPhone(p),
      exists: true,
      jid: null,
      name: null,
    }));
  }
}
