import type { Proxy } from '@prisma/client';
import { evolutionApi } from './evolution';
import { logger } from './logger';
import { prisma } from './prisma';
import {
  getProxyDedupeKey,
  getProxyFingerprintKeys,
  syncProxyInUseFlags,
  withProxyAllocationLock,
} from './proxy-allocation';
import { testProxyConnection } from './proxy-healer';

export interface ProxyTransition {
  instanceName: string;
  fromProxy: string;
  toProxy: string;
}

export interface DeduplicateProxiesResult {
  removedProxies: number;
  reassignedInstances: ProxyTransition[];
  migratedInstances: ProxyTransition[];
  remainingTotal: number;
}

interface DedupeContext {
  keptProxies: Proxy[];
  claimedKeys: Set<string>;
  instanceProxyMap: Map<string, string>;
  migratedInstances: ProxyTransition[];
  reassignedInstances: ProxyTransition[];
}

function addFingerprints(set: Set<string>, proxyUrl: string): void {
  for (const key of getProxyFingerprintKeys(proxyUrl)) {
    set.add(key);
  }
}

async function assignInstanceProxy(
  instanceName: string,
  fromProxy: string,
  toProxy: string,
  ctx: DedupeContext
): Promise<void> {
  await prisma.whatsAppInstance.update({
    where: { name: instanceName },
    data: { proxy: toProxy },
  });
  try {
    await evolutionApi.setInstanceProxy(instanceName, toProxy);
  } catch (err: unknown) {
    logger.warn(
      `[ProxyDedupe] Proxy salvo no banco para ${instanceName}, mas falhou ao aplicar no gateway`,
      { error: err instanceof Error ? err.message : String(err) }
    );
  }
  ctx.instanceProxyMap.set(instanceName, toProxy);
  addFingerprints(ctx.claimedKeys, toProxy);
  void fromProxy;
}

async function pickHealthyFreeProxy(
  ctx: DedupeContext
): Promise<string | null> {
  const freeCandidates = ctx.keptProxies.filter((p) => {
    if (!p.isActive) return false;
    const keys = getProxyFingerprintKeys(p.url);
    return keys.length > 0 && !keys.some((k) => ctx.claimedKeys.has(k));
  });

  for (const candidate of freeCandidates) {
    if (await testProxyConnection(candidate.url)) {
      return candidate.url;
    }
  }
  return freeCandidates[0]?.url ?? null;
}

async function processDuplicateGroup(
  list: Proxy[],
  ctx: DedupeContext
): Promise<string[]> {
  const kept = list[0];
  const duplicates = list.slice(1);
  const groupKeys = new Set(
    list.flatMap((p) => getProxyFingerprintKeys(p.url))
  );

  const matching = [...ctx.instanceProxyMap.entries()]
    .filter(([, url]) =>
      getProxyFingerprintKeys(url).some((k) => groupKeys.has(k))
    )
    .map(([name, url]) => ({ name, url }));

  let primaryAssigned = matching.some((m) => m.url === kept.url);

  for (const inst of matching) {
    if (inst.url === kept.url) continue;

    if (!primaryAssigned) {
      await assignInstanceProxy(inst.name, inst.url, kept.url, ctx);
      ctx.migratedInstances.push({
        instanceName: inst.name,
        fromProxy: inst.url,
        toProxy: kept.url,
      });
      primaryAssigned = true;
      continue;
    }

    const nextFree = await pickHealthyFreeProxy(ctx);
    if (!nextFree) {
      logger.warn(
        `[ProxyDedupe] Sem proxy livre para substituir duplicado de ${inst.name}`
      );
      continue;
    }
    await assignInstanceProxy(inst.name, inst.url, nextFree, ctx);
    ctx.reassignedInstances.push({
      instanceName: inst.name,
      fromProxy: inst.url,
      toProxy: nextFree,
    });
  }

  return duplicates.map((d) => d.id);
}

async function reassignRemainingInstanceDuplicates(
  ctx: DedupeContext
): Promise<void> {
  const seenKeys = new Set<string>();
  for (const [name, url] of ctx.instanceProxyMap.entries()) {
    const dedupeKey = getProxyDedupeKey(url);
    if (!dedupeKey) continue;
    if (!seenKeys.has(dedupeKey)) {
      seenKeys.add(dedupeKey);
      continue;
    }

    const nextFree = await pickHealthyFreeProxy(ctx);
    if (!nextFree) continue;
    await assignInstanceProxy(name, url, nextFree, ctx);
    seenKeys.add(getProxyDedupeKey(nextFree));
    ctx.reassignedInstances.push({
      instanceName: name,
      fromProxy: url,
      toProxy: nextFree,
    });
  }
}

function buildDedupeContext(
  allProxies: Proxy[],
  allInstances: Array<{ name: string; proxy: string | null }>
): { groups: Map<string, Proxy[]>; ctx: DedupeContext } {
  const groups = new Map<string, Proxy[]>();
  for (const proxy of allProxies) {
    const key = getProxyDedupeKey(proxy.url);
    if (!key) continue;
    const list = groups.get(key) ?? [];
    list.push(proxy);
    groups.set(key, list);
  }

  const ctx: DedupeContext = {
    keptProxies: [...groups.values()].map((list) => list[0]),
    claimedKeys: new Set<string>(),
    instanceProxyMap: new Map<string, string>(),
    migratedInstances: [],
    reassignedInstances: [],
  };

  for (const inst of allInstances) {
    if (!inst.proxy) continue;
    ctx.instanceProxyMap.set(inst.name, inst.proxy);
    addFingerprints(ctx.claimedKeys, inst.proxy);
  }

  return { groups, ctx };
}

async function runDeduplication(): Promise<DeduplicateProxiesResult> {
  const [allProxies, allInstances] = await Promise.all([
    prisma.proxy.findMany({ orderBy: { createdAt: 'desc' } }),
    prisma.whatsAppInstance.findMany({
      where: { proxy: { not: null } },
      orderBy: { name: 'asc' },
      select: { name: true, proxy: true },
    }),
  ]);

  const { groups, ctx } = buildDedupeContext(allProxies, allInstances);

  const duplicateIdsToDelete: string[] = [];
  for (const list of groups.values()) {
    if (list.length > 1) {
      duplicateIdsToDelete.push(...(await processDuplicateGroup(list, ctx)));
    }
  }

  await reassignRemainingInstanceDuplicates(ctx);

  if (duplicateIdsToDelete.length > 0) {
    await prisma.proxy.deleteMany({
      where: { id: { in: duplicateIdsToDelete } },
    });
  }

  await syncProxyInUseFlags();
  const remainingTotal = await prisma.proxy.count();

  return {
    removedProxies: duplicateIdsToDelete.length,
    reassignedInstances: ctx.reassignedInstances,
    migratedInstances: ctx.migratedInstances,
    remainingTotal,
  };
}

export async function deduplicateProxies(): Promise<DeduplicateProxiesResult> {
  return withProxyAllocationLock(runDeduplication);
}
