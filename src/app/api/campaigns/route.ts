import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { logger } from '@/lib/logger';
import {
  createCampaignRecord,
  listCampaignsWithStats,
} from '@/lib/repositories/campaign-repository';
import { campaignSchema } from '@/lib/validation';

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const formattedCampaigns = await listCampaignsWithStats();
    return NextResponse.json({ success: true, campaigns: formattedCampaigns });
  } catch (error: unknown) {
    logger.error(
      'Erro ao listar campanhas:',
      error instanceof Error ? error : { error: String(error) }
    );
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const body = (await request.json()) as unknown;
    const result = campaignSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { message: result.error.issues[0].message },
        { status: 400 }
      );
    }

    const campaign = await createCampaignRecord(result.data);
    return NextResponse.json({ success: true, campaign });
  } catch (error: unknown) {
    logger.error(
      'Erro ao criar campanha:',
      error instanceof Error ? error : { error: String(error) }
    );
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}
