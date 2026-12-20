import { prisma } from '../prisma';
import { logger } from '../logger';
import { redisConnection } from '../redis';
import { expandBrazilianPhoneVariants } from '../chat-phone';
import type { ChatbotMediaAttachment } from './types';

export interface ProcessorOptions {
  /** companyId prioritário vindo da campanha associada ao contato (via message-worker) */
  companyId?: string | null;
  /** Mídias anexadas na mensagem ou acumuladas durante o debounce */
  mediaAttachments?: ChatbotMediaAttachment[];
  /** Quantidade de áudios que não puderam ser transcritos automaticamente */
  unparsedAudioCount?: number;
}

const lastResponseMap = new Map<string, number>();
export const inFlightPhones = new Set<string>();
const RATE_LIMIT_MS = 4_000;
const HOOK_COOLDOWN_SECONDS = 4;
const REDIS_COOLDOWN_PREFIX = 'wajato:hook_cooldown:';

const WAIT_POLL_MS = 500;
const WAIT_TIMEOUT_MS = 45_000;

const DEBOUNCE_DEFAULT_MS = 15_000;
let debounceMs = DEBOUNCE_DEFAULT_MS;
const debouncePending = new Map<
  string,
  {
    timer: ReturnType<typeof setTimeout>;
    phone: string;
    text: string;
    instanceName: string;
    opts: ProcessorOptions;
  }
>();

/**
 * Aguarda a vez deste telefone: trava livre E cooldown de 4s expirado.
 * Devolve false só se a trava não liberar dentro do timeout.
 */
export async function waitForTurn(normPhone: string): Promise<boolean> {
  const started = Date.now();
  while (Date.now() - started < WAIT_TIMEOUT_MS) {
    const busy = inFlightPhones.has(normPhone);
    const last = lastResponseMap.get(normPhone);
    const cooling = last !== undefined && Date.now() - last < RATE_LIMIT_MS;
    if (!busy && !cooling) return true;
    await new Promise((r) => setTimeout(r, WAIT_POLL_MS));
  }
  return !inFlightPhones.has(normPhone);
}

/**
 * Ativa o cooldown do chatbot para um telefone (usado após envio de template pós-gancho).
 */
export async function setChatbotCooldown(
  phone: string,
  durationSeconds: number = HOOK_COOLDOWN_SECONDS
): Promise<void> {
  const normPhone = phone.replace(/\D/g, '');
  lastResponseMap.set(
    normPhone,
    Date.now() + durationSeconds * 1000 - RATE_LIMIT_MS
  );
  try {
    await redisConnection.set(
      `${REDIS_COOLDOWN_PREFIX}${normPhone}`,
      '1',
      'EX',
      durationSeconds
    );
  } catch (err: unknown) {
    logger.warn?.('[Chatbot] Erro ao registrar cooldown no Redis', {
      phone: normPhone,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

/**
 * Verifica se um telefone está no período de resguardo pós-gancho/disparo de campanha.
 */
export async function isPhoneInCampaignCooldown(
  phone: string
): Promise<boolean> {
  const normPhone = phone.replace(/\D/g, '');
  const variants = expandBrazilianPhoneVariants(normPhone);
  const targets = variants.length > 0 ? variants : [normPhone];

  const last = lastResponseMap.get(normPhone);
  if (last && Date.now() - last < RATE_LIMIT_MS) {
    return true;
  }

  try {
    for (const target of targets) {
      const exists = await redisConnection.exists(
        `${REDIS_COOLDOWN_PREFIX}${target}`
      );
      if (exists === 1) return true;
    }
  } catch {}

  try {
    const cutoff = new Date(Date.now() - HOOK_COOLDOWN_SECONDS * 1000);
    const recentRepliedLog = await prisma.messageLog.findFirst({
      where: {
        contact: { phone: { in: targets } },
        hookStatus: 'REPLIED',
        hookRepliedAt: { gte: cutoff },
      },
      select: { id: true },
    });
    if (recentRepliedLog) {
      try {
        await redisConnection.set(
          `${REDIS_COOLDOWN_PREFIX}${normPhone}`,
          '1',
          'EX',
          HOOK_COOLDOWN_SECONDS
        );
      } catch {}
      return true;
    }
  } catch {}

  return false;
}

export function isRateLimited(phone: string): boolean {
  const normPhone = phone.replace(/\D/g, '');
  const last = lastResponseMap.get(normPhone);
  if (!last) return false;
  return Date.now() - last < RATE_LIMIT_MS;
}

export function markResponded(phone: string): void {
  const normPhone = phone.replace(/\D/g, '');
  lastResponseMap.set(normPhone, Date.now());
  if (lastResponseMap.size > 5000) {
    const cutoff = Date.now() - RATE_LIMIT_MS * 10;
    for (const [k, v] of lastResponseMap.entries()) {
      if (v < cutoff) lastResponseMap.delete(k);
    }
  }
}

export function _resetRateLimits(): void {
  lastResponseMap.clear();
  inFlightPhones.clear();
  for (const entry of debouncePending.values()) clearTimeout(entry.timer);
  debouncePending.clear();
}

/**
 * Cancela mensagens pendentes no debounce para os telefones informados
 * (ex.: quando um atendente responde manualmente antes da janela expirar).
 */
export function cancelDebouncedMessages(phones: string[]): void {
  for (const raw of phones) {
    const normPhone = raw.replace(/\D/g, '');
    if (!normPhone) continue;
    const entry = debouncePending.get(normPhone);
    if (entry) {
      clearTimeout(entry.timer);
      debouncePending.delete(normPhone);
    }
  }
}

/** Ajusta a janela do debounce (usado nos testes). */
export function _setDebounceMs(ms: number): void {
  debounceMs = ms;
}

export function enqueueDebouncedMessage(params: {
  phone: string;
  text: string;
  instanceName: string;
  opts: ProcessorOptions;
  onFlush: (
    phone: string,
    text: string,
    instanceName: string,
    opts: ProcessorOptions
  ) => Promise<void>;
}): void {
  const { phone, text, instanceName, opts, onFlush } = params;
  const normPhone = phone.replace(/\D/g, '');
  if (!text.trim() && !opts.mediaAttachments?.length) return;

  const schedule = () => {
    const entry = debouncePending.get(normPhone);
    if (!entry) return;
    clearTimeout(entry.timer);
    entry.timer = setTimeout(() => {
      debouncePending.delete(normPhone);
      onFlush(entry.phone, entry.text, entry.instanceName, entry.opts).catch(
        (err) => {
          logger.error(
            '[Chatbot] Erro ao processar mensagem após o debounce',
            err
          );
        }
      );
    }, debounceMs);
  };

  const existing = debouncePending.get(normPhone);
  if (existing) {
    existing.phone = phone;
    existing.text = [existing.text, text]
      .filter((part) => part && part.trim().length > 0)
      .join('\n');
    existing.instanceName = instanceName;
    existing.opts = {
      ...existing.opts,
      ...opts,
      companyId: opts.companyId ?? existing.opts.companyId,
      mediaAttachments: [
        ...(existing.opts.mediaAttachments || []),
        ...(opts.mediaAttachments || []),
      ],
    };
    schedule();
    return;
  }

  debouncePending.set(normPhone, {
    timer: setTimeout(() => {}, 0),
    phone,
    text,
    instanceName,
    opts,
  });
  schedule();
}
