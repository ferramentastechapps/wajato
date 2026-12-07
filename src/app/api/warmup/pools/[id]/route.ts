import { NextResponse } from 'next/server';
import {
  deleteWarmupPoolRecord,
  findWarmupPoolById,
  findWarmupPoolDetails,
  updateWarmupPoolRecord,
} from '@/lib/repositories/warmup-pool-repository';
import {
  cancelWarmupPoolJobs,
  queuePoolMessage,
} from '@/lib/warmup-pool-queue';

type Params = { params: Promise<{ id: string }> };
type PoolRecord = NonNullable<Awaited<ReturnType<typeof findWarmupPoolById>>>;

async function handlePausePool(id: string, pool: PoolRecord) {
  if (pool.status !== 'RUNNING') {
    return NextResponse.json({ error: 'Pool não está ativo' }, { status: 400 });
  }
  await cancelWarmupPoolJobs(id);
  await updateWarmupPoolRecord(id, {
    status: 'PAUSED',
    restPeriodUntil: null,
  });
  return NextResponse.json({ success: true, message: 'Pool pausado.' });
}

async function handleResumePool(
  id: string,
  pool: PoolRecord,
  continuousMode?: boolean
) {
  const resumable = ['PAUSED', 'COMPLETED', 'STOPPED'];
  if (!resumable.includes(pool.status)) {
    return NextResponse.json({ error: 'Pool já está ativo' }, { status: 400 });
  }

  const isReactivating =
    pool.status === 'COMPLETED' || pool.currentDay >= pool.totalDays;
  const nextContinuous = isReactivating
    ? true
    : continuousMode !== undefined
      ? Boolean(continuousMode)
      : pool.continuousMode;

  await updateWarmupPoolRecord(id, {
    status: 'RUNNING',
    continuousMode: nextContinuous,
    restPeriodUntil: null,
    currentDay: isReactivating ? pool.totalDays : pool.currentDay,
    msgsSentToday: isReactivating ? 0 : pool.msgsSentToday,
    targetMsgsToday: isReactivating ? pool.maxMsgsPerDay : pool.targetMsgsToday,
    heatScore: isReactivating ? 100 : pool.heatScore,
  });

  await cancelWarmupPoolJobs(id);
  await queuePoolMessage(
    { poolId: id, isFirstMessageOfDay: isReactivating },
    15000,
    10000
  );

  return NextResponse.json({
    success: true,
    message: isReactivating
      ? 'Pool reativado em Modo Contínuo com sucesso!'
      : 'Pool retomado.',
  });
}

export async function GET(_req: Request, { params }: Params) {
  try {
    const { id } = await params;
    const pool = await findWarmupPoolDetails(id);
    if (!pool) {
      return NextResponse.json(
        { error: 'Pool não encontrado' },
        { status: 404 }
      );
    }
    return NextResponse.json(pool);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: Request, { params }: Params) {
  try {
    const { id } = await params;
    const { action, continuousMode } = await req.json();

    const pool = await findWarmupPoolById(id);
    if (!pool) {
      return NextResponse.json(
        { error: 'Pool não encontrado' },
        { status: 404 }
      );
    }

    if (continuousMode !== undefined && !action) {
      const updated = await updateWarmupPoolRecord(id, {
        continuousMode: Boolean(continuousMode),
      });
      return NextResponse.json({
        success: true,
        message: 'Modo contínuo atualizado.',
        pool: updated,
      });
    }

    if (action === 'pause') return await handlePausePool(id, pool);
    if (action === 'resume') {
      return await handleResumePool(id, pool, continuousMode);
    }
    if (action === 'stop') {
      await cancelWarmupPoolJobs(id);
      await updateWarmupPoolRecord(id, { status: 'STOPPED' });
      return NextResponse.json({ success: true, message: 'Pool encerrado.' });
    }

    return NextResponse.json(
      { error: 'Ação inválida. Use pause, resume ou stop.' },
      { status: 400 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: Params) {
  try {
    const { id } = await params;
    const pool = await findWarmupPoolById(id);
    if (!pool) {
      return NextResponse.json(
        { error: 'Pool não encontrado' },
        { status: 404 }
      );
    }

    await cancelWarmupPoolJobs(id);
    await deleteWarmupPoolRecord(id);
    return NextResponse.json({
      success: true,
      message: 'Pool removido com sucesso.',
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
