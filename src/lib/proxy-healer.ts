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
import {
  clearLocalProxyCooldowns,
  isProxyInCooldown,
  markProxyCooldown,
  testProxyConnection,
  testProxyStability,
} from './proxy-probe';

export { clearLocalProxyCooldowns, testProxyConnection, testProxyStability };

/**
 * Busca próximo proxy disponível que não está em uso por nenhuma instância,
 * priorizando proxies fora de cooldown e validando estabilidade dupla.
 */
export async function findHealthyUniqueFreeProxy(
  claimedKeys: Set<string> = new Set()
): Promise<{
  id: string;
  url: string;
  country: string | null;
  city: string | null;
} | null> {
  const verifyCandidate = async (url: string): Promise<boolean> => {
    if (await isProxyInCooldown(url)) return false;
    return testProxyStability(url);
  };

  let proxy = await allocateUniqueFreeProxy({
    excludeKeys: claimedKeys,
    verifyConnection: verifyCandidate,
  });

  // Fallback caso todos os candidatos livres estejam em cooldown recente
  if (!proxy) {
    proxy = await allocateUniqueFreeProxy({
      excludeKeys: claimedKeys,
      verifyConnection: (url) => testProxyStability(url),
    });
  }

  return proxy;
}

async function getNextAvailableProxy(
  claimedKeys: Set<string>
): Promise<string | null> {
  const proxy = await findHealthyUniqueFreeProxy(claimedKeys);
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
  inst: { name: string; status?: string; phone?: string | null },
  oldProxyUrl: string,
  claimedKeys: Set<string>
): Promise<boolean> {
  return withProxyAllocationLock(async () => {
    const nextProxy = await getNextAvailableProxy(claimedKeys);
    if (!nextProxy) {
      logger.warn(
        `[ProxyHealer] Nenhum proxy disponível para rotacionar chip ${inst.name}`
      );
      return false;
    }

    const conflict = await findProxyConflict(nextProxy, inst.name);
    if (conflict) {
      logger.warn(
        `[ProxyHealer] Proxy ${getProxyIdentityKey(nextProxy)} já em uso por ${conflict.instanceName}; abortando rotação duplicada.`
      );
      claimedKeys.add(getProxyIdentityKey(nextProxy));
      return false;
    }

    await prisma.whatsAppInstance.update({
      where: { name: inst.name },
      data: { proxy: nextProxy },
    });

    const nextKey = getProxyIdentityKey(nextProxy);
    if (nextKey) claimedKeys.add(nextKey);

    await syncProxyInUseFlags();

    try {
      await evolutionApi.setInstanceProxy(inst.name, nextProxy);
      if (inst.status && inst.status !== 'CONNECTED' && inst.phone) {
        await evolutionApi.forceReconnectInstance?.(inst.name, inst.phone);
      }
    } catch (gatewayErr: unknown) {
      logger.warn(
        `[ProxyHealer] Falha ao aplicar novo proxy no gateway para ${inst.name}`,
        {
          error:
            gatewayErr instanceof Error
              ? gatewayErr.message
              : String(gatewayErr),
        }
      );
    }

    logger.info(
      `[ProxyHealer] Proxy rotacionado para chip ${inst.name}: ${getProxyIdentityKey(oldProxyUrl)} → ${nextKey}`
    );
    return true;
  });
}

async function checkAndHealInstanceProxy(
  inst: {
    name: string;
    proxy: string | null;
    status?: string;
    phone?: string | null;
  },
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
  await markProxyCooldown(inst.proxy);

  const rotated = await rotateChipProxy(inst, inst.proxy, claimedKeys);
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
