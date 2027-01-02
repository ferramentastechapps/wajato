import http from 'http';
import net from 'net';
import { getProxyIdentityKey } from './proxy-allocation';
import { redisConnection } from './redis';

const PROXY_COOLDOWN_PREFIX = 'proxy:healer:cooldown:';
const PROXY_COOLDOWN_TTL_SEC = 30 * 60; // 30 minutos de quarentena para proxies com falha/502
const localCooldownMap = new Map<string, number>();

export async function markProxyCooldown(proxyUrlOrKey: string): Promise<void> {
  const key = getProxyIdentityKey(proxyUrlOrKey) || proxyUrlOrKey;
  if (!key) return;
  localCooldownMap.set(key, Date.now() + PROXY_COOLDOWN_TTL_SEC * 1000);
  try {
    await redisConnection.set(
      `${PROXY_COOLDOWN_PREFIX}${key}`,
      String(Date.now()),
      'EX',
      PROXY_COOLDOWN_TTL_SEC
    );
  } catch {
    // fallback em memória já registrado acima
  }
}

export async function isProxyInCooldown(
  proxyUrlOrKey: string
): Promise<boolean> {
  const key = getProxyIdentityKey(proxyUrlOrKey) || proxyUrlOrKey;
  if (!key) return false;
  const localUntil = localCooldownMap.get(key);
  if (localUntil && localUntil > Date.now()) return true;
  if (localUntil && localUntil <= Date.now()) localCooldownMap.delete(key);

  try {
    const val = await redisConnection.get(`${PROXY_COOLDOWN_PREFIX}${key}`);
    return Boolean(val);
  } catch {
    return false;
  }
}

export function clearLocalProxyCooldowns(): void {
  localCooldownMap.clear();
}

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
 * Testa se um proxy candidato está estável (duas verificações seguidas com intervalo curto)
 * para evitar selecionar proxies instáveis que oscilam entre 200 e 502.
 */
export async function testProxyStability(
  proxyUrl: string,
  probes = 2,
  gapMs = 350
): Promise<boolean> {
  for (let i = 0; i < probes; i++) {
    const ok = await testProxyConnection(proxyUrl);
    if (!ok) {
      await markProxyCooldown(proxyUrl);
      return false;
    }
    if (i < probes - 1 && gapMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, gapMs));
    }
  }
  return true;
}
