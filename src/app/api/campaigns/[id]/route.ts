import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { logger } from '@/lib/logger';
import { cancelCampaignJobs } from '@/lib/queue';
import {
  deleteCampaignRecord,
  findCampaignDetails,
  updateCampaignRecord,
} from '@/lib/repositories/campaign-repository';

interface PatchCampaignBody {
  name?: string;
  templateId?: string;
  groupId?: string | null;
  segmentId?: string | null;
  companyId?: string | null;
  delayMin?: number;
  delayMax?: number;
  batchSize?: number;
  batchCooldown?: number;
  startHour?: number;
  endHour?: number;
  allowedDays?: number[];
  saturdayStartHour?: number | null;
  saturdayEndHour?: number | null;
  sundayStartHour?: number | null;
  sundayEndHour?: number | null;
  instanceMode?: string;
  instanceNames?: string[];
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const { id } = await params;
    const campaign = await findCampaignDetails(id);
    if (!campaign) {
      return NextResponse.json(
        { message: 'Campanha não encontrada' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, campaign });
  } catch (error: unknown) {
    logger.error(
      'Erro ao buscar detalhes da campanha:',
      error instanceof Error ? error : { error: String(error) }
    );
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const { id } = await params;
    await cancelCampaignJobs(id);
    await deleteCampaignRecord(id);

    return NextResponse.json({
      success: true,
      message: 'Campanha excluída com sucesso',
    });
  } catch (error: unknown) {
    logger.error(
      'Erro ao excluir campanha:',
      error instanceof Error ? error : { error: String(error) }
    );
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    }

    const { id } = await params;
    const body = (await request.json()) as PatchCampaignBody;
    const updated = await updateCampaignRecord(id, body);

    return NextResponse.json({ success: true, campaign: updated });
  } catch (error: unknown) {
    logger.error(
      'Erro ao atualizar campanha:',
      error instanceof Error ? error : { error: String(error) }
    );
    return NextResponse.json(
      { error: 'Erro ao atualizar campanha' },
      { status: 500 }
    );
  }
}
