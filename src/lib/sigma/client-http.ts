import {
  SigmaApiError,
  TokenForbiddenError,
  TokenForbiddenCode,
  RateLimitError,
  ValidationError,
} from './errors';
import {
  TokenForbiddenResponse,
  ValidationErrorResponse,
  SigmaErrorResponse,
} from './types';

export type SigmaRequestFn = <T>(
  method: string,
  path: string,
  options?: {
    query?: Record<string, string | number | boolean | undefined>;
    body?: unknown;
  }
) => Promise<T>;

export interface SigmaClientRuntimeState {
  baseUrl: string;
  token: string;
  fetchFn: typeof fetch;
  onRateLimit: (info: {
    limit?: number;
    remaining?: number;
    resetAt?: number;
  }) => void;
}

export async function executeSigmaRequest<T>(
  state: SigmaClientRuntimeState,
  method: string,
  path: string,
  options?: {
    query?: Record<string, string | number | boolean | undefined>;
    body?: unknown;
  }
): Promise<T> {
  if (!state.token) {
    state.token = process.env.SIGMA_API_TOKEN || '';
  }
  if (
    !state.baseUrl ||
    state.baseUrl === 'https://smartplaypainel.site/api/reseller-api/v1'
  ) {
    state.baseUrl = (
      process.env.SIGMA_API_BASE_URL ||
      state.baseUrl ||
      'https://smartplaypainel.site/api/reseller-api/v1'
    ).replace(/\/+$/, '');
  }

  if (!state.token) {
    throw new SigmaApiError(
      'Sigma API token is not configured. Set SIGMA_API_TOKEN in environment or pass to constructor.',
      401
    );
  }

  let url = `${state.baseUrl}${path.startsWith('/') ? path : `/${path}`}`;
  if (options?.query) {
    const searchParams = new URLSearchParams();
    for (const [key, value] of Object.entries(options.query)) {
      if (value !== undefined && value !== null) {
        searchParams.append(key, String(value));
      }
    }
    const qs = searchParams.toString();
    if (qs) {
      url += (url.includes('?') ? '&' : '?') + qs;
    }
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${state.token}`,
    Accept: 'application/json',
  };

  let bodyPayload: string | undefined;
  if (options?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    bodyPayload = JSON.stringify(options.body);
  }

  const response = await state.fetchFn(url, {
    method,
    headers,
    body: bodyPayload,
  });

  const limitHeader = response.headers.get('x-ratelimit-limit');
  const remainingHeader = response.headers.get('x-ratelimit-remaining');
  const resetHeader = response.headers.get('x-ratelimit-reset');
  const retryAfterHeader = response.headers.get('retry-after');

  const limit = limitHeader ? parseInt(limitHeader, 10) : undefined;
  const remaining = remainingHeader ? parseInt(remainingHeader, 10) : undefined;
  const resetAt = resetHeader ? parseInt(resetHeader, 10) : undefined;
  const retryAfter = retryAfterHeader
    ? parseInt(retryAfterHeader, 10)
    : undefined;

  state.onRateLimit({ limit, remaining, resetAt });

  if (!response.ok) {
    let errorData: any = null;
    try {
      errorData = await response.json();
    } catch {}

    if (response.status === 429) {
      throw new RateLimitError(
        (errorData as SigmaErrorResponse)?.message ||
          'Rate limit exceeded. Check retryAfter.',
        { limit, remaining, retryAfter, resetAt },
        errorData
      );
    }

    if (response.status === 403) {
      const forbidden = errorData as TokenForbiddenResponse | undefined;
      const code =
        (forbidden?.error as TokenForbiddenCode) || 'permission_denied';
      const msg =
        forbidden?.message ||
        'Access forbidden: insufficient scope or permission.';
      throw new TokenForbiddenError(msg, code, errorData);
    }

    if (response.status === 422) {
      const valError = errorData as ValidationErrorResponse | undefined;
      throw new ValidationError(
        valError?.message || 'Validation error in request payload.',
        valError?.errors,
        errorData
      );
    }

    const msg =
      (errorData as SigmaErrorResponse)?.message ||
      `Sigma API request failed with status ${response.status}`;
    throw new SigmaApiError(msg, response.status, errorData);
  }

  if (response.status === 204) {
    return undefined as unknown as T;
  }

  const json = await response.json();
  if (
    json &&
    typeof json === 'object' &&
    'data' in json &&
    !('meta' in json) &&
    !('pagination' in json)
  ) {
    return json.data as T;
  }

  return json as T;
}
