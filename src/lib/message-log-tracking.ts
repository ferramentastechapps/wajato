import { prisma } from './prisma';
import { logger } from './logger';

/**
 * Grava metadados de rastreio (chip e variação da Saudação Base) em MessageLog.
 * Usa SQL parametrizado para funcionar independentemente de regeneração do Prisma Client
 * enquanto processos Node mantêm o engine DLL em uso.
 */
export async function recordMessageLogMainInstance(
  messageLogId: string,
  instanceName: string | null | undefined
): Promise<void> {
  if (!instanceName) return;
  try {
    await prisma.$executeRaw`
      UPDATE "MessageLog"
      SET "instanceName" = ${instanceName}
      WHERE "id" = ${messageLogId}
    `;
  } catch (err: unknown) {
    logger.warn(
      '[Tracking] Não foi possível gravar instanceName no MessageLog',
      {
        messageLogId,
        error: err instanceof Error ? err.message : String(err),
      }
    );
  }
}

export async function recordMessageLogHookTracking(params: {
  messageLogId: string;
  hookInstanceName: string | null | undefined;
  hookVariantIndex: number;
  hookVariantText: string;
}): Promise<void> {
  const { messageLogId, hookInstanceName, hookVariantIndex, hookVariantText } =
    params;
  try {
    await prisma.$executeRaw`
      UPDATE "MessageLog"
      SET "hookInstanceName" = ${hookInstanceName ?? null},
          "hookVariantIndex" = ${hookVariantIndex},
          "hookVariantText" = ${hookVariantText}
      WHERE "id" = ${messageLogId}
    `;
  } catch (err: unknown) {
    logger.warn(
      '[Tracking] Não foi possível gravar rastreio do gancho no MessageLog',
      {
        messageLogId,
        error: err instanceof Error ? err.message : String(err),
      }
    );
  }
}
