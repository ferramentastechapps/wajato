import { prisma } from './prisma';
import { logger } from './logger';
import { formatPhoneWithDdi55 } from './cineon-webhook';
import { advanceContactCrmStage } from './crm-pipeline';
import { getPhoneCandidates } from './repositories/subscription-repository';
import { detectAppKey, detectDeviceType } from './sigma-device-map';
import {
  panelLabel,
  parsePanelDate,
  type SubscriptionPanel,
} from './subscriptions';
import { toEndOfDayBRT } from './subscriptions-expiry';

const DEFAULT_TRIAL_DURATION_MS = 6 * 60 * 60 * 1000;

export interface CineonSiteTrialInput {
  phone: string;
  username: string;
  app?: string | null;
  panel?: string | null;
  dns?: string | null;
  expiresAt?: string | null;
  referralCode?: string | null;
  source?: string | null;
}

export interface CineonSiteTrialResult {
  contactId: string;
  subscriptionId: string;
  phone: string;
  panel: SubscriptionPanel;
  username: string;
  expiresAt: Date;
  deduplicated: boolean;
}

function sanitizeTagSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function resolveSiteTrialPanel(
  rawPanel?: string | null,
  rawApp?: string | null
): SubscriptionPanel {
  const panelLower = (rawPanel || '').trim().toLowerCase();
  if (panelLower.includes('plus')) return 'painel_plus';
  if (panelLower.includes('smart') || panelLower.includes('sigma')) {
    return 'smartplay';
  }
  const appLower = (rawApp || '').trim().toLowerCase();
  if (appLower.includes('unitv')) return 'smartplay';
  return 'painel_plus';
}

export function resolveSiteTrialExpiresAt(rawExpiresAt?: string | null): Date {
  const parsed = parsePanelDate(rawExpiresAt);
  if (parsed) return toEndOfDayBRT(parsed);
  return toEndOfDayBRT(new Date(Date.now() + DEFAULT_TRIAL_DURATION_MS));
}

export function buildSiteTrialTags(params: {
  existingTags?: string[];
  app?: string | null;
  source?: string | null;
}): string[] {
  const tags = new Set<string>(params.existingTags ?? []);
  tags.add('teste-gerado');

  if (params.app && params.app.trim()) {
    const deviceKey = detectDeviceType(params.app);
    const detected = detectAppKey(params.app, deviceKey);
    const appSlug = detected.startsWith('device-')
      ? sanitizeTagSlug(params.app)
      : detected;
    if (appSlug) tags.add(`app-${appSlug}`);
  }

  const sourceSlug = sanitizeTagSlug(params.source || 'site') || 'site';
  tags.add(`origem-${sourceSlug}`);

  return Array.from(tags);
}

async function resolveCineonCompanyId(): Promise<string | null> {
  const cineon = await prisma.company.findFirst({
    where: { name: { equals: 'CineON', mode: 'insensitive' } },
    select: { id: true },
  });
  if (cineon) return cineon.id;

  const fallback = await prisma.company.findFirst({
    where: { isDefault: true },
    select: { id: true },
  });
  return fallback?.id ?? null;
}

async function upsertSiteTrialContact(params: {
  normPhone: string;
  candidates: string[];
  app?: string | null;
  source?: string | null;
  referralCode?: string | null;
  notes: string;
  companyId: string | null;
}) {
  const existing = await prisma.contact.findFirst({
    where: { phone: { in: params.candidates } },
    select: { id: true, tags: true, companyId: true, referralCode: true },
  });

  const mergedTags = buildSiteTrialTags({
    existingTags: existing?.tags,
    app: params.app,
    source: params.source,
  });
  const cleanReferral = params.referralCode?.trim() || null;

  if (existing) {
    return prisma.contact.update({
      where: { id: existing.id },
      data: {
        tags: mergedTags,
        notes: params.notes,
        ...(!existing.companyId && params.companyId
          ? { companyId: params.companyId }
          : {}),
        ...(cleanReferral && existing.referralCode !== cleanReferral
          ? { referralCode: cleanReferral }
          : {}),
      },
      select: { id: true, phone: true },
    });
  }

  return prisma.contact.create({
    data: {
      phone: params.normPhone,
      tags: mergedTags,
      notes: params.notes,
      companyId: params.companyId,
      ...(cleanReferral ? { referralCode: cleanReferral } : {}),
    },
    select: { id: true, phone: true },
  });
}

async function upsertSiteTrialSubscription(params: {
  contactId: string;
  normPhone: string;
  candidates: string[];
  panel: SubscriptionPanel;
  username: string;
  planName: string | null;
  expiresAt: Date;
}): Promise<{ id: string; deduplicated: boolean }> {
  const existing = await prisma.subscription.findFirst({
    where: {
      phone: { in: params.candidates },
      username: params.username,
    },
    orderBy: { createdAt: 'desc' },
    select: { id: true, status: true, expiresAt: true, contactId: true },
  });

  if (existing) {
    const keepActive =
      existing.status === 'active' && existing.expiresAt.getTime() > Date.now();
    if (!keepActive) {
      await prisma.subscription.update({
        where: { id: existing.id },
        data: {
          contactId: existing.contactId ?? params.contactId,
          panel: params.panel,
          expiresAt: params.expiresAt,
          ...(params.planName ? { planName: params.planName } : {}),
          status: 'trial',
        },
      });
    }
    return { id: existing.id, deduplicated: true };
  }

  const created = await prisma.subscription.create({
    data: {
      contactId: params.contactId,
      phone: params.normPhone,
      panel: params.panel,
      username: params.username,
      planName: params.planName,
      connections: 1,
      expiresAt: params.expiresAt,
      status: 'trial',
    },
    select: { id: true },
  });
  return { id: created.id, deduplicated: false };
}

export async function registerCineonSiteTrial(
  input: CineonSiteTrialInput
): Promise<CineonSiteTrialResult> {
  const normPhone = formatPhoneWithDdi55(input.phone);
  const candidates = getPhoneCandidates(normPhone);
  const username = input.username.trim();
  const panel = resolveSiteTrialPanel(input.panel, input.app);
  const expiresAt = resolveSiteTrialExpiresAt(input.expiresAt);
  const notes = `Login ${panelLabel(panel)}: ${username}`;
  const planName = input.app?.trim()
    ? `Teste Site (${input.app.trim()})`
    : 'Teste Site';

  const companyId = await resolveCineonCompanyId();
  const contact = await upsertSiteTrialContact({
    normPhone,
    candidates,
    app: input.app,
    source: input.source,
    referralCode: input.referralCode,
    notes,
    companyId,
  });

  await advanceContactCrmStage({
    contactId: contact.id,
    phone: contact.phone,
    targetRole: 'TRIAL_GENERATED',
  });

  const sub = await upsertSiteTrialSubscription({
    contactId: contact.id,
    normPhone,
    candidates,
    panel,
    username,
    planName,
    expiresAt,
  });

  logger.info('[CineON Trial Webhook] Teste do site registrado no Wajato', {
    contactId: contact.id,
    subscriptionId: sub.id,
    phone: normPhone,
    panel,
    username,
    app: input.app ?? null,
    source: input.source ?? 'site',
    referralCode: input.referralCode ?? null,
    deduplicated: sub.deduplicated,
  });

  return {
    contactId: contact.id,
    subscriptionId: sub.id,
    phone: normPhone,
    panel,
    username,
    expiresAt,
    deduplicated: sub.deduplicated,
  };
}
