import http from 'http';
import net from 'net';
import { prisma } from './prisma';
import { logger } from './logger';

/**
 * Testa se um proxy HTTP está respondendo e permitindo estabelecer túnel HTTPS autenticado (CONNECT).
 * Isso detecta proxies offline, timeouts e erros 407 (Proxy Authentication Required).
 */
export function testProxyConnection(proxyUrlOrHost: string, port?: number, timeout = 5000): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      let host = proxyUrlOrHost;
      let targetPort = port || 80;
      let authHeader = '';

      if (proxyUrlOrHost.startsWith('http://') || proxyUrlOrHost.startsWith('https://')) {
        const parsed = new URL(proxyUrlOrHost);
        host = parsed.hostname;
        targetPort = Number(parsed.port);
        if (parsed.username && parsed.password) {
          authHeader = 'Basic ' + Buffer.from(`${decodeURIComponent(parsed.username)}:${decodeURIComponent(parsed.password)}`).toString('base64');
        }
      }

      // Se não tiver porta válida, faz fallback para teste de socket simples
      if (!targetPort || isNaN(targetPort)) {
        const socket = new net.Socket();
        socket.setTimeout(timeout);
        socket.connect(targetPort, host, () => {
          socket.destroy();
          resolve(true);
        });
        socket.on('error', () => { socket.destroy(); resolve(false); });
        socket.on('timeout', () => { socket.destroy(); resolve(false); });
        return;
      }

      const req = http.request({
        host,
        port: targetPort,
        method: 'CONNECT',
        path: 'web.whatsapp.com:443',
        headers: authHeader ? { 'Proxy-Authorization': authHeader } : {},
        timeout,
      });

      let resolved = false;

      req.on('connect', (res, socket) => {
        if (!resolved) {
          resolved = true;
          socket.destroy();
          req.destroy();
          resolve(res.statusCode === 200);
        }
      });

      req.on('timeout', () => {
        if (!resolved) {
          resolved = true;
          req.destroy();
          resolve(false);
        }
      });

      req.on('error', () => {
        if (!resolved) {
          resolved = true;
          req.destroy();
          resolve(false);
        }
      });

      req.end();
    } catch {
      resolve(false);
    }
  });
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
 * Verificação periódica de proxies das instâncias (somente leitura).
 * Testa se o proxy configurado em cada instância responde e tunela para o
 * WhatsApp; se estiver offline, apenas registra no log — a troca é manual,
 * feita na tela de Conexões. Nenhum proxy é substituído automaticamente e
 * nenhuma instância é reiniciada por esta rotina.
 */
export async function runProxySelfHealer(): Promise<void> {
  try {
    const instances = await prisma.whatsAppInstance.findMany({
      where: {
        proxy: { not: null },
      },
    });

    if (instances.length === 0) return;

    logger.info(`[ProxyHealer] Iniciando verificação de proxy para ${instances.length} instâncias...`);

    for (const inst of instances) {
      if (!inst.proxy) continue;

      const currentKey = getProxyKey(inst.proxy);

      // Testa se o proxy atual consegue autenticar e tunelar para o WhatsApp
      const isAlive = await testProxyConnection(inst.proxy);

      if (isAlive) {
        logger.info(`[ProxyHealer] Proxy OK para a instância ${inst.name}: ${currentKey}`);
      } else {
        logger.warn(`[ProxyHealer] ⚠️ Proxy OFFLINE/407 detectado para a instância ${inst.name} (${currentKey}). Substituição manual é necessária.`);
      }
    }
  } catch (error: any) {
    logger.error(`[ProxyHealer] Erro na verificação de proxies:`, error.message);
  }
}
