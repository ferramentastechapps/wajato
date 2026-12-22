import { Prisma } from '@prisma/client';
import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import {
  clearChipUnrepliedPausedAt,
  recordChipHealthEvent,
} from '@/lib/chip-protection-telemetry';
import { logger } from '@/lib/logger';
import {
  findInstanceByName,
  updateInstanceFieldsByName,
} from '@/lib/repositories/whatsapp-repository';

type Params = { params: Promise<{ name: string }> };

function buildProtectionUpdate(body: {
  unrepliedBlockEnabled?: unknown;
  maxUnrepliedLimit?: unknown;
  resetUnrepliedCount?: unknown;
}):
  | {
      data: Prisma.WhatsAppInstanceUpdateInput;
      shouldClearPausedAt: boolean;
      wasManualReset: boolean;
    }
  | { error: string } {
  const updateData: Prisma.WhatsAppInstanceUpdateInput = {};
  let shouldClearPausedAt = false;
  let wasManualReset = false;

  if (typeof body.unrepliedBlockEnabled === 'boolean') {
    updateData.unrepliedBlockEnabled = body.unrepliedBlockEnabled;
    if (!body.unrepliedBlockEnabled) {
      updateData.unrepliedMsgCount = 0;
      shouldClearPausedAt = true;
    }
  }
  if (body.resetUnrepliedCount === true) {
    updateData.unrepliedMsgCount = 0;
    shouldClearPausedAt = true;
    wasManualReset = true;
  }
  if (typeof body.maxUnrepliedLimit === 'number') {
    if (body.maxUnrepliedLimit < 1 || body.maxUnrepliedLimit > 1000) {
      return {
        error: 'O limite de mensagens sem resposta deve ser entre 1 e 1000',
      };
    }
    updateData.maxUnrepliedLimit = body.maxUnrepliedLimit;
  }
  return { data: updateData, shouldClearPausedAt, wasManualReset };
}

async function applyProtectionTelemetry(
  name: string,
  parsed: { shouldClearPausedAt: boolean; wasManualReset: boolean },
  healthScore: number
) {
  if (parsed.shouldClearPausedAt) {
    await clearChipUnrepliedPausedAt(name);
  }
  if (parsed.wasManualReset) {
    await recordChipHealthEvent(name, {
      type: 'UNREPLIED_RESET',
      reason: 'Contador de mensagens sem resposta zerado manualmente',
      delta: 0,
      previousScore: healthScore,
      newScore: healthScore,
      category: 'RECOVERY',
    });
  }
}

// PATCH — Atualiza as configurações de proteção anti-ban por falta de resposta de um chip específico
export async function PATCH(req: Request, { params }: Params) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const { name } = await params;
    const body = await req.json();
    const dbInst = await findInstanceByName(name);
    if (!dbInst) {
      return NextResponse.json(
        { error: 'Instância não encontrada' },
        { status: 404 }
      );
    }

    const parsed = buildProtectionUpdate(body);
    if ('error' in parsed) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const updated = await updateInstanceFieldsByName(name, parsed.data);
    await applyProtectionTelemetry(name, parsed, updated.healthScore);

    return NextResponse.json({
      success: true,
      unrepliedBlockEnabled: updated.unrepliedBlockEnabled,
      maxUnrepliedLimit: updated.maxUnrepliedLimit,
      unrepliedMsgCount: updated.unrepliedMsgCount,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Erro interno no servidor';
    logger.error('Erro ao atualizar configurações de proteção da instância', {
      message,
    });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
