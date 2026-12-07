import { setVapidDetails, sendNotification } from 'web-push';
import { prisma } from './prisma';
import { logger } from './logger';

/**
 * Web Push do PWA — notificações do painel nos aparelhos inscritos.
 *
 * Configuração (variáveis de ambiente, ver .env.example):
 *   VAPID_PUBLIC_KEY  — chave pública VAPID (também vai ao navegador)
 *   VAPID_PRIVATE_KEY — chave privada VAPID (só no servidor, NUNCA no git)
 *   VAPID_SUBJECT     — opcional: URL pública do app ou "mailto:..."
 *
 * Sem as chaves, tudo vira no-op silencioso (o painel funciona igual).
 */

const VAPID_PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY || '';
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY || '';
const VAPID_SUBJECT =
  process.env.VAPID_SUBJECT ||
  process.env.APP_URL ||
  'https://wajato.ftech-apps.com.br';

let configured = false;

export function isPushConfigured(): boolean {
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) return false;
  if (!configured) {
    setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
    configured = true;
  }
  return true;
}

export function getVapidPublicKey(): string {
  return VAPID_PUBLIC_KEY;
}

export interface PushSubscriptionInput {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

export async function savePushSubscription(
  userId: string,
  sub: PushSubscriptionInput,
  userAgent?: string | null
): Promise<void> {
  await prisma.pushSubscription.upsert({
    where: { endpoint: sub.endpoint },
    create: {
      userId,
      endpoint: sub.endpoint,
      p256dh: sub.keys.p256dh,
      auth: sub.keys.auth,
      userAgent: userAgent || null,
    },
    update: {
      userId,
      p256dh: sub.keys.p256dh,
      auth: sub.keys.auth,
      userAgent: userAgent || null,
    },
  });
}

export async function removePushSubscription(endpoint: string): Promise<void> {
  await prisma.pushSubscription.deleteMany({ where: { endpoint } });
}

interface PushPayload {
  title: string;
  body: string;
  url: string;
  tag?: string;
}

async function sendToAllSubscriptions(payload: PushPayload): Promise<void> {
  if (!isPushConfigured()) return;
  const subs = await prisma.pushSubscription.findMany();
  if (subs.length === 0) return;

  const body = JSON.stringify(payload);
  await Promise.allSettled(
    subs.map(async (s) => {
      try {
        await sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          body
        );
      } catch (err: unknown) {
        const pushErr = err as { statusCode?: number; message?: string };
        // 404/410 = inscrição expirada/revogada no serviço de push: limpa.
        if (pushErr?.statusCode === 404 || pushErr?.statusCode === 410) {
          await prisma.pushSubscription
            .delete({ where: { id: s.id } })
            .catch(() => {});
        } else {
          logger.error('[Push] Erro ao enviar notificação', {
            error: pushErr?.message,
            statusCode: pushErr?.statusCode,
          });
        }
      }
    })
  );
}

// ─── Notificação de nova mensagem de cliente ────────────────────────────────

// Anti-spam: no máximo 1 push por conversa a cada 60s (a conversa segue
// atualizando na tela; o push é só o "alguém chamou").
const lastPushByChat = new Map<string, number>();
const PUSH_THROTTLE_MS = 60_000;

// Telefones das próprias instâncias (chips da casa): conversa entre chips
// (aquecimento) NÃO é cliente e não gera push. Cache de 5 min.
let instancePhonesCache: { phones: string[]; at: number } = {
  phones: [],
  at: 0,
};

async function getInstancePhones(): Promise<string[]> {
  if (Date.now() - instancePhonesCache.at < 5 * 60_000) {
    return instancePhonesCache.phones;
  }
  try {
    const rows = await prisma.whatsAppInstance.findMany({
      select: { phone: true },
    });
    instancePhonesCache = {
      phones: rows
        .map((r) => (r.phone || '').replace(/\D/g, ''))
        .filter(Boolean),
      at: Date.now(),
    };
  } catch {
    // mantém o cache anterior
  }
  return instancePhonesCache.phones;
}

/** Compara telefones tolerando DDI (compara os 11 últimos dígitos). */
function samePhone(a: string, b: string): boolean {
  const da = a.replace(/\D/g, '');
  const db = b.replace(/\D/g, '');
  if (!da || !db) return false;
  if (da === db) return true;
  const ta = da.length > 11 ? da.slice(-11) : da;
  const tb = db.length > 11 ? db.slice(-11) : db;
  return ta === tb;
}

/**
 * Avisa os aparelhos inscritos que chegou mensagem nova de um cliente numa
 * conversa direta. Chamado pelo webhook (processo web). Nunca lança erro:
 * falhar aqui não pode derrubar o processamento da mensagem.
 */
export async function notifyNewInboundMessage(input: {
  instanceName: string;
  phone: string;
  pushName?: string | null;
  body?: string | null;
}): Promise<void> {
  try {
    if (!isPushConfigured()) return;
    if (!input.phone) return;

    const key = `${input.instanceName}|${input.phone}`;
    const now = Date.now();
    if (now - (lastPushByChat.get(key) || 0) < PUSH_THROTTLE_MS) return;

    const instancePhones = await getInstancePhones();
    if (instancePhones.some((p) => samePhone(p, input.phone))) return;

    lastPushByChat.set(key, now);

    await sendToAllSubscriptions({
      title: input.pushName?.trim() || `+${input.phone}`,
      body: (input.body || 'Nova mensagem').slice(0, 120),
      url: `/chat?phone=${input.phone}`,
      tag: `chat-${input.phone}`,
    });
  } catch (err: unknown) {
    logger.error('[Push] Erro em notifyNewInboundMessage', {
      error: err instanceof Error ? err.message : undefined,
    });
  }
}
