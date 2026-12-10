import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export async function listProxies() {
  const proxies = await prisma.proxy.findMany({
    orderBy: [{ isActive: 'desc' }, { inUse: 'asc' }, { createdAt: 'asc' }],
  });

  // Busca chips usando proxies
  const instances = await prisma.whatsAppInstance.findMany({
    where: { proxy: { not: null } },
    select: { proxy: true },
  });

  const usedProxyUrls = new Set(
    instances.map((i) => i.proxy).filter((p): p is string => Boolean(p))
  );

  // Recalcula inUse baseado no uso real
  return proxies.map((p) => ({
    ...p,
    inUse: usedProxyUrls.has(p.url),
  }));
}

export async function createProxiesBatch(urls: string[]) {
  const created = [];
  const errors: Array<{ url: string; error: string }> = [];

  for (const rawUrl of urls) {
    const trimmedUrl = rawUrl.trim();
    if (!trimmedUrl.match(/^(https?|socks5):\/\/.+/i)) {
      errors.push({
        url: trimmedUrl,
        error: 'Formato inválido (use http://, https:// ou socks5://)',
      });
      continue;
    }

    try {
      const existing = await prisma.proxy.findUnique({
        where: { url: trimmedUrl },
      });
      if (existing) {
        errors.push({ url: trimmedUrl, error: 'Proxy já cadastrado' });
        continue;
      }

      const proxy = await prisma.proxy.create({ data: { url: trimmedUrl } });
      created.push(proxy);
    } catch (err: unknown) {
      errors.push({
        url: trimmedUrl,
        error: err instanceof Error ? err.message : 'Erro ao criar proxy',
      });
    }
  }

  return { created, errors };
}

export async function deleteUnusedProxies() {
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
