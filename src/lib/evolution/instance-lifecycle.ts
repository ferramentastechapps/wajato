import {
  evolutionClient,
  formatPhone,
  getInstanceToken,
  type ConnectionStateResponse,
  type CreateInstanceResponse,
} from './client';

/**
 * Cria uma nova instância de conexão no Evolution API (compatível com Go e Node).
 */
export async function createInstance(
  instanceName: string,
  _qrcode = true,
  number?: string
): Promise<CreateInstanceResponse> {
  const token = getInstanceToken(instanceName);
  try {
    const payload: any = {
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
    const response = await evolutionClient.post<any>(
      '/instance/create',
      payload
    );
    const data = response.data;
    return {
      instance: {
        instanceName:
          data?.data?.name || data?.instance?.instanceName || instanceName,
        status: data?.data?.connected ? 'connected' : 'created',
      },
      hash: { apikey: token },
      qrcode: data?.data?.qrcode ? { base64: data.data.qrcode } : data?.qrcode,
    };
  } catch (error: any) {
    if (
      error?.response?.data?.error === 'instance already exists' ||
      error?.response?.status === 409
    ) {
      return {
        instance: { instanceName, status: 'created' },
        hash: { apikey: token },
      };
    }
    console.error(
      `Erro ao criar instância ${instanceName}:`,
      error?.response?.data || error.message
    );
    throw new Error(
      error?.response?.data?.message ||
        error?.response?.data?.error ||
        'Falha ao criar instância no Evolution API'
    );
  }
}

/**
 * Busca a lista de todas as instâncias no Evolution API (suporta Go /instance/all e Node /instance/fetchInstances)
 */
export async function fetchInstances(): Promise<any[]> {
  try {
    try {
      const goRes = await evolutionClient.get('/instance/all');
      const list = goRes.data?.data;
      if (Array.isArray(list)) {
        return list.map((inst: any) => ({
          id: inst.id || inst.name,
          name: inst.name,
          connectionStatus: inst.connected
            ? 'open'
            : inst.qrcode
              ? 'connecting'
              : 'close',
          ownerJid: inst.jid || null,
          profileName: inst.name,
          profilePicUrl: inst.profilePicUrl || null,
          qrcode: inst.qrcode ? { base64: inst.qrcode } : undefined,
          token: inst.token || getInstanceToken(inst.name),
          _count: { Message: 0, Contact: 0, Chat: 0 },
          raw: inst,
        }));
      }
    } catch {
      // Fallback para Evolution Node
    }

    const response = await evolutionClient.get('/instance/fetchInstances');
    return Array.isArray(response.data) ? response.data : [];
  } catch (error: any) {
    console.error(
      'Erro ao buscar instâncias no Evolution API:',
      error?.response?.data || error.message
    );
    return [];
  }
}

/**
 * Obtém o QR Code atual para conexão
 */
export async function getQRCode(
  instanceName: string
): Promise<{ base64?: string; code?: string; count?: number }> {
  const token = getInstanceToken(instanceName);
  try {
    try {
      try {
        await createInstance(instanceName, true);
      } catch {
        // Ignora erro caso já exista
      }

      const goRes = await evolutionClient.get('/instance/qr', {
        headers: { apikey: token },
      });
      const data = goRes.data?.data;
      if (data?.qrcode) {
        return { base64: data.qrcode, code: data.code };
      }
    } catch (goErr: any) {
      if (goErr?.response?.status === 400) {
        return { count: 1 };
      }
    }

    const response = await evolutionClient.get(
      `/instance/connect/${instanceName}`
    );
    return response.data;
  } catch (error: any) {
    console.error(
      `Erro ao buscar QR Code para ${instanceName}:`,
      error?.response?.data || error.message
    );
    return { count: 0 };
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

  try {
    try {
      await createInstance(instanceName, true);
      await new Promise((r) => setTimeout(r, 1200));
    } catch {
      // Já existe ou foi criada
    }

    const goRes = await evolutionClient.post(
      '/instance/pair',
      { phone: formattedPhone },
      { headers: { apikey: token } }
    );
    const pairCode =
      goRes.data?.data?.PairingCode ||
      goRes.data?.PairingCode ||
      goRes.data?.data?.pairingCode ||
      goRes.data?.pairingCode;
    if (pairCode && typeof pairCode === 'string') {
      return { code: pairCode.trim() };
    }
  } catch {
    // Fallback
  }

  try {
    const response = await evolutionClient.get(
      `/instance/connect/${instanceName}`,
      { params: { number: formattedPhone } }
    );

    const rawCandidates = [
      response.data?.pairingCode,
      response.data?.qrcode?.pairingCode,
      response.data?.pairing_code,
    ];

    const validCode = rawCandidates.find(
      (c) =>
        typeof c === 'string' &&
        c.trim().length >= 6 &&
        c.trim().length <= 12 &&
        !c.includes('+') &&
        !c.includes('/') &&
        !c.includes('@')
    );

    if (validCode) {
      return { code: validCode.trim() };
    }
  } catch (nodeErr: any) {
    console.error(
      `Erro ao buscar Pairing Code para ${instanceName}:`,
      nodeErr?.response?.data || nodeErr.message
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
  } catch (error: any) {
    console.error(
      `Erro ao deslogar ${instanceName}:`,
      error?.response?.data || error.message
    );
    throw new Error(
      error?.response?.data?.message || 'Falha ao deslogar a instância'
    );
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
        (i: any) =>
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
  } catch (error: any) {
    console.error(
      `Erro ao excluir ${instanceName}:`,
      error?.response?.data || error.message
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
    try {
      const goRes = await evolutionClient.get('/instance/status', {
        headers: { apikey: token },
      });
      const data = goRes.data?.data;
      if (data) {
        if (data.LoggedIn) return 'CONNECTED';
        if (data.Connected) return 'INITIALIZING';
        return 'DISCONNECTED';
      }
    } catch {
      // Fallback
    }

    const response = await evolutionClient.get<ConnectionStateResponse>(
      `/instance/connectionState/${instanceName}`
    );
    const state = response.data?.instance?.state;

    if (state === 'open') return 'CONNECTED';
    if (state === 'connecting') return 'INITIALIZING';
    return 'DISCONNECTED';
  } catch (error: any) {
    if (error?.response?.status === 404) {
      return 'DISCONNECTED';
    }
    console.error(
      `Erro ao buscar estado da conexão para ${instanceName}:`,
      error?.response?.data || error.message
    );
    return 'DISCONNECTED';
  }
}
