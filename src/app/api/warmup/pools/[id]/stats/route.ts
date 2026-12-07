import { NextResponse } from 'next/server';
import {
  findWarmupPoolForStats,
  findWarmupPoolLogsForStats,
} from '@/lib/repositories/warmup-pool-repository';
import { aggregateWarmupLogStats } from '@/lib/warmup-stats-helper';

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  try {
    const { id } = await params;
    const pool = await findWarmupPoolForStats(id);
    if (!pool) {
      return NextResponse.json(
        { error: 'Pool não encontrado' },
        { status: 404 }
      );
    }

    const logs = await findWarmupPoolLogsForStats(id);
    return NextResponse.json({
      pool,
      ...aggregateWarmupLogStats(logs),
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
