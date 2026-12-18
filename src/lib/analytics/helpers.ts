import {
  InboundMessageRow,
  REPLY_AFTER_TOLERANCE_SEC,
  REPLY_SENT_TOLERANCE_SEC,
  samePhone,
} from '../variant-replies';
import {
  AnalyticsLogInput,
  AnalyticsTemplateMeta,
  HookRole,
  LEGACY_HOOK_LABEL,
} from './types';

const BRAZIL_TZ = 'America/Sao_Paulo';
const MAX_VALID_RESPONSE_SEC = 7 * 24 * 3600;
export const MAX_REPLY_PREVIEWS = 25;

export function computeResponseSeconds(
  sentAt: Date | string | null | undefined,
  repliedAt: Date | string | null | undefined
): number | null {
  if (!sentAt || !repliedAt) return null;
  const s = new Date(sentAt).getTime();
  const r = new Date(repliedAt).getTime();
  if (!Number.isFinite(s) || !Number.isFinite(r)) return null;
  const diffSec = Math.round((r - s) / 1000);
  return diffSec >= 0 && diffSec <= MAX_VALID_RESPONSE_SEC ? diffSec : null;
}

export function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return Math.round(values.reduce((acc, v) => acc + v, 0) / values.length);
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return Math.round((sorted[mid - 1] + sorted[mid]) / 2);
  }
  return sorted[mid];
}

export function rate(num: number, den: number): number {
  return den > 0 ? num / den : 0;
}

function buildTemplateMatchRegex(templateText: string): RegExp | null {
  const trimmed = templateText.trim();
  if (!trimmed) return null;
  const tokenReplaced = trimmed
    .replace(/\{\{\s*(nome|name|link)\s*\}\}/gi, '__VAR_TOKEN__')
    .replace(/\{([^{}]+)\}/g, '__SPINTAX_TOKEN__');

  const escaped = tokenReplaced
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/__VAR_TOKEN__/g, '[\\s\\S]*?')
    .replace(/__SPINTAX_TOKEN__/g, '[\\s\\S]*?');

  try {
    return new RegExp(`^${escaped}$`, 'i');
  } catch {
    return null;
  }
}

interface HookResolution {
  hookText: string;
  role: HookRole;
  optionLabel: string;
}

function matchHookByText(
  cleaned: string,
  baseText: string,
  variants: string[]
): HookResolution | null {
  if (baseText && cleaned === baseText) {
    return {
      hookText: baseText,
      role: 'BASE',
      optionLabel: 'Saudação Base (Principal)',
    };
  }
  const exactIdx = variants.findIndex((v) => v && v === cleaned);
  if (exactIdx >= 0) {
    return {
      hookText: variants[exactIdx],
      role: 'VARIANT',
      optionLabel: `Variação #${exactIdx + 2}`,
    };
  }
  const baseRegex = baseText ? buildTemplateMatchRegex(baseText) : null;
  if (baseRegex && baseRegex.test(cleaned)) {
    return {
      hookText: baseText,
      role: 'BASE',
      optionLabel: 'Saudação Base (Principal)',
    };
  }
  for (let i = 0; i < variants.length; i++) {
    const varRegex = variants[i] ? buildTemplateMatchRegex(variants[i]) : null;
    if (varRegex && varRegex.test(cleaned)) {
      return {
        hookText: variants[i],
        role: 'VARIANT',
        optionLabel: `Variação #${i + 2}`,
      };
    }
  }
  return null;
}

function matchHookByIndex(
  hookVariantIndex: number | null | undefined,
  baseText: string,
  variants: string[]
): HookResolution | null {
  if (hookVariantIndex === 0 && baseText) {
    return {
      hookText: baseText,
      role: 'BASE',
      optionLabel: 'Saudação Base (Principal)',
    };
  }
  if (
    typeof hookVariantIndex === 'number' &&
    hookVariantIndex >= 1 &&
    variants[hookVariantIndex - 1]
  ) {
    return {
      hookText: variants[hookVariantIndex - 1],
      role: 'VARIANT',
      optionLabel: `Variação #${hookVariantIndex + 1}`,
    };
  }
  return null;
}

export function resolveCanonicalHook(
  rawText: string | null | undefined,
  hookVariantIndex: number | null | undefined,
  template: AnalyticsTemplateMeta | undefined
): HookResolution {
  const cleaned = rawText?.trim() || '';
  if (template) {
    const baseText = template.hookMessage?.trim() || '';
    const variants = (template.hookVariants || []).map((v) => v.trim());
    if (cleaned) {
      const byText = matchHookByText(cleaned, baseText, variants);
      if (byText) return byText;
    }
    const byIndex = matchHookByIndex(hookVariantIndex, baseText, variants);
    if (byIndex) return byIndex;
  }

  if (cleaned) {
    return {
      hookText: cleaned,
      role: 'CUSTOM',
      optionLabel: 'Saudação (texto anterior)',
    };
  }
  return {
    hookText: LEGACY_HOOK_LABEL,
    role: 'LEGACY',
    optionLabel: 'Histórico sem texto',
  };
}

function msgBelongsToPhone(msg: InboundMessageRow, phone: string): boolean {
  if (msg.phone && samePhone(msg.phone, phone)) return true;
  if (!msg.remoteJid.endsWith('@s.whatsapp.net')) return false;
  return samePhone(msg.remoteJid.split('@')[0], phone);
}

export function matchInboundReplyText(
  contactPhone: string,
  sentAt: Date | string | null,
  repliedAt: Date | string | null,
  inboundMessages: InboundMessageRow[]
): string | null {
  if (!sentAt || !repliedAt) return null;
  const sentSec = Math.floor(new Date(sentAt).getTime() / 1000);
  const repliedSec = Math.floor(new Date(repliedAt).getTime() / 1000);

  let best: InboundMessageRow | null = null;
  let bestDist = Infinity;

  for (const msg of inboundMessages) {
    const inRange =
      msg.timestamp >= sentSec - REPLY_SENT_TOLERANCE_SEC &&
      msg.timestamp <= repliedSec + REPLY_AFTER_TOLERANCE_SEC;
    if (!inRange || !msgBelongsToPhone(msg, contactPhone)) continue;

    const dist = Math.abs(msg.timestamp - repliedSec);
    if (
      dist < bestDist ||
      (dist === bestDist && best && msg.timestamp < best.timestamp)
    ) {
      best = msg;
      bestDist = dist;
    }
  }

  return best?.body || null;
}

export function getBrtHour(d: Date | string): number {
  const formatted = new Intl.DateTimeFormat('en-GB', {
    timeZone: BRAZIL_TZ,
    hour: '2-digit',
    hour12: false,
  }).format(new Date(d));
  const h = parseInt(formatted, 10);
  return Number.isFinite(h) ? h % 24 : 0;
}

export function isDeliveredStatus(log: AnalyticsLogInput): boolean {
  return Boolean(
    log.deliveredAt || log.status === 'DELIVERED' || log.status === 'READ'
  );
}

export function isReadStatus(log: AnalyticsLogInput): boolean {
  return Boolean(log.readAt || log.status === 'READ');
}

export function isContactReached(log: AnalyticsLogInput): boolean {
  return Boolean(log.sentAt || log.hookSentAt);
}
