import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { logger } from '@/lib/logger';
import { parseAnalyticsPeriod } from '@/lib/analytics/periods';
import { fetchDashboardMetrics } from '@/lib/repositories/ops-repository';

export async function GET(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const period = parseAnalyticsPeriod(searchParams.get('days'));

    const metrics = await fetchDashboardMetrics(period);
    return NextResponse.json({ success: true, metrics });
  } catch (error: unknown) {
    logger.error(
      'Erro ao buscar métricas:',
      error instanceof Error ? error : { error: String(error) }
    );
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}
