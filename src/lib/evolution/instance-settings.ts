import {
  EVOLUTION_API_KEY,
  evolutionClient,
  getInstanceToken,
  parseProxyUrl,
} from './client';

/**
 * Configura o Webhook na instância do Evolution API para escutar status
 */
export async function setWebhook(
  instanceName: string,
  webhookUrl: string
): Promise<void> {
  // Evolution Go: a assinatura de eventos é por instância, via POST /instance/connect { webhookUrl, subscribe }.
  // Sem READ_RECEIPT na assinatura, a Go descarta os eventos Receipt (entregue/lido) antes de despachar o webhook.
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
    console.log(
      `[Evolution Go] Webhook + eventos (incl. READ_RECEIPT) configurados para ${instanceName}`
    );
  } catch (goErr: any) {
    console.warn(
      `[Evolution Go] /instance/connect indisponível para ${instanceName} (${goErr?.response?.status || goErr?.message}). Tentando formato Node.`
    );
  }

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
  } catch (error: any) {
    if (error?.response?.status === 404) {
      console.warn(
        `[Evolution] Webhook não suportado ou configurado de forma estática para ${instanceName}.`
      );
      return;
    }
    console.error(
      `Erro ao configurar webhook para ${instanceName}:`,
      error?.response?.data || error.message
    );
    throw new Error(
      error?.response?.data?.message || 'Falha ao configurar webhook'
    );
  }
}

/**
 * Atualiza o nome do perfil do WhatsApp da instância.
 */
export async function updateProfileName(
  instanceName: string,
  name: string
): Promise<any> {
  try {
    const response = await evolutionClient.post(
      `/chat/updateProfileName/${instanceName}`,
      { name }
    );
    return response.data;
  } catch (error: any) {
    console.error(
      `Erro ao atualizar nome do perfil para ${instanceName}:`,
      error?.response?.data || error.message
    );
    throw new Error(
      error?.response?.data?.message || 'Falha ao atualizar nome do perfil'
    );
  }
}

/**
 * Atualiza o recado (status/bio) do perfil do WhatsApp da instância.
 */
export async function updateProfileStatus(
  instanceName: string,
  status: string
): Promise<any> {
  try {
    const response = await evolutionClient.post(
      `/chat/updateProfileStatus/${instanceName}`,
      { status }
    );
    return response.data;
  } catch (error: any) {
    console.error(
      `Erro ao atualizar recado do perfil para ${instanceName}:`,
      error?.response?.data || error.message
    );
    throw new Error(
      error?.response?.data?.message || 'Falha ao atualizar recado do perfil'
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
): Promise<any> {
  try {
    const response = await evolutionClient.post(
      `/chat/updateProfilePicture/${instanceName}`,
      { picture }
    );
    return response.data;
  } catch (error: any) {
    console.error(
      `Erro ao atualizar foto do perfil para ${instanceName}:`,
      error?.response?.data || error.message
    );
    throw new Error(
      error?.response?.data?.message || 'Falha ao atualizar foto de perfil'
    );
  }
}

/**
 * Define as configurações de Proxy para uma instância do Evolution API
 */
export async function setInstanceProxy(
  instanceName: string,
  proxyUrl: string | null
): Promise<void> {
  try {
    if (!proxyUrl) {
      await evolutionClient.post(`/proxy/set/${instanceName}`, {
        enabled: false,
      });
      return;
    }

    const parsed = parseProxyUrl(proxyUrl);
    if (!parsed) {
      throw new Error(
        'Formato de Proxy inválido. Use o padrão http://usuario:senha@ip:porta'
      );
    }

    await evolutionClient.post(`/proxy/set/${instanceName}`, parsed);
  } catch (error: any) {
    console.error(
      `Erro ao definir proxy para instância ${instanceName}:`,
      error?.response?.data || error.message
    );
    throw new Error(
      error?.response?.data?.message || 'Falha ao definir proxy no gateway'
    );
  }
}

/**
 * Reinicia a instância no Evolution API para reconectar o socket
 */
export async function restartInstance(instanceName: string): Promise<any> {
  try {
    const response = await evolutionClient.post(
      `/instance/restart/${instanceName}`
    );
    return response.data;
  } catch (error: any) {
    console.warn(
      `Erro ao reiniciar instância ${instanceName}:`,
      error?.response?.data || error.message
    );
    return null;
  }
}
