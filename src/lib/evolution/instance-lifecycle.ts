import { logger } from '../logger';
import {
  evolutionClient,
  formatPhone,
  getInstanceToken,
  type ConnectionStateResponse,
  type CreateInstanceResponse,
} from './client';
import {
  buildCreateInstancePayload,
  extractValidPairingCode,
  mapCreateInstanceResponse,
  mapEvolutionGoInstance,
  readEvolutionGoStatus,
  tryEnsureInstanceCreated,
  type EvolutionGoRawInstance,
  type RawCreateInstanceData,
} from './instance-lifecycle-helpers';
import {
  asEvolutionError,
  readAxiosStatus,
  toEvolutionErrorMeta,
  type EvolutionInstanceSummary,
} from './types';

function handleCreateInstanceError(
  error: unknown,
  instanceName: string,
  token: string
): CreateInstanceResponse {
  const axiosLike = asEvolutionError(error);
  const res = axiosLike?.response;
  const resData = res?.data;
  if (resData?.error === 'instance already exists' || res?.status === 409) {
    return {
      instance: { instanceName, status: 'created' },
      hash: { apikey: token },
    };
  }
  logger.error(
    `Erro ao criar instância ${instanceName}`,
    toEvolutionErrorMeta(error)
  );
  const msg =
    typeof resData?.message === 'string' ? resData.message : resData?.error;
  throw new Error(msg ?? 'Falha ao criar instância no Evolution API');
}

/**
 * Cria uma nova instância de conexão no Evolution API (compatível com Go e Node).
 */
export async function createInstance(
  instanceName: string,
  _qrcode = true,
  number?: string,
  proxyUrl?: string | null
): Promise<CreateInstanceResponse> {
  const token = getInstanceToken(instanceName);
  try {
    const payload = buildCreateInstancePayload(
      instanceName,
      token,
      number,
      proxyUrl
    );
    const response = await evolutionClient.post<RawCreateInstanceData>(
      '/instance/create',
      payload
    );
    return mapCreateInstanceResponse(instanceName, token, response.data);
  } catch (error: unknown) {
    return handleCreateInstanceError(error, instanceName, token);
  }
}

/**
 * Busca a lista de todas as instâncias no Evolution API (suporta Go /instance/all e Node /instance/fetchInstances)
 */
export async function fetchInstances(): Promise<EvolutionInstanceSummary[]> {
  try {
    try {
      const goRes = await evolutionClient.get<{
        data?: EvolutionGoRawInstance[];
      }>('/instance/all');
      const list = goRes.data?.data;
      if (Array.isArray(list)) {
        return list.map(mapEvolutionGoInstance);
      }
    } catch {
      // Fallback para Evolution Node
    }

    const response = await evolutionClient.get<EvolutionInstanceSummary[]>(
      '/instance/fetchInstances'
    );
    return Array.isArray(response.data) ? response.data : [];
  } catch (error: unknown) {
    logger.error(
      'Erro ao buscar instâncias no Evolution API',
      toEvolutionErrorMeta(error)
    );
    return [];
  }
}

async function pollEvolutionGoQrCode(
  instanceName: string,
  token: string
): Promise<{ base64?: string; code?: string; count?: number } | null> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const goRes = await evolutionClient.get<{
        data?: { qrcode?: string; code?: string };
      }>('/instance/qr', {
        headers: { apikey: token },
      });
      const data = goRes.data?.data;
      if (data?.qrcode) {
        return { base64: data.qrcode, code: data.code };
      }
    } catch (goErr: unknown) {
      if (readAxiosStatus(goErr) !== 400) {
        return null;
      }
    }

    const instances = await fetchInstances().catch(() => []);
    const matched = instances.find(
      (i) => i.name?.toLowerCase() === instanceName.toLowerCase()
    );
    if (matched?.qrcode?.base64) {
      return { base64: matched.qrcode.base64 };
    }

    if (attempt < 2) {
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
  return { count: 1 };
}

/**
 * Obtém o QR Code atual para conexão
 */
export async function getQRCode(
  instanceName: string
): Promise<{ base64?: string; code?: string; count?: number }> {
  const token = getInstanceToken(instanceName);
  try {
    await tryEnsureInstanceCreated(createInstance, instanceName);

    const goQr = await pollEvolutionGoQrCode(instanceName, token);
    if (goQr && (goQr.base64 || goQr.count)) {
      return goQr;
    }

    const response = await evolutionClient.get<{
      base64?: string;
      code?: string;
      count?: number;
    }>(`/instance/connect/${instanceName}`);
    return response.data;
  } catch (error: unknown) {
    logger.error(
      `Erro ao buscar QR Code para ${instanceName}`,
      toEvolutionErrorMeta(error)
    );
    return { count: 0 };
  }
}

async function fetchGoPairingCode(
  formattedPhone: string,
  token: string
): Promise<string | null> {
  try {
    const goRes = await evolutionClient.post<{
      PairingCode?: string;
      pairingCode?: string;
      data?: { PairingCode?: string; pairingCode?: string };
    }>(
      '/instance/pair',
      { phone: formattedPhone },
      { headers: { apikey: token } }
    );
    const d = goRes.data;
    const raw = [
      d?.data?.PairingCode,
      d?.PairingCode,
      d?.data?.pairingCode,
      d?.pairingCode,
    ].find((c): c is string => typeof c === 'string' && c.trim().length > 0);
    return raw ? raw.trim() : null;
  } catch {
    return null;
  }
}

/**
 * Obtém o código de pareamento (Pairing Code) para a instância e telefone
 */
export async function getPairingCode(
  instanceName: string,
  phone: string
): Promise<{ code: string }> {
  const formattedPhone = formatPhone(phone);
  const token = getInstanceToken(instanceName);

  await tryEnsureInstanceCreated(createInstance, instanceName, 1200);
  const goCode = await fetchGoPairingCode(formattedPhone, token);
  if (goCode) return { code: goCode };

  try {
    const response = await evolutionClient.get<{
      pairingCode?: unknown;
      qrcode?: { pairingCode?: unknown };
      pairing_code?: unknown;
    }>(`/instance/connect/${instanceName}`, {
      params: { number: formattedPhone },
    });
    const valid = extractValidPairingCode(response.data);
    if (valid) return { code: valid };
  } catch (nodeErr: unknown) {
    logger.error(
      `Erro ao buscar Pairing Code para ${instanceName}`,
      toEvolutionErrorMeta(nodeErr)
    );
  }

  throw new Error('Evolution API não retornou um pairingCode válido');
}

/**
 * Desconecta o WhatsApp da instância
 */
export async function logoutInstance(instanceName: string): Promise<void> {
  const token = getInstanceToken(instanceName);
  try {
    try {
      await evolutionClient.delete('/instance/logout', {
        headers: { apikey: token },
      });
      return;
    } catch {
      // Fallback Evolution Node
    }

    await evolutionClient.delete(`/instance/logout/${instanceName}`);
  } catch (error: unknown) {
    logger.error(
      `Erro ao deslogar ${instanceName}`,
      toEvolutionErrorMeta(error)
    );
    const axiosLike = asEvolutionError(error);
    const msg =
      typeof axiosLike?.response?.data?.message === 'string'
        ? axiosLike.response.data.message
        : 'Falha ao deslogar a instância';
    throw new Error(msg);
  }
}

/**
 * Exclui a instância do Evolution API
 */
export async function deleteInstance(instanceName: string): Promise<void> {
  try {
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        instanceName
      );
    if (isUuid) {
      await evolutionClient.delete(`/instance/delete/${instanceName}`);
      return;
    }

    try {
      const instances = await fetchInstances();
      const found = instances.find(
        (i) =>
          (i.name && i.name.toLowerCase() === instanceName.toLowerCase()) ||
          i.id === instanceName
      );
      if (found?.id && found.id !== found.name) {
        await evolutionClient.delete(`/instance/delete/${found.id}`);
        return;
      }
    } catch {
      // Fallback
    }

    await evolutionClient.delete(`/instance/delete/${instanceName}`);
  } catch (error: unknown) {
    logger.error(
      `Erro ao excluir ${instanceName}`,
      toEvolutionErrorMeta(error)
    );
  }
}

/**
 * Verifica o status da conexão da instância
 */
export async function getConnectionState(
  instanceName: string
): Promise<'CONNECTED' | 'INITIALIZING' | 'DISCONNECTED'> {
  const token = getInstanceToken(instanceName);
  try {
    const goState = await readEvolutionGoStatus(token);
    if (goState) return goState;

    const response = await evolutionClient.get<ConnectionStateResponse>(
      `/instance/connectionState/${instanceName}`
    );
    const state = response.data?.instance?.state;

    if (state === 'open') return 'CONNECTED';
    if (state === 'connecting') return 'INITIALIZING';
    return 'DISCONNECTED';
  } catch (error: unknown) {
    if (readAxiosStatus(error) === 404) {
      return 'DISCONNECTED';
    }
    logger.error(
      `Erro ao buscar estado da conexão para ${instanceName}`,
      toEvolutionErrorMeta(error)
    );
    return 'DISCONNECTED';
  }
}
