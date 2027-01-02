import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import {
  getProxyDedupeKey,
  getProxyFingerprintKeys,
  normalizeProxyUrl,
  syncProxyInUseFlags,
} from '@/lib/proxy-allocation';

export async function listProxies() {
  const [proxies, instances] = await Promise.all([
    prisma.proxy.findMany({
      orderBy: [{ isActive: 'desc' }, { inUse: 'asc' }, { createdAt: 'asc' }],
    }),
    prisma.whatsAppInstance.findMany({
      where: { proxy: { not: null } },
      select: { name: true, proxy: true },
    }),
  ]);

  const usedByKey = new Map<string, string>();
  for (const inst of instances) {
    if (!inst.proxy) continue;
    for (const key of getProxyFingerprintKeys(inst.proxy)) {
      if (!usedByKey.has(key)) {
        usedByKey.set(key, inst.name);
      }
    }
  }

  // Marks older entries sharing the same canonical dedupe key as duplicates
  const newestByDedupeKey = new Map<string, string>();
  for (const p of proxies) {
    const dedupeKey = getProxyDedupeKey(p.url);
    if (!dedupeKey) continue;
    const currentId = newestByDedupeKey.get(dedupeKey);
    if (!currentId) {
      newestByDedupeKey.set(dedupeKey, p.id);
    } else {
      const current = proxies.find((item) => item.id === currentId);
      if (current && p.createdAt > current.createdAt) {
        newestByDedupeKey.set(dedupeKey, p.id);
      }
    }
  }

  return proxies.map((p) => {
    const keys = getProxyFingerprintKeys(p.url);
    const usedBy =
      keys.map((k) => usedByKey.get(k)).find((name) => Boolean(name)) ?? null;
    const dedupeKey = getProxyDedupeKey(p.url);
    const isDuplicate = Boolean(
      dedupeKey && newestByDedupeKey.get(dedupeKey) !== p.id
    );
    return {
      ...p,
      inUse: Boolean(usedBy),
      usedBy,
      isDuplicate,
    };
  });
}

async function tryCreateSingleProxy(
  rawUrl: string,
  knownKeys: Set<string>
): Promise<
  | { proxy: Awaited<ReturnType<typeof prisma.proxy.create>> }
  | { error: { url: string; error: string } }
> {
  const trimmedUrl = normalizeProxyUrl(rawUrl);
  if (!trimmedUrl.match(/^(https?|socks5):\/\/.+/i)) {
    return {
      error: {
        url: rawUrl.trim(),
        error: 'Formato inválido (use http://, https:// ou socks5://)',
      },
    };
  }

  const fingerprintKeys = getProxyFingerprintKeys(trimmedUrl);
  if (fingerprintKeys.some((k) => knownKeys.has(k))) {
    return { error: { url: trimmedUrl, error: 'Proxy já cadastrado' } };
  }

  try {
    const existing = await prisma.proxy.findUnique({
      where: { url: trimmedUrl },
    });
    if (existing) {
      return { error: { url: trimmedUrl, error: 'Proxy já cadastrado' } };
    }

    const proxy = await prisma.proxy.create({ data: { url: trimmedUrl } });
    for (const k of fingerprintKeys) knownKeys.add(k);
    return { proxy };
  } catch (err: unknown) {
    return {
      error: {
        url: trimmedUrl,
        error: err instanceof Error ? err.message : 'Erro ao criar proxy',
      },
    };
  }
}

export async function createProxiesBatch(urls: string[]) {
  const created = [];
  const errors: Array<{ url: string; error: string }> = [];

  const existingProxies = await prisma.proxy.findMany({
    select: { url: true },
  });
  const knownKeys = new Set(
    existingProxies.flatMap((p) => getProxyFingerprintKeys(p.url))
  );

  for (const rawUrl of urls) {
    const result = await tryCreateSingleProxy(rawUrl, knownKeys);
    if ('proxy' in result) {
      created.push(result.proxy);
    } else {
      errors.push(result.error);
    }
  }

  return { created, errors };
}

export async function deleteUnusedProxies() {
  await syncProxyInUseFlags();
  return prisma.proxy.deleteMany({ where: { inUse: false } });
}

export async function findProxyById(id: string) {
  return prisma.proxy.findUnique({ where: { id } });
}

export async function updateProxyById(
  id: string,
  data: Prisma.ProxyUpdateInput
) {
  return prisma.proxy.update({ where: { id }, data });
}

export async function deleteProxyById(id: string) {
  return prisma.proxy.delete({ where: { id } });
}
