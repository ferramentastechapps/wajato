/**
 * Detecta localização de proxy via IP lookup (ip-api.com - free, sem API key).
 */
import { logger } from './logger';

interface GeoLocationResponse {
  status: string;
  country?: string;
  city?: string;
  query?: string;
}

function extractHostFromProxyUrl(proxyUrl: string): string | null {
  try {
    const url = new URL(proxyUrl);
    return url.hostname;
  } catch {
    // Fallback: pode ser host:port direto
    const match = proxyUrl.match(/^([^:]+):\d+$/);
    return match ? match[1] : null;
  }
}

export async function getProxyLocation(proxyUrl: string): Promise<{
  country: string | null;
  city: string | null;
}> {
  const host = extractHostFromProxyUrl(proxyUrl);
  if (!host) {
    logger.warn('[ProxyGeo] URL de proxy inválida', { proxyUrl });
    return { country: null, city: null };
  }

  // ip-api.com free tier: 45 req/min
  const apiUrl = `http://ip-api.com/json/${host}?fields=status,country,city,query`;

  try {
    const res = await fetch(apiUrl, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) {
      logger.warn('[ProxyGeo] API retornou erro', { status: res.status, host });
      return { country: null, city: null };
    }

    const data = (await res.json()) as GeoLocationResponse;
    if (data.status !== 'success') {
      logger.warn('[ProxyGeo] Lookup falhou', { host, status: data.status });
      return { country: null, city: null };
    }

    return {
      country: data.country || null,
      city: data.city || null,
    };
  } catch (error: unknown) {
    logger.error('[ProxyGeo] Erro ao buscar localização', {
      host,
      error: error instanceof Error ? error.message : String(error),
    });
    return { country: null, city: null };
  }
}
