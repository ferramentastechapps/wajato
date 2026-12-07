import { executeSigmaRequest, SigmaClientRuntimeState } from './client-http';
import { buildSigmaResources } from './client-resources';

export interface SigmaClientOptions {
  baseUrl?: string;
  token?: string;
  fetch?: typeof fetch;
}

export class SigmaClient {
  private runtimeState: SigmaClientRuntimeState;

  public lastRateLimit?: {
    limit?: number;
    remaining?: number;
    resetAt?: number;
  };

  public readonly me;
  public readonly packages;
  public readonly servers;
  public readonly coupons;
  public readonly customers;
  public readonly resellers;
  public readonly reports;

  constructor(options?: SigmaClientOptions) {
    this.runtimeState = {
      baseUrl: (
        options?.baseUrl ||
        process.env.SIGMA_API_BASE_URL ||
        'https://smartplaypainel.site/api/reseller-api/v1'
      ).replace(/\/+$/, ''),
      token: options?.token || process.env.SIGMA_API_TOKEN || '',
      fetchFn: options?.fetch || globalThis.fetch,
      onRateLimit: (info) => {
        this.lastRateLimit = info;
      },
    };

    const resources = buildSigmaResources((method, path, reqOptions) =>
      executeSigmaRequest(this.runtimeState, method, path, reqOptions)
    );
    this.me = resources.me;
    this.packages = resources.packages;
    this.servers = resources.servers;
    this.coupons = resources.coupons;
    this.customers = resources.customers;
    this.resellers = resources.resellers;
    this.reports = resources.reports;
  }
}
