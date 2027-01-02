import { prisma } from './prisma';

let allocationChain: Promise<void> = Promise.resolve();

/**
 * Serializes proxy allocation/assignment operations in-process to prevent
 * concurrent requests from claiming the same proxy.
 */
export async function withProxyAllocationLock<T>(
  fn: () => Promise<T>
): Promise<T> {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const previous = allocationChain;
  allocationChain = previous.then(
    () => gate,
    () => gate
  );
  await previous;
  try {
    return await fn();
  } finally {
    release();
  }
}

/**
 * Normalizes a proxy input string into a canonical URL when possible.
 * Supports `host:port:user:pass` shorthand and trims trailing slashes.
 */
export function normalizeProxyUrl(rawProxy: string): string {
  const trimmed = rawProxy.trim();
  if (!trimmed) return '';

  let candidate = trimmed;
  if (!/^(https?|socks5):\/\//i.test(candidate)) {
    const parts = candidate.split(':');
    candidate =
      parts.length === 4
        ? `http://${parts[2]}:${parts[3]}@${parts[0]}:${parts[1]}`
        : `http://${candidate}`;
  }

  try {
    const parsed = new URL(candidate);
    const protocol = parsed.protocol.toLowerCase();
    const auth = parsed.username
      ? `${parsed.username}${parsed.password ? `:${parsed.password}` : ''}@`
      : '';
    const port = parsed.port ? `:${parsed.port}` : '';
    return `${protocol}//${auth}${parsed.hostname.toLowerCase()}${port}`;
  } catch {
    return candidate.replace(/\/+$/, '');
  }
}

/**
 * Returns a normalized host:port identity key so two URLs pointing to the
 * same proxy endpoint cannot be treated as distinct proxies.
 */
export function getProxyIdentityKey(proxyUrl: string): string {
  const normalized = normalizeProxyUrl(proxyUrl);
  if (!normalized) return '';
  try {
    const parsed = new URL(normalized);
    return `${parsed.hostname.toLowerCase()}:${parsed.port || ''}`;
  } catch {
    return normalized.toLowerCase();
  }
}

/**
 * Returns all fingerprint keys for a proxy:
 * - `host:<hostname>:<port>`
 * - `cred:<username>:<password>@<port>` when credentials and port are present
 *   (catches provider mirrors like sv2/sv3 pointing to the exact same exit tunnel).
 */
export function getProxyFingerprintKeys(proxyUrl: string): string[] {
  const normalized = normalizeProxyUrl(proxyUrl);
  if (!normalized) return [];
  try {
    const parsed = new URL(normalized);
    const keys = [`host:${parsed.hostname.toLowerCase()}:${parsed.port || ''}`];
    if (parsed.username && parsed.password && parsed.port) {
      keys.push(
        `cred:${decodeURIComponent(parsed.username)}:${decodeURIComponent(parsed.password)}@${parsed.port}`
      );
    }
    return keys;
  } catch {
    return [`raw:${normalized.toLowerCase()}`];
  }
}

/**
 * Returns the canonical deduplication key for grouping repeated proxies.
 * Uses credential+port when present so mirrors (e.g. sv2 vs sv3) group together.
 */
export function getProxyDedupeKey(proxyUrl: string): string {
  const keys = getProxyFingerprintKeys(proxyUrl);
  const credKey = keys.find((k) => k.startsWith('cred:'));
  return credKey ?? keys[0] ?? '';
}

function addKeysToSet(target: Set<string>, proxyUrl: string): void {
  for (const key of getProxyFingerprintKeys(proxyUrl)) {
    target.add(key);
  }
}

function hasAnyKeyInSet(set: Set<string>, proxyUrl: string): boolean {
  return getProxyFingerprintKeys(proxyUrl).some((k) => set.has(k));
}

/**
 * Checks whether any other WhatsAppInstance already uses this proxy
 * (matching host:port or credential+port fingerprint).
 */
export async function findProxyConflict(
  proxyUrl: string,
  excludeInstanceName?: string
): Promise<{ instanceName: string; proxy: string } | null> {
  const targetKeys = new Set(getProxyFingerprintKeys(proxyUrl));
  if (targetKeys.size === 0) return null;

  const instances = await prisma.whatsAppInstance.findMany({
    where: {
      proxy: { not: null },
      ...(excludeInstanceName ? { name: { not: excludeInstanceName } } : {}),
    },
    select: { name: true, proxy: true },
  });

  for (const inst of instances) {
    if (!inst.proxy) continue;
    if (hasAnyKeyInSet(targetKeys, inst.proxy)) {
      return { instanceName: inst.name, proxy: inst.proxy };
    }
  }

  return null;
}

/**
 * Reconciles Proxy.inUse flags in the Proxy table against actual
 * WhatsAppInstance.proxy assignments so stale flags never cause collisions
 * or block free proxies.
 */
export async function syncProxyInUseFlags(): Promise<void> {
  const [instances, proxies] = await Promise.all([
    prisma.whatsAppInstance.findMany({
      where: { proxy: { not: null } },
      select: { proxy: true },
    }),
    prisma.proxy.findMany({
      select: { id: true, url: true, inUse: true },
    }),
  ]);

  const usedUrls = new Set(
    instances
      .map((i) => (i.proxy ? normalizeProxyUrl(i.proxy) : ''))
      .filter(Boolean)
  );
  const usedHostKeys = new Set(
    instances
      .map((i) => (i.proxy ? getProxyIdentityKey(i.proxy) : ''))
      .filter(Boolean)
  );

  const idsToMarkUsed: string[] = [];
  const idsToMarkFree: string[] = [];

  for (const proxy of proxies) {
    const actuallyUsed =
      usedUrls.has(normalizeProxyUrl(proxy.url)) ||
      usedHostKeys.has(getProxyIdentityKey(proxy.url));
    if (actuallyUsed && !proxy.inUse) {
      idsToMarkUsed.push(proxy.id);
    } else if (!actuallyUsed && proxy.inUse) {
      idsToMarkFree.push(proxy.id);
    }
  }

  if (idsToMarkUsed.length > 0) {
    await prisma.proxy.updateMany({
      where: { id: { in: idsToMarkUsed } },
      data: { inUse: true },
    });
  }
  if (idsToMarkFree.length > 0) {
    await prisma.proxy.updateMany({
      where: { id: { in: idsToMarkFree } },
      data: { inUse: false },
    });
  }
}

function buildUsedFingerprintSet(
  instances: Array<{ proxy: string | null }>,
  excludeKeys?: Set<string>
): Set<string> {
  const usedKeys = new Set<string>();
  for (const rawKey of excludeKeys ?? []) {
    usedKeys.add(rawKey);
    if (!rawKey.includes(':') || !rawKey.startsWith('host:')) {
      usedKeys.add(`host:${rawKey}`);
    }
  }
  for (const inst of instances) {
    if (inst.proxy) addKeysToSet(usedKeys, inst.proxy);
  }
  return usedKeys;
}

/**
 * Finds the next active proxy not used by any WhatsAppInstance (and not in excludeKeys).
 */
export async function allocateUniqueFreeProxy(options?: {
  excludeKeys?: Set<string>;
  verifyConnection?: (url: string) => Promise<boolean>;
}): Promise<{
  id: string;
  url: string;
  country: string | null;
  city: string | null;
} | null> {
  const [instances, activeProxies] = await Promise.all([
    prisma.whatsAppInstance.findMany({
      where: { proxy: { not: null } },
      select: { proxy: true },
    }),
    prisma.proxy.findMany({
      where: { isActive: true },
      orderBy: { createdAt: 'asc' },
      select: { id: true, url: true, country: true, city: true },
    }),
  ]);

  const usedKeys = buildUsedFingerprintSet(instances, options?.excludeKeys);

  for (const proxy of activeProxies) {
    const keys = getProxyFingerprintKeys(proxy.url);
    if (keys.length === 0 || keys.some((k) => usedKeys.has(k))) continue;

    if (
      options?.verifyConnection &&
      !(await options.verifyConnection(proxy.url))
    ) {
      continue;
    }

    return proxy;
  }

  return null;
}
