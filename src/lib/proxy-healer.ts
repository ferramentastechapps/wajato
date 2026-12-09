import http from 'http';
import net from 'net';
import { prisma } from './prisma';
import { logger } from './logger';
import { sendSystemAlert } from './system-alert';
import { getProxyLocation } from './proxy-geolocation';

function parseProxyTarget(
  proxyUrlOrHost: string,
  port?: number
): { host: string; targetPort: number; authHeader: string } {
  if (
    proxyUrlOrHost.startsWith('http://') ||
    proxyUrlOrHost.startsWith('https://')
  ) {
    const parsed = new URL(proxyUrlOrHost);
    const authHeader =
      parsed.username && parsed.password
        ? 'Basic ' +
          Buffer.from(
            `${decodeURIComponent(parsed.username)}:${decodeURIComponent(parsed.password)}`
          ).toString('base64')
        : '';
    return {
      host: parsed.hostname,
      targetPort: Number(parsed.port),
      authHeader,
    };
  }
  return { host: proxyUrlOrHost, targetPort: port || 80, authHeader: '' };
}

function testSocketFallback(
  host: string,
  targetPort: number,
  timeout: number
): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(timeout);
    socket.connect(targetPort, host, () => {
      socket.destroy();
      resolve(true);
    });
    socket.on('error', () => {
      socket.destroy();
      resolve(false);
    });
    socket.on('timeout', () => {
      socket.destroy();
      resolve(false);
    });
  });
}

function testHttpConnectTunnel(
  host: string,
  targetPort: number,
  authHeader: string,
  timeout: number
): Promise<boolean> {
  return new Promise((resolve) => {
    const req = http.request({
      host,
      port: targetPort,
      method: 'CONNECT',
      path: 'web.whatsapp.com:443',
      headers: authHeader ? { 'Proxy-Authorization': authHeader } : {},
      timeout,
    });

    let resolved = false;
    const finish = (ok: boolean) => {
      if (resolved) return;
      resolved = true;
      req.destroy();
      resolve(ok);
    };

    req.on('connect', (res, socket) => {
      socket.destroy();
      finish(res.statusCode === 200);
    });
    req.on('timeout', () => finish(false));
    req.on('error', () => finish(false));
    req.end();
  });
}

/**
 * Testa se um proxy HTTP está respondendo e permitindo estabelecer túnel HTTPS autenticado (CONNECT).
 * Isso detecta proxies offline, timeouts e erros 407 (Proxy Authentication Required).
 */
export async function testProxyConnection(
  proxyUrlOrHost: string,
  port?: number,
  timeout = 3000
): Promise<boolean> {
  try {
    const { host, targetPort, authHeader } = parseProxyTarget(
      proxyUrlOrHost,
      port
    );
    if (!targetPort || isNaN(targetPort)) {
      return await testSocketFallback(host, targetPort, timeout);
    }
    return await testHttpConnectTunnel(host, targetPort, authHeader, timeout);
  } catch {
    return false;
  }
}

/**
 * Normaliza uma URL de proxy para comparação de host e porta
 */
function getProxyKey(proxyUrl: string): string {
  try {
    const parsed = new URL(proxyUrl);
    return `${parsed.hostname}:${parsed.port}`;
  } catch {
    return proxyUrl;
  }
}

/**
 * Busca próximo proxy disponível que não está em uso
 */
async function getNextAvailableProxy(
  currentProxyUrl: string
): Promise<string | null> {
  const currentKey = getProxyKey(currentProxyUrl);
  const availableProxies = await prisma.proxy.findMany({
    where: {
      isActive: true,
      inUse: false,
    },
    orderBy: { createdAt: 'asc' },
  });

  for (const proxy of availableProxies) {
    const proxyKey = getProxyKey(proxy.url);
    if (proxyKey === currentKey) continue;

    const isAlive = await testProxyConnection(proxy.url);
    if (isAlive) {
      // Atualizar localização se ainda não tem
      if (!proxy.country || !proxy.city) {
        const location = await getProxyLocation(proxy.url);
        await prisma.proxy.update({
          where: { id: proxy.id },
          data: {
            country: location.country,
            city: location.city,
            lastCheck: new Date(),
          },
        });
      }
      return proxy.url;
    }
  }

  return null;
}

/**
 * Rotaciona proxy de um chip automaticamente
 */
async function rotateChipProxy(
  instanceName: string,
  oldProxyUrl: string
): Promise<boolean> {
  const nextProxy = await getNextAvailableProxy(oldProxyUrl);
  if (!nextProxy) {
    logger.warn(
      `[ProxyHealer] Nenhum proxy disponível para rotacionar chip ${instanceName}`
    );
    return false;
  }

  await prisma.whatsAppInstance.update({
    where: { name: instanceName },
    data: { proxy: nextProxy },
  });

  // Marcar proxies como inUse/não-inUse
  await prisma.proxy.updateMany({
    where: { url: oldProxyUrl },
    data: { inUse: false },
  });
  await prisma.proxy.updateMany({
    where: { url: nextProxy },
    data: { inUse: true },
  });

  logger.info(
    `[ProxyHealer] Proxy rotacionado para chip ${instanceName}: ${getProxyKey(oldProxyUrl)} → ${getProxyKey(nextProxy)}`
  );
  return true;
}

/**
 * Verificação periódica de proxies das instâncias (somente leitura).
 * Testa se o proxy configurado em cada instância responde e tunela para o
 * WhatsApp; se estiver offline, apenas registra no log — a troca é manual,
 * feita na tela de Conexões.
 */
export async function runProxySelfHealer(): Promise<void> {
  try {
    const instances = await prisma.whatsAppInstance.findMany({
      where: { proxy: { not: null } },
    });

    if (instances.length === 0) return;

    logger.info(
      `[ProxyHealer] Iniciando verificação de proxy para ${instances.length} instâncias...`
    );

    const failedProxies: Array<{ chip: string; proxy: string }> = [];
    let successfulRotations = 0;

    for (const inst of instances) {
      if (!inst.proxy) continue;

      const currentKey = getProxyKey(inst.proxy);
      const isAlive = await testProxyConnection(inst.proxy);

      if (isAlive) {
        logger.info(
          `[ProxyHealer] Proxy OK para a instância ${inst.name}: ${currentKey}`
        );
      } else {
        logger.warn(
          `[ProxyHealer] ⚠️ Proxy OFFLINE detectado para a instância ${inst.name} (${currentKey}). Tentando rotação automática...`
        );

        const rotated = await rotateChipProxy(inst.name, inst.proxy);
        if (rotated) {
          successfulRotations++;
          logger.info(`[ProxyHealer] Rotação bem-sucedida para ${inst.name}`);
        } else {
          failedProxies.push({ chip: inst.name, proxy: currentKey });
        }
      }
    }

    // Alerta apenas se 3+ chips falharam rotação (situação crítica)
    if (failedProxies.length >= 3) {
      const chipList = failedProxies
        .map((f) => `• ${f.chip}: ${f.proxy}`)
        .join('\n');
      await sendSystemAlert(
        `🚨 *CRÍTICO: Múltiplos Proxies Offline*\n\n` +
        `${failedProxies.length} chips sem proxy disponível:\n${chipList}\n\n` +
        `Configure novos proxies urgente na tela de Proxies.`
      );
    }
  } catch (error: unknown) {
    logger.error('[ProxyHealer] Erro na verificação de proxies:', {
      error: error instanceof Error ? error.message : String(error),
    });
  }
}
