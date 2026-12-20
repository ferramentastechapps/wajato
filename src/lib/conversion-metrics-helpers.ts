import { inferFunnelRoleFromStageName } from './crm-pipeline-rules';

export interface ConversionContactMeta {
  id: string;
  phone: string;
  companyId: string | null;
  tags: string[];
  notes: string | null;
  stageName: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface ConversionSubscriptionRow {
  id: string;
  contactId: string | null;
  phone: string;
  status: string;
  username: string;
  planName: string | null;
  expiresAt: Date | string;
  trialInstanceName: string | null;
  warnedAt: Date | string | null;
  alertSentAt: Date | string | null;
  expiryNoticeSentAt: Date | string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
  contact: ConversionContactMeta | null;
}

export interface ConversionDispatchLogRow {
  contactId: string;
  contactPhone: string;
  hookSentAt: Date | string | null;
  sentAt: Date | string | null;
  hookRepliedAt: Date | string | null;
  repliedAt: Date | string | null;
  updatedAt: Date | string;
}

const LOGIN_NOTE_RE = /login\s+(painel\s+plus|smartplay|sigma)\s*:/i;
const NOTICE_BUMP_WINDOW_MS = 5_000;

export function normalizeCanonicalPhone(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return '';
  if (
    !digits.startsWith('55') &&
    (digits.length === 10 || digits.length === 11)
  ) {
    return `55${digits}`;
  }
  return digits;
}

function toTimestamp(val: Date | string | null | undefined): number | null {
  if (!val) return null;
  const ms = new Date(val).getTime();
  return Number.isFinite(ms) ? ms : null;
}

export function isWithinSinceDate(
  val: Date | string | null | undefined,
  sinceDate: Date | null
): boolean {
  if (!sinceDate) return true;
  const ms = toTimestamp(val);
  return ms !== null && ms >= sinceDate.getTime();
}

function parsePlanMonths(planName: string | null | undefined): number {
  const match = planName?.match(/(\d+)\s*m[eê]s/i);
  if (!match) return 1;
  const parsed = parseInt(match[1], 10);
  return Number.isFinite(parsed) && parsed >= 1 && parsed <= 24 ? parsed : 1;
}

function subtractMonths(dateVal: Date | string, months: number): Date | null {
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return null;
  const res = new Date(d.getTime());
  res.setUTCMonth(res.getUTCMonth() - months);
  return res;
}

export function contactHasTrialMarker(
  contact: Pick<ConversionContactMeta, 'tags' | 'notes'> | null | undefined
): boolean {
  if (!contact) return false;
  return (
    Boolean(contact.tags?.includes('teste-gerado')) ||
    Boolean(contact.notes && LOGIN_NOTE_RE.test(contact.notes))
  );
}

export function contactHasClientMarker(
  contact: Pick<ConversionContactMeta, 'tags' | 'stageName'> | null | undefined
): boolean {
  if (!contact) return false;
  if (contact.tags?.includes('assinante')) return true;
  return Boolean(
    contact.stageName &&
    inferFunnelRoleFromStageName(contact.stageName) === 'SIGNED_UP'
  );
}

export function isTrialOriginSubscription(
  sub: ConversionSubscriptionRow
): boolean {
  if (sub.status === 'trial' || sub.trialInstanceName) return true;
  if (/^teste/i.test(sub.username.trim())) return true;
  return contactHasTrialMarker(sub.contact);
}

export function isClientSubscription(sub: ConversionSubscriptionRow): boolean {
  if (sub.status === 'active') return true;
  return sub.status === 'expired' && contactHasClientMarker(sub.contact);
}

export function resolveClientConversionDate(
  sub: ConversionSubscriptionRow
): Date {
  const createdMs = toTimestamp(sub.createdAt) ?? Date.now();
  const updatedMs = toTimestamp(sub.updatedAt) ?? createdMs;

  const estimateFromExpiry = (): Date => {
    const months = parsePlanMonths(sub.planName);
    const est = subtractMonths(sub.expiresAt, months);
    const estMs = est?.getTime() ?? NaN;
    if (Number.isFinite(estMs) && estMs >= createdMs && estMs <= updatedMs) {
      return est as Date;
    }
    return new Date(createdMs);
  };

  if (sub.status === 'expired') return estimateFromExpiry();

  const noticeTimes = [sub.warnedAt, sub.expiryNoticeSentAt, sub.alertSentAt]
    .map(toTimestamp)
    .filter((t): t is number => t !== null);

  const bumpedByNotice = noticeTimes.some(
    (t) => Math.abs(updatedMs - t) <= NOTICE_BUMP_WINDOW_MS
  );
  return bumpedByNotice ? estimateFromExpiry() : new Date(updatedMs);
}

export type PersonResolver = (
  contactId: string | null,
  phone: string | null | undefined
) => string | null;

export function buildPersonResolver(
  subscriptions: ConversionSubscriptionRow[],
  contacts: ConversionContactMeta[],
  dispatchLogs: ConversionDispatchLogRow[]
): PersonResolver {
  const phoneToContactId = new Map<string, string>();
  const register = (contactId: string | null, phone: string | null) => {
    const canon = phone ? normalizeCanonicalPhone(phone) : '';
    if (contactId && canon && !phoneToContactId.has(canon)) {
      phoneToContactId.set(canon, contactId);
    }
  };

  for (const c of contacts) register(c.id, c.phone);
  for (const s of subscriptions) {
    register(s.contactId, s.contact?.phone || s.phone);
  }
  for (const l of dispatchLogs) register(l.contactId, l.contactPhone);

  return (contactId, phone) => {
    const canon = phone ? normalizeCanonicalPhone(phone) : '';
    const resolvedId =
      contactId || (canon ? phoneToContactId.get(canon) : undefined) || null;
    if (resolvedId) return `c:${resolvedId}`;
    return canon ? `p:${canon}` : null;
  };
}
