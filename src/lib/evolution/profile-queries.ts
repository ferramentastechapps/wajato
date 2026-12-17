import { getLocalContactName } from '../chat-store';
import { evolutionClient, formatPhone, getInstanceToken } from './client';
import { readAxiosStatus } from './types';

export interface ContactInfoResult {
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

export function buildWhatsAppJid(phone: string): string {
  if (phone.includes('@g.us') || phone.includes('@lid')) return phone;
  const rawNumber = phone.split(':')[0].split('@')[0];
  return `${formatPhone(rawNumber)}@s.whatsapp.net`;
}

export function buildPersonInfoFromProfile(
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

async function fetchEvolutionGoAvatar(
  instanceName: string,
  jid: string
): Promise<{ url: string | null; isGoEndpoint: boolean }> {
  try {
    const response = await evolutionClient.post<{
      data?: { url?: string };
    }>(
      '/user/avatar',
      { number: jid, preview: true },
      {
        headers: { apikey: getInstanceToken(instanceName) },
        timeout: 4000,
      }
    );
    return { url: response.data?.data?.url || null, isGoEndpoint: true };
  } catch (err: unknown) {
    if (readAxiosStatus(err) === 404) {
      return { url: null, isGoEndpoint: false };
    }
    return { url: null, isGoEndpoint: true };
  }
}

async function fetchEvolutionGoUserAbout(
  instanceName: string,
  jid: string
): Promise<string | null> {
  try {
    const response = await evolutionClient.post<{
      data?: { Users?: Record<string, { Status?: string }> };
    }>(
      '/user/info',
      { number: [jid] },
      {
        headers: { apikey: getInstanceToken(instanceName) },
        timeout: 4000,
      }
    );
    const users = response.data?.data?.Users;
    if (!users) return null;
    const entry = users[jid] || Object.values(users)[0];
    return entry?.Status?.trim() || null;
  } catch {
    return null;
  }
}

/**
 * Busca a URL da foto de perfil (avatar) de um número via Evolution Go (/user/avatar)
 * com fallback para Evolution Node (/chat/fetchProfile).
 */
export async function fetchUserAvatar(
  instanceName: string,
  phone: string
): Promise<string | null> {
  if (!phone) return null;
  const jid = buildWhatsAppJid(phone);
  const goRes = await fetchEvolutionGoAvatar(instanceName, jid);
  if (goRes.isGoEndpoint) return goRes.url;

  try {
    const formattedPhone = formatPhone(phone);
    const response = await evolutionClient.post<ProfileFetchData>(
      `/chat/fetchProfile/${instanceName}`,
      { number: formattedPhone },
      { timeout: 4000 }
    );
    return response.data?.picture || response.data?.profilePicUrl || null;
  } catch {
    return null;
  }
}

export async function fetchPersonContactInfo(
  instanceName: string,
  phone: string
): Promise<ContactInfoResult> {
  const formattedPhone = formatPhone(phone);
  let info: ContactInfoResult;
  try {
    const response = await evolutionClient.post<ProfileFetchData>(
      `/chat/fetchProfile/${instanceName}`,
      { number: formattedPhone },
      { timeout: 4000 }
    );
    info = buildPersonInfoFromProfile(response.data);
  } catch {
    const jid = buildWhatsAppJid(phone);
    const [profilePicUrl, about] = await Promise.all([
      fetchUserAvatar(instanceName, phone),
      fetchEvolutionGoUserAbout(instanceName, jid),
    ]);
    info = {
      name: null,
      pushName: null,
      profilePicUrl,
      about,
      isGroup: false,
      groupSubject: null,
    };
  }
  if (!info.name && !info.pushName) {
    const localName = await getLocalContactName(instanceName, formattedPhone);
    if (localName) {
      info.name = localName;
      info.pushName = localName;
    }
  }
  return info;
}
