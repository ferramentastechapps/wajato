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

const DEFAULT_SIGMA_BASE_URL =
  'https://smartplaypainel.site/api/reseller-api/v1';

function resolveRuntimeConfig(state: SigmaClientRuntimeState): void {
  if (!state.token) {
    state.token = process.env.SIGMA_API_TOKEN || '';
  }
  if (!state.baseUrl || state.baseUrl === DEFAULT_SIGMA_BASE_URL) {
    state.baseUrl = (
      process.env.SIGMA_API_BASE_URL ||
      state.baseUrl ||
      DEFAULT_SIGMA_BASE_URL
    ).replace(/\/+$/, '');
  }
  if (!state.token) {
    throw new SigmaApiError(
      'Sigma API token is not configured. Set SIGMA_API_TOKEN in environment or pass to constructor.',
      401
    );
  }
}

function buildSigmaRequestUrl(
  baseUrl: string,
  path: string,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const url = `${baseUrl}${path.startsWith('/') ? path : `/${path}`}`;
  if (!query) return url;

  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null) {
      searchParams.append(key, String(value));
    }
  }
  const qs = searchParams.toString();
  return qs ? `${url}${url.includes('?') ? '&' : '?'}${qs}` : url;
}

function errorMessageFromData(errorData: unknown, fallback: string): string {
  const msg = (errorData as SigmaErrorResponse | null)?.message;
  return msg || fallback;
}

function buildHttpErrorInstance(
  status: number,
  errorData: unknown,
  rateInfo: {
    limit?: number;
    remaining?: number;
    resetAt?: number;
    retryAfter?: number;
  }
): SigmaApiError {
  switch (status) {
    case 429:
      return new RateLimitError(
        errorMessageFromData(
          errorData,
          'Rate limit exceeded. Check retryAfter.'
        ),
        rateInfo,
        errorData
      );
    case 403: {
      const forbidden = errorData as TokenForbiddenResponse | null;
      return new TokenForbiddenError(
        errorMessageFromData(
          errorData,
          'Access forbidden: insufficient scope or permission.'
        ),
        (forbidden?.error as TokenForbiddenCode) || 'permission_denied',
        errorData
      );
    }
    case 422: {
      const valError = errorData as ValidationErrorResponse | null;
      return new ValidationError(
        errorMessageFromData(errorData, 'Validation error in request payload.'),
        valError?.errors,
        errorData
      );
    }
    default:
      return new SigmaApiError(
        errorMessageFromData(
          errorData,
          `Sigma API request failed with status ${status}`
        ),
        status,
        errorData
      );
  }
}

async function throwSigmaHttpError(
  response: Response,
  rateInfo: {
    limit?: number;
    remaining?: number;
    resetAt?: number;
    retryAfter?: number;
  }
): Promise<never> {
  const errorData: unknown = await response.json().catch(() => null);
  throw buildHttpErrorInstance(response.status, errorData, rateInfo);
}

function parseOptionalHeaderInt(
  response: Response,
  header: string
): number | undefined {
  const raw = response.headers.get(header);
  return raw ? parseInt(raw, 10) : undefined;
}

function extractRateHeaders(response: Response) {
  return {
    limit: parseOptionalHeaderInt(response, 'x-ratelimit-limit'),
    remaining: parseOptionalHeaderInt(response, 'x-ratelimit-remaining'),
    resetAt: parseOptionalHeaderInt(response, 'x-ratelimit-reset'),
    retryAfter: parseOptionalHeaderInt(response, 'retry-after'),
  };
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
  resolveRuntimeConfig(state);
  const url = buildSigmaRequestUrl(state.baseUrl, path, options?.query);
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

  const rateInfo = extractRateHeaders(response);
  state.onRateLimit(rateInfo);

  if (!response.ok) {
    return throwSigmaHttpError(response, rateInfo);
  }

  if (response.status === 204) {
    return undefined as unknown as T;
  }

  const json = (await response.json()) as unknown;
  if (
    json &&
    typeof json === 'object' &&
    'data' in json &&
    !('meta' in json) &&
    !('pagination' in json)
  ) {
    return (json as { data: T }).data;
  }

  return json as T;
}
