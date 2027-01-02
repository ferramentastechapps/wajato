import { logger } from '../logger';
import {
  EVOLUTION_API_KEY,
  evolutionClient,
  extractEvolutionError,
  getInstanceToken,
  parseProxyUrl,
} from './client';
import { fetchInstances } from './instance-lifecycle';
import {
  readAxiosStatus,
  toEvolutionErrorMeta,
  toLogMeta,
  type EvolutionApiResponse,
} from './types';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function subscribeEvolutionGoWebhook(
  instanceName: string,
  webhookUrl: string
): Promise<void> {
  try {
    const token = getInstanceToken(instanceName);
    await evolutionClient.post(
      '/instance/connect',
      {
        webhookUrl,
        subscribe: ['MESSAGE', 'SEND_MESSAGE', 'READ_RECEIPT', 'CONNECTION'],
      },
      { headers: { apikey: token } }
    );
    logger.info(
      `[Evolution Go] Webhook + eventos (incl. READ_RECEIPT) configurados para ${instanceName}`
    );
  } catch (goErr: unknown) {
    const status = readAxiosStatus(goErr);
    const reason =
      status ?? (goErr instanceof Error ? goErr.message : String(goErr));
    logger.warn(
      `[Evolution Go] /instance/connect indisponível para ${instanceName} (${reason}). Tentando formato Node.`
    );
  }
}

/**
 * Configura o Webhook na instância do Evolution API para escutar status
 */
export async function setWebhook(
  instanceName: string,
  webhookUrl: string
): Promise<void> {
  await subscribeEvolutionGoWebhook(instanceName, webhookUrl);

  try {
    await evolutionClient.post(`/webhook/set/${instanceName}`, {
      webhook: {
        enabled: true,
        url: webhookUrl,
        by: 'default',
        headers: {
          apikey: EVOLUTION_API_KEY,
        },
        events: [
          'SEND_MESSAGE',
          'MESSAGES_SET',
          'MESSAGES_UPSERT',
          'MESSAGES_UPDATE',
          'CONNECTION_UPDATE',
        ],
      },
    });
  } catch (error: unknown) {
    if (readAxiosStatus(error) === 404) {
      logger.warn(
        `[Evolution] Webhook não suportado ou configurado de forma estática para ${instanceName}.`
      );
      return;
    }
    logger.error(
      `Erro ao configurar webhook para ${instanceName}`,
      toEvolutionErrorMeta(error)
    );
    throw new Error(
      extractEvolutionError(error, 'Falha ao configurar webhook')
    );
  }
}

/**
 * Atualiza o nome do perfil do WhatsApp da instância.
 */
export async function updateProfileName(
  instanceName: string,
  name: string
): Promise<EvolutionApiResponse | null> {
  try {
    const response = await evolutionClient.post<EvolutionApiResponse>(
      `/chat/updateProfileName/${instanceName}`,
      { name }
    );
    return response.data;
  } catch (error: unknown) {
    logger.error(
      `Erro ao atualizar nome do perfil para ${instanceName}`,
      toEvolutionErrorMeta(error)
    );
    throw new Error(
      extractEvolutionError(error, 'Falha ao atualizar nome do perfil')
    );
  }
}

/**
 * Atualiza o recado (status/bio) do perfil do WhatsApp da instância.
 */
export async function updateProfileStatus(
  instanceName: string,
  status: string
): Promise<EvolutionApiResponse | null> {
  try {
    const response = await evolutionClient.post<EvolutionApiResponse>(
      `/chat/updateProfileStatus/${instanceName}`,
      { status }
    );
    return response.data;
  } catch (error: unknown) {
    logger.error(
      `Erro ao atualizar recado do perfil para ${instanceName}`,
      toEvolutionErrorMeta(error)
    );
    throw new Error(
      extractEvolutionError(error, 'Falha ao atualizar recado do perfil')
    );
  }
}

/**
 * Atualiza a foto do perfil do WhatsApp da instância.
 * Aceita URL pública ou string Base64 da imagem.
 */
export async function updateProfilePicture(
  instanceName: string,
  picture: string
): Promise<EvolutionApiResponse | null> {
  try {
    const response = await evolutionClient.post<EvolutionApiResponse>(
      `/chat/updateProfilePicture/${instanceName}`,
      { picture }
    );
    return response.data;
  } catch (error: unknown) {
    logger.error(
      `Erro ao atualizar foto do perfil para ${instanceName}`,
      toEvolutionErrorMeta(error)
    );
    throw new Error(
      extractEvolutionError(error, 'Falha ao atualizar foto de perfil')
    );
  }
}

async function resolveEvolutionGoInstanceId(
  instanceName: string
): Promise<string | null> {
  if (UUID_RE.test(instanceName)) return instanceName;
  try {
    const instances = await fetchInstances();
    const found = instances.find(
      (i) =>
        (i.name && i.name.toLowerCase() === instanceName.toLowerCase()) ||
        i.id === instanceName
    );
    if (found?.id && UUID_RE.test(found.id)) {
      return found.id;
    }
  } catch {
    // fallback para Evolution Node
  }
  return null;
}

async function clearEvolutionProxy(
  instanceName: string,
  goInstanceId: string | null
): Promise<void> {
  if (goInstanceId) {
    try {
      await evolutionClient.delete(`/instance/proxy/${goInstanceId}`);
      return;
    } catch (goErr: unknown) {
      if (readAxiosStatus(goErr) !== 404) throw goErr;
    }
  }
  try {
    await evolutionClient.post(`/proxy/set/${instanceName}`, {
      enabled: false,
    });
  } catch (nodeErr: unknown) {
    if (!goInstanceId || readAxiosStatus(nodeErr) !== 404) throw nodeErr;
  }
}

async function applyEvolutionProxy(
  instanceName: string,
  goInstanceId: string | null,
  parsed: NonNullable<ReturnType<typeof parseProxyUrl>>
): Promise<void> {
  if (goInstanceId) {
    const goPayload = {
      host: parsed.host,
      port: parsed.port,
      protocol: parsed.protocol,
      ...(parsed.username ? { username: parsed.username } : {}),
      ...(parsed.password ? { password: parsed.password } : {}),
    };
    try {
      await evolutionClient.post(`/instance/proxy/${goInstanceId}`, goPayload);
      return;
    } catch (goErr: unknown) {
      if (readAxiosStatus(goErr) !== 404) throw goErr;
    }
  }
  await evolutionClient.post(`/proxy/set/${instanceName}`, parsed);
}

/**
 * Define as configurações de Proxy para uma instância do Evolution API (Go e Node)
 */
export async function setInstanceProxy(
  instanceName: string,
  proxyUrl: string | null
): Promise<void> {
  try {
    const goInstanceId = await resolveEvolutionGoInstanceId(instanceName);
    if (!proxyUrl) {
      await clearEvolutionProxy(instanceName, goInstanceId);
      return;
    }

    const parsed = parseProxyUrl(proxyUrl);
    if (!parsed) {
      throw new Error(
        'Formato de Proxy inválido. Use o padrão http://usuario:senha@ip:porta'
      );
    }
    await applyEvolutionProxy(instanceName, goInstanceId, parsed);
  } catch (error: unknown) {
    logger.error(
      `Erro ao definir proxy para instância ${instanceName}`,
      toEvolutionErrorMeta(error)
    );
    throw new Error(
      extractEvolutionError(error, 'Falha ao definir proxy no gateway')
    );
  }
}

/**
 * Reinicia a instância no Evolution API para reconectar o socket
 */
export async function restartInstance(
  instanceName: string
): Promise<EvolutionApiResponse | null> {
  try {
    const response = await evolutionClient.post<EvolutionApiResponse>(
      `/instance/restart/${instanceName}`
    );
    return response.data;
  } catch (error: unknown) {
    logger.warn(
      `Erro ao reiniciar instância ${instanceName}`,
      toLogMeta(error)
    );
    return null;
  }
}

/**
 * Força reconexão de uma instância presa em estado desconectado/Reconnecting
 * após troca de proxy (Evolution Go usa /instance/forcereconnect/{uuid}).
 */
export async function forceReconnectInstance(
  instanceName: string,
  phone?: string | null
): Promise<boolean> {
  try {
    const goInstanceId = await resolveEvolutionGoInstanceId(instanceName);
    if (goInstanceId && phone) {
      try {
        await evolutionClient.post(`/instance/forcereconnect/${goInstanceId}`, {
          number: phone,
        });
        return true;
      } catch (goErr: unknown) {
        // Evolution Go frequentemente retorna HTTP 500 enquanto o login assíncrono conclui em 1-3s
        logger.warn(
          `[Evolution Go] Resposta de forcereconnect para ${instanceName}`,
          toLogMeta(goErr)
        );
        return true;
      }
    }
    await restartInstance(instanceName);
    return true;
  } catch (error: unknown) {
    logger.warn(
      `Erro ao forçar reconexão da instância ${instanceName}`,
      toLogMeta(error)
    );
    return false;
  }
}
