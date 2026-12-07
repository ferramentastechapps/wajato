import {
  CountReport,
  Coupon,
  CouponCreate,
  Customer,
  CustomerCreate,
  CustomerListParams,
  CustomerUpdate,
  DnsApply,
  DnsHistoryEntry,
  DnsMutation,
  DnsReplace,
  DnsRevertResult,
  DnsUpdate,
  GenericReportItem,
  Me,
  MembershipReport,
  OwnDnsEntry,
  OwnDnsUpdated,
  Package,
  PaginatedResponse,
  PaginationParams,
  Reseller,
  ResellerCreate,
  ResellerDnsEntry,
  ResellerUpdate,
  Server,
} from './types';
import { SigmaRequestFn } from './client-http';

export function buildSigmaResources(req: SigmaRequestFn) {
  return {
    me: {
      get: (): Promise<Me> => req<Me>('GET', '/me'),
      getDns: (): Promise<OwnDnsEntry[]> =>
        req<OwnDnsEntry[]>('GET', '/me/dns'),
      updateDns: (data: DnsUpdate): Promise<OwnDnsUpdated> =>
        req<OwnDnsUpdated>('PUT', '/me/dns', { body: data }),
    },

    packages: {
      list: (params?: PaginationParams): Promise<PaginatedResponse<Package>> =>
        req<PaginatedResponse<Package>>('GET', '/packages', {
          query: params as Record<
            string,
            string | number | boolean | undefined
          >,
        }),
    },

    servers: {
      list: (params?: PaginationParams): Promise<PaginatedResponse<Server>> =>
        req<PaginatedResponse<Server>>('GET', '/servers', {
          query: params as Record<
            string,
            string | number | boolean | undefined
          >,
        }),
    },

    coupons: {
      list: (params?: PaginationParams): Promise<PaginatedResponse<Coupon>> =>
        req<PaginatedResponse<Coupon>>('GET', '/coupons', {
          query: params as Record<
            string,
            string | number | boolean | undefined
          >,
        }),
      get: (couponId: string): Promise<Coupon> =>
        req<Coupon>('GET', `/coupons/${encodeURIComponent(couponId)}`),
      create: (data: CouponCreate): Promise<Coupon> =>
        req<Coupon>('POST', '/coupons', { body: data }),
      delete: (couponId: string): Promise<{ message?: string }> =>
        req<{ message?: string }>(
          'DELETE',
          `/coupons/${encodeURIComponent(couponId)}`
        ),
    },

    customers: {
      list: (
        params?: CustomerListParams
      ): Promise<PaginatedResponse<Customer>> =>
        req<PaginatedResponse<Customer>>('GET', '/customers', {
          query: params as Record<
            string,
            string | number | boolean | undefined
          >,
        }),
      create: (data: CustomerCreate): Promise<Customer> =>
        req<Customer>('POST', '/customers', { body: data }),
      getByUsername: (username: string): Promise<Customer> =>
        req<Customer>(
          'GET',
          `/customers/by-username/${encodeURIComponent(username)}`
        ),
      get: (customerId: string): Promise<Customer> =>
        req<Customer>('GET', `/customers/${encodeURIComponent(customerId)}`),
      update: (customerId: string, data: CustomerUpdate): Promise<Customer> =>
        req<Customer>('PUT', `/customers/${encodeURIComponent(customerId)}`, {
          body: data,
        }),
      delete: (customerId: string): Promise<{ message?: string }> =>
        req<{ message?: string }>(
          'DELETE',
          `/customers/${encodeURIComponent(customerId)}`
        ),
      renew: (
        customerId: string,
        data?: { package_id?: string; connections?: number }
      ): Promise<Customer> =>
        req<Customer>(
          'POST',
          `/customers/${encodeURIComponent(customerId)}/renew`,
          { body: data || {} }
        ),
      changeConnections: (
        customerId: string,
        connections: number
      ): Promise<Customer> =>
        req<Customer>(
          'PUT',
          `/customers/${encodeURIComponent(customerId)}/connections`,
          {
            body: { connections },
          }
        ),
      addCourtesyDays: (customerId: string, days: number): Promise<Customer> =>
        req<Customer>(
          'POST',
          `/customers/${encodeURIComponent(customerId)}/courtesy-days`,
          { body: { days } }
        ),
      changePackage: (
        customerId: string,
        packageId: string
      ): Promise<Customer> =>
        req<Customer>(
          'PUT',
          `/customers/${encodeURIComponent(customerId)}/package`,
          {
            body: { package_id: packageId },
          }
        ),
      migrateServer: (
        customerId: string,
        data: { server_id: string; package_id: string }
      ): Promise<Customer> =>
        req<Customer>(
          'PUT',
          `/customers/${encodeURIComponent(customerId)}/server-migration`,
          { body: data }
        ),
      resync: (customerId: string): Promise<Customer> =>
        req<Customer>(
          'POST',
          `/customers/${encodeURIComponent(customerId)}/resync`
        ),
    },

    resellers: {
      list: (params?: PaginationParams): Promise<PaginatedResponse<Reseller>> =>
        req<PaginatedResponse<Reseller>>('GET', '/resellers', {
          query: params as Record<
            string,
            string | number | boolean | undefined
          >,
        }),
      create: (data: ResellerCreate): Promise<Reseller> =>
        req<Reseller>('POST', '/resellers', { body: data }),
      get: (resellerId: string): Promise<Reseller> =>
        req<Reseller>('GET', `/resellers/${encodeURIComponent(resellerId)}`),
      update: (resellerId: string, data: ResellerUpdate): Promise<Reseller> =>
        req<Reseller>('PUT', `/resellers/${encodeURIComponent(resellerId)}`, {
          body: data,
        }),
      addCredits: (resellerId: string, credits: number): Promise<Reseller> =>
        req<Reseller>(
          'POST',
          `/resellers/${encodeURIComponent(resellerId)}/credits/add`,
          { body: { credits } }
        ),
      removeCredits: (resellerId: string, credits: number): Promise<Reseller> =>
        req<Reseller>(
          'POST',
          `/resellers/${encodeURIComponent(resellerId)}/credits/remove`,
          {
            body: { credits },
          }
        ),
      rechargeCredits: (
        resellerId: string,
        credits: number
      ): Promise<Reseller> =>
        req<Reseller>(
          'POST',
          `/resellers/${encodeURIComponent(resellerId)}/credits/recharge`,
          {
            body: { credits },
          }
        ),
      dns: {
        list: (
          params?: PaginationParams
        ): Promise<PaginatedResponse<ResellerDnsEntry>> =>
          req<PaginatedResponse<ResellerDnsEntry>>('GET', '/resellers/dns', {
            query: params as Record<
              string,
              string | number | boolean | undefined
            >,
          }),
        update: (
          resellerId: string,
          data: DnsUpdate
        ): Promise<ResellerDnsEntry> =>
          req<ResellerDnsEntry>(
            'PUT',
            `/resellers/${encodeURIComponent(resellerId)}/dns`,
            { body: data }
          ),
        replace: (data: DnsReplace): Promise<DnsMutation> =>
          req<DnsMutation>('POST', '/resellers/dns/replace', { body: data }),
        apply: (data: DnsApply): Promise<DnsMutation> =>
          req<DnsMutation>('POST', '/resellers/dns/apply', { body: data }),
        history: (
          params?: PaginationParams
        ): Promise<PaginatedResponse<DnsHistoryEntry>> =>
          req<PaginatedResponse<DnsHistoryEntry>>(
            'GET',
            '/resellers/dns/history',
            {
              query: params as Record<
                string,
                string | number | boolean | undefined
              >,
            }
          ),
        revert: (batchId: string): Promise<DnsRevertResult> =>
          req<DnsRevertResult>(
            'POST',
            `/resellers/dns/history/${encodeURIComponent(batchId)}/revert`
          ),
      },
    },

    reports: {
      customersCount: (): Promise<CountReport> =>
        req<CountReport>('GET', '/reports/customers-count'),
      resellersCount: (): Promise<CountReport> =>
        req<CountReport>('GET', '/reports/resellers-count'),
      membership: (params?: PaginationParams): Promise<MembershipReport> =>
        req<MembershipReport>('GET', '/reports/membership', {
          query: params as Record<
            string,
            string | number | boolean | undefined
          >,
        }),
      lowCredits: (
        params?: PaginationParams
      ): Promise<PaginatedResponse<GenericReportItem>> =>
        req<PaginatedResponse<GenericReportItem>>(
          'GET',
          '/reports/low-credits',
          {
            query: params as Record<
              string,
              string | number | boolean | undefined
            >,
          }
        ),
      newResellers: (
        params?: PaginationParams
      ): Promise<PaginatedResponse<GenericReportItem>> =>
        req<PaginatedResponse<GenericReportItem>>(
          'GET',
          '/reports/new-resellers',
          {
            query: params as Record<
              string,
              string | number | boolean | undefined
            >,
          }
        ),
      expiring: (
        params?: PaginationParams
      ): Promise<PaginatedResponse<GenericReportItem>> =>
        req<PaginatedResponse<GenericReportItem>>('GET', '/reports/expiring', {
          query: params as Record<
            string,
            string | number | boolean | undefined
          >,
        }),
    },
  };
}
