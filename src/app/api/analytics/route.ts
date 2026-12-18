import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { logger } from '@/lib/logger';
import {
  fetchCompleteAnalytics,
  type AnalyticsQueryFilters,
} from '@/lib/repositories/analytics-repository';

function parseDaysParam(raw: string | null): AnalyticsQueryFilters['days'] {
  if (raw === '7' || raw === '30' || raw === '90' || raw === 'all') {
    return raw;
  }
  return 'all';
}

export async function GET(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const days = parseDaysParam(searchParams.get('days'));
    const campaignId = searchParams.get('campaignId') || null;
    const companyId = searchParams.get('companyId') || null;

    const data = await fetchCompleteAnalytics({
      days,
      campaignId,
      companyId,
    });

    return NextResponse.json({ success: true, ...data });
  } catch (error: unknown) {
    logger.error(
      'Erro ao gerar análise de respostas:',
      error instanceof Error ? error : { error: String(error) }
    );
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}
