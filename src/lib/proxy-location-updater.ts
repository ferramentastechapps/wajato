/**
 * Script para popular localização de proxies já cadastrados sem country/city.
 * Roda sob demanda ou pode ser agendado no scheduler.
 */
import { prisma } from './prisma';
import { logger } from './logger';
import { getProxyLocation } from './proxy-geolocation';

export async function updateProxiesLocation(): Promise<void> {
  try {
    const proxiesWithoutLocation = await prisma.proxy.findMany({
      where: {
        OR: [
          { country: null },
          { city: null },
        ],
      },
    });

    if (proxiesWithoutLocation.length === 0) {
      logger.info('[ProxyGeo] Todos os proxies já têm localização');
      return;
    }

    logger.info(
      `[ProxyGeo] Atualizando localização de ${proxiesWithoutLocation.length} proxies...`
    );

    for (const proxy of proxiesWithoutLocation) {
      const location = await getProxyLocation(proxy.url);
      await prisma.proxy.update({
        where: { id: proxy.id },
        data: {
          country: location.country,
          city: location.city,
          lastCheck: new Date(),
        },
      });

      if (location.country || location.city) {
        logger.info(`[ProxyGeo] Localização atualizada: ${proxy.url} → ${location.city || 'N/A'}, ${location.country || 'N/A'}`);
      }

      // Rate limit: 45 req/min na API gratuita = ~1.3s entre requisições
      await new Promise((r) => setTimeout(r, 1400));
    }

    logger.info(`[ProxyGeo] ✅ Localização de ${proxiesWithoutLocation.length} proxies atualizada`);
  } catch (error: unknown) {
    logger.error('[ProxyGeo] Erro ao atualizar localização de proxies', {
      error: error instanceof Error ? error.message : String(error),
    });
  }
}
