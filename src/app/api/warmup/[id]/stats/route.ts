import { NextResponse } from 'next/server';
import {
  findWarmupCampaignForStats,
  findWarmupLogsForStats,
} from '@/lib/repositories/warmup-repository';
import { aggregateWarmupLogStats } from '@/lib/warmup-stats-helper';

type Params = { params: Promise<{ id: string }> };

// GET /api/warmup/[id]/stats — Métricas diárias detalhadas
export async function GET(_req: Request, { params }: Params) {
  try {
    const { id } = await params;
    const campaign = await findWarmupCampaignForStats(id);
    if (!campaign) {
      return NextResponse.json(
        { error: 'Campanha não encontrada' },
        { status: 404 }
      );
    }

    const logs = await findWarmupLogsForStats(id);
    return NextResponse.json({
      campaign,
      ...aggregateWarmupLogStats(logs),
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
