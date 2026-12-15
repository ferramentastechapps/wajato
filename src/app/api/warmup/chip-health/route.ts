/**
 * GET /api/warmup/chip-health
 * Retorna o status de saúde de todos os chips com dados em tempo real
 * (health score, contadores diários e horários via Redis sliding window).
 */
import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { logger } from '@/lib/logger';
import { listWarmupInstancesOrdered } from '@/lib/repositories/warmup-repository';
import {
  getInstanceDailyCount,
  getInstanceHourlyCount,
} from '@/lib/warmup-rate-limiter';

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
  }

  try {
    const instances = await listWarmupInstancesOrdered();
    const enriched = await Promise.all(
      instances.map(async (inst) => {
        const [dailyCount, hourlyCount] = await Promise.all([
          getInstanceDailyCount(inst.name).catch(() => 0),
          getInstanceHourlyCount(inst.name).catch(() => 0),
        ]);

        return {
          id: inst.id,
          name: inst.name,
          status: inst.status,
          phone: inst.phone,
          profileName: inst.profileName,
          profilePicUrl: inst.profilePicUrl,
          healthScore: inst.healthScore,
          dailyMsgCount: Math.max(inst.dailyMsgCount ?? 0, dailyCount),
          hourlyMsgCount: hourlyCount,
          proxy: inst.proxy,
          updatedAt: inst.updatedAt,
        };
      })
    );

    return NextResponse.json(enriched);
  } catch (err: unknown) {
    logger.error('[chip-health] Erro', {
      message: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json(
      { error: 'Erro ao buscar saúde dos chips.' },
      { status: 500 }
    );
  }
}
