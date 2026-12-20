import { createHash } from 'crypto';
import { redisConnection } from './redis';
import { logger } from './logger';
import { expandBrazilianPhoneVariants } from './chat-phone';

const KEY_PREFIX = 'wajato:sentBySystem:';
const PENDING_PREFIX = 'wajato:sentPending:';
const PENDING_ANY_PREFIX = 'wajato:sentPendingAny:';
const TTL = 3600; // 1 hour in seconds
const PENDING_TTL = 30; // 30 seconds — protege contra race do webhook antes de registerSentMessage

function normalizeTargetPhone(rawPhone: string): string {
  const userPart = rawPhone.includes('@')
    ? rawPhone.split('@')[0].split(':')[0]
    : rawPhone;
  return userPart.replace(/\D/g, '');
}

function buildTextDigest(text?: string | null): string | null {
  const collapsed = (text || '').trim().replace(/\s+/g, ' ');
  if (!collapsed) return null;
  return createHash('sha256')
    .update(collapsed.slice(0, 160))
    .digest('hex')
    .slice(0, 16);
}

export const sentMessagesCache = {
  async add(messageId: string): Promise<void> {
    if (!messageId) return;
    try {
      await redisConnection.set(`${KEY_PREFIX}${messageId}`, '1', 'EX', TTL);
      logger.info(`[SentMessagesCache] Adicionado: ${messageId}`);
    } catch (err: unknown) {
      logger.error(
        '[SentMessagesCache] Erro ao adicionar no Redis:',
        err instanceof Error ? err : { error: String(err) }
      );
    }
  },

  async has(messageId: string): Promise<boolean> {
    if (!messageId) return false;
    try {
      const exists = await redisConnection.exists(`${KEY_PREFIX}${messageId}`);
      return exists === 1;
    } catch (err: unknown) {
      logger.error(
        '[SentMessagesCache] Erro ao checar no Redis:',
        err instanceof Error ? err : { error: String(err) }
      );
      return false;
    }
  },

  async delete(messageId: string): Promise<void> {
    if (!messageId) return;
    try {
      await redisConnection.del(`${KEY_PREFIX}${messageId}`);
    } catch (err: unknown) {
      logger.error(
        '[SentMessagesCache] Erro ao deletar no Redis:',
        err instanceof Error ? err : { error: String(err) }
      );
    }
  },

  /**
   * Registra antes do POST na Evolution que o sistema está enviando uma mensagem
   * para este telefone, evitando falso positivo de pausa manual caso o webhook
   * `SEND_MESSAGE`/`MESSAGES_UPSERT` chegue antes de `registerSentMessage`.
   */
  async markPendingSend(rawPhone: string, text?: string | null): Promise<void> {
    const cleanPhone = normalizeTargetPhone(rawPhone);
    if (cleanPhone.length < 8) return;
    const variants = expandBrazilianPhoneVariants(cleanPhone);
    const targets = variants.length > 0 ? variants : [cleanPhone];
    const digest = buildTextDigest(text);

    try {
      await Promise.all(
        targets.flatMap((v) => {
          const ops = [
            redisConnection.set(
              `${PENDING_ANY_PREFIX}${v}`,
              '1',
              'EX',
              PENDING_TTL
            ),
          ];
          if (digest) {
            ops.push(
              redisConnection.set(
                `${PENDING_PREFIX}${v}:${digest}`,
                '1',
                'EX',
                PENDING_TTL
              )
            );
          }
          return ops;
        })
      );
    } catch (err: unknown) {
      logger.warn('[SentMessagesCache] Erro ao marcar envio pendente', {
        phone: cleanPhone,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  },

  async hasPendingSend(
    rawPhone: string,
    text?: string | null
  ): Promise<boolean> {
    const cleanPhone = normalizeTargetPhone(rawPhone);
    if (cleanPhone.length < 8) return false;
    const variants = expandBrazilianPhoneVariants(cleanPhone);
    const targets = variants.length > 0 ? variants : [cleanPhone];
    const digest = buildTextDigest(text);

    try {
      const keys = digest
        ? targets.map((v) => `${PENDING_PREFIX}${v}:${digest}`)
        : targets.map((v) => `${PENDING_ANY_PREFIX}${v}`);
      for (const k of keys) {
        if ((await redisConnection.exists(k)) === 1) return true;
      }
      if (digest) {
        // Fallback caso o webhook traga texto truncado/alterado vs. envio original
        for (const v of targets) {
          if (
            (await redisConnection.exists(`${PENDING_ANY_PREFIX}${v}`)) === 1
          ) {
            return true;
          }
        }
      }
    } catch {
      return false;
    }
    return false;
  },
};
