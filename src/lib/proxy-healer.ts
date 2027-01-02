import http from 'http';
import net from 'net';
import { evolutionApi } from './evolution';
import { prisma } from './prisma';
import { logger } from './logger';
import { sendSystemAlert } from './system-alert';
import { getProxyLocation } from './proxy-geolocation';
import {
  allocateUniqueFreeProxy,
  findProxyConflict,
  getProxyIdentityKey,
  syncProxyInUseFlags,
  withProxyAllocationLock,
} from './proxy-allocation';

function parseProxyTarget(
  proxyUrlOrHost: string,
  port?: number
): { host: string; targetPort: number; authHeader: string; isSocks: boolean } {
  if (
    proxyUrlOrHost.startsWith('http://') ||
    proxyUrlOrHost.startsWith('https://') ||
    proxyUrlOrHost.startsWith('socks5://') ||
    proxyUrlOrHost.startsWith('socks4://')
  ) {
    const parsed = new URL(proxyUrlOrHost);
    const isSocks = parsed.protocol.startsWith('socks');
    const authHeader =
      !isSocks && parsed.username && parsed.password
        ? 'Basic ' +
          Buffer.from(
            `${decodeURIComponent(parsed.username)}:${decodeURIComponent(parsed.password)}`
          ).toString('base64')
        : '';
    return {
      host: parsed.hostname,
      targetPort: Number(parsed.port),
      authHeader,
      isSocks,
    };
  }
  return {
    host: proxyUrlOrHost,
    targetPort: port || 80,
    authHeader: '',
    isSocks: false,
  };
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
    const { host, targetPort, authHeader, isSocks } = parseProxyTarget(
      proxyUrlOrHost,
      port
    );
    if (isSocks || !targetPort || isNaN(targetPort)) {
      return await testSocketFallback(host, targetPort, timeout);
    }
    return await testHttpConnectTunnel(host, targetPort, authHeader, timeout);
  } catch {
    return false;
  }
}

/**
 * Busca próximo proxy disponível que não está em uso por nenhuma instância
 */
async function getNextAvailableProxy(
  claimedKeys: Set<string>
): Promise<string | null> {
  const proxy = await allocateUniqueFreeProxy({
    excludeKeys: claimedKeys,
    verifyConnection: testProxyConnection,
  });
  if (!proxy) return null;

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

/**
 * Rotaciona proxy de um chip automaticamente garantindo exclusividade
 */
async function rotateChipProxy(
  instanceName: string,
  oldProxyUrl: string,
  claimedKeys: Set<string>
): Promise<boolean> {
  return withProxyAllocationLock(async () => {
    const nextProxy = await getNextAvailableProxy(claimedKeys);
    if (!nextProxy) {
      logger.warn(
        `[ProxyHealer] Nenhum proxy disponível para rotacionar chip ${instanceName}`
      );
      return false;
    }

    const conflict = await findProxyConflict(nextProxy, instanceName);
    if (conflict) {
      logger.warn(
        `[ProxyHealer] Proxy ${getProxyIdentityKey(nextProxy)} já em uso por ${conflict.instanceName}; abortando rotação duplicada.`
      );
      claimedKeys.add(getProxyIdentityKey(nextProxy));
      return false;
    }

    await prisma.whatsAppInstance.update({
      where: { name: instanceName },
      data: { proxy: nextProxy },
    });

    const nextKey = getProxyIdentityKey(nextProxy);
    if (nextKey) claimedKeys.add(nextKey);

    await syncProxyInUseFlags();

    try {
      await evolutionApi.setInstanceProxy(instanceName, nextProxy);
    } catch (gatewayErr: unknown) {
      logger.warn(
        `[ProxyHealer] Falha ao aplicar novo proxy no gateway para ${instanceName}`,
        {
          error:
            gatewayErr instanceof Error
              ? gatewayErr.message
              : String(gatewayErr),
        }
      );
    }

    logger.info(
      `[ProxyHealer] Proxy rotacionado para chip ${instanceName}: ${getProxyIdentityKey(oldProxyUrl)} → ${nextKey}`
    );
    return true;
  });
}

async function checkAndHealInstanceProxy(
  inst: { name: string; proxy: string | null },
  claimedKeys: Set<string>,
  failedProxies: Array<{ chip: string; proxy: string }>
): Promise<void> {
  if (!inst.proxy) return;

  const currentKey = getProxyIdentityKey(inst.proxy);
  const isAlive = await testProxyConnection(inst.proxy);
  if (isAlive) {
    logger.info(
      `[ProxyHealer] Proxy OK para a instância ${inst.name}: ${currentKey}`
    );
    return;
  }

  logger.warn(
    `[ProxyHealer] ⚠️ Proxy OFFLINE detectado para a instância ${inst.name} (${currentKey}). Tentando rotação automática...`
  );

  const rotated = await rotateChipProxy(inst.name, inst.proxy, claimedKeys);
  if (rotated) {
    logger.info(`[ProxyHealer] Rotação bem-sucedida para ${inst.name}`);
  } else {
    failedProxies.push({ chip: inst.name, proxy: currentKey });
  }
}

/**
 * Verificação periódica de proxies das instâncias.
 * Testa se o proxy configurado em cada instância responde e tunela para o
 * WhatsApp; se estiver offline, rotaciona para um proxy exclusivo livre.
 */
export async function runProxySelfHealer(): Promise<void> {
  try {
    await syncProxyInUseFlags();

    const instances = await prisma.whatsAppInstance.findMany({
      where: { proxy: { not: null } },
    });
    if (instances.length === 0) return;

    const claimedKeys = new Set(
      instances
        .map((i) => (i.proxy ? getProxyIdentityKey(i.proxy) : ''))
        .filter(Boolean)
    );

    logger.info(
      `[ProxyHealer] Iniciando verificação de proxy para ${instances.length} instâncias...`
    );

    const failedProxies: Array<{ chip: string; proxy: string }> = [];
    for (const inst of instances) {
      await checkAndHealInstanceProxy(inst, claimedKeys, failedProxies);
    }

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
