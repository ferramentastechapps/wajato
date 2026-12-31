import { NextResponse } from 'next/server';
import { evolutionApi } from '@/lib/evolution';
import {
  deleteWarmupCampaignRecord,
  findWarmupCampaignById,
  findWarmupCampaignDetails,
  findWarmupChipsConnectionStatus,
  updateWarmupCampaignRecord,
} from '@/lib/repositories/warmup-repository';
import {
  cancelCampaignWarmupJobs,
  queueWarmupMessage,
} from '@/lib/warmup-queue';
import { allocateDailyQuota } from '@/lib/warmup-schedule';
import { syncChipsWarmupStageInDb } from '@/lib/whatsapp/warmup-stage-sync';

type Params = { params: Promise<{ id: string }> };
type CampaignRecord = NonNullable<
  Awaited<ReturnType<typeof findWarmupCampaignById>>
>;

async function handlePauseCampaign(id: string, campaign: CampaignRecord) {
  if (campaign.status !== 'RUNNING') {
    return NextResponse.json(
      { error: 'Campanha não está em execução' },
      { status: 400 }
    );
  }
  await cancelCampaignWarmupJobs(id);
  await updateWarmupCampaignRecord(id, {
    status: 'PAUSED',
    restPeriodUntil: null,
  });
  return NextResponse.json({
    success: true,
    message: 'Campanha pausada. Jobs removidos da fila.',
  });
}

async function validateChipsOnlineForResume(
  campaign: CampaignRecord
): Promise<string | null> {
  const required = [campaign.sourceInstance];
  if (
    campaign.targetInstance &&
    !campaign.isGroup &&
    campaign.targetInstance !== campaign.sourceInstance
  ) {
    required.push(campaign.targetInstance);
  }

  const dbChips = await findWarmupChipsConnectionStatus(required);
  const dbStatusByName = new Map(dbChips.map((c) => [c.name, c.status]));

  const offlineNames: string[] = [];
  for (const name of required) {
    const dbStatus = dbStatusByName.get(name);
    if (dbStatus !== 'CONNECTED') {
      offlineNames.push(name);
      continue;
    }
    const liveState = await evolutionApi
      .getConnectionState(name)
      .catch(() => 'DISCONNECTED');
    if (liveState !== 'CONNECTED') {
      offlineNames.push(name);
    }
  }

  if (offlineNames.length === 0) return null;
  const label = offlineNames.join(' e ');
  return `Chip offline (${label}) — conecte em Conexões antes de retomar este aquecimento.`;
}

async function handleResumeCampaign(
  id: string,
  campaign: CampaignRecord,
  continuousMode?: boolean
) {
  const resumable = ['PAUSED', 'COMPLETED', 'STOPPED'];
  if (!resumable.includes(campaign.status)) {
    return NextResponse.json(
      { error: 'Campanha já está em execução' },
      { status: 400 }
    );
  }

  const offlineError = await validateChipsOnlineForResume(campaign);
  if (offlineError) {
    return NextResponse.json({ error: offlineError }, { status: 400 });
  }

  const isReactivating =
    campaign.status === 'COMPLETED' ||
    campaign.currentDay >= campaign.totalDays;
  const nextContinuous = isReactivating
    ? true
    : continuousMode !== undefined
      ? Boolean(continuousMode)
      : campaign.continuousMode;

  const updated = await updateWarmupCampaignRecord(id, {
    status: 'RUNNING',
    continuousMode: nextContinuous,
    restPeriodUntil: null,
    currentDay: isReactivating ? campaign.totalDays : campaign.currentDay,
    msgsSentToday: isReactivating ? 0 : campaign.msgsSentToday,
    targetMsgsToday: isReactivating
      ? campaign.maxMsgsPerDay
      : campaign.targetMsgsToday,
    heatScore: isReactivating ? 100 : campaign.heatScore,
  });

  await cancelCampaignWarmupJobs(id);
  await queueWarmupMessage(
    {
      campaignId: id,
      sourceInstance: updated.sourceInstance,
      targetPhone: updated.targetPhone,
      isFirstMessageOfDay: isReactivating,
    },
    15000,
    10000
  );

  await syncChipsWarmupStageInDb([
    updated.sourceInstance,
    updated.targetInstance,
  ]);

  return NextResponse.json({
    success: true,
    message: isReactivating
      ? 'Campanha reativada em Modo Contínuo com sucesso!'
      : 'Campanha retomada.',
  });
}

function resolveUpdatedTargetMsgs(
  body: Record<string, unknown>,
  campaign: CampaignRecord,
  nextCurrentDay: number,
  nextTotalDays: number
): number {
  if (body.targetMsgsToday !== undefined) {
    return Number(body.targetMsgsToday);
  }
  const isContinuousEnd =
    Boolean(body.continuousMode) &&
    nextCurrentDay >= nextTotalDays &&
    body.maxMsgsPerDay !== undefined;
  return isContinuousEnd
    ? Number(body.maxMsgsPerDay)
    : campaign.targetMsgsToday;
}

function buildScheduleAndStatusFields(
  body: Record<string, unknown>,
  campaign: CampaignRecord
) {
  const numOrDefault = (val: unknown, fallback: number) =>
    val !== undefined ? Number(val) : fallback;
  const boolOrDefault = (val: unknown, fallback: boolean) =>
    val !== undefined ? Boolean(val) : fallback;

  return {
    startHour: numOrDefault(body.startHour, campaign.startHour),
    endHour: numOrDefault(body.endHour, campaign.endHour),
    customContext:
      body.customContext !== undefined
        ? (body.customContext as string | null)
        : campaign.customContext,
    initialMsgsPerDay: numOrDefault(
      body.initialMsgsPerDay,
      campaign.initialMsgsPerDay
    ),
    maxMsgsPerDay: numOrDefault(body.maxMsgsPerDay, campaign.maxMsgsPerDay),
    enableStatus: boolOrDefault(body.enableStatus, campaign.enableStatus),
    statusFrequency: numOrDefault(
      body.statusFrequency,
      campaign.statusFrequency
    ),
    statusType:
      body.statusType !== undefined
        ? String(body.statusType)
        : campaign.statusType,
    continuousMode: boolOrDefault(body.continuousMode, campaign.continuousMode),
  };
}

function buildCampaignPutUpdate(
  body: Record<string, unknown>,
  campaign: CampaignRecord
) {
  const nextCurrentDay =
    body.currentDay !== undefined
      ? Number(body.currentDay)
      : campaign.currentDay;
  const nextTotalDays =
    body.totalDays !== undefined ? Number(body.totalDays) : campaign.totalDays;
  const resolvedTargetMsgs = resolveUpdatedTargetMsgs(
    body,
    campaign,
    nextCurrentDay,
    nextTotalDays
  );
  const shiftQuota =
    resolvedTargetMsgs !== campaign.targetMsgsToday
      ? allocateDailyQuota(resolvedTargetMsgs)
      : null;

  const targetPhone =
    body.targetPhone !== undefined
      ? String(body.targetPhone)
      : campaign.targetPhone;

  return {
    name: body.name !== undefined ? String(body.name) : campaign.name,
    targetPhone,
    targetPhones:
      body.targetPhone !== undefined ? targetPhone : campaign.targetPhones,
    currentDay: nextCurrentDay,
    msgsSentToday:
      body.msgsSentToday !== undefined
        ? Number(body.msgsSentToday)
        : campaign.msgsSentToday,
    targetMsgsToday: resolvedTargetMsgs,
    totalDays: nextTotalDays,
    ...buildScheduleAndStatusFields(body, campaign),
    ...(shiftQuota
      ? {
          morningQuota: shiftQuota.morning,
          afternoonQuota: shiftQuota.afternoon,
          eveningQuota: shiftQuota.evening,
        }
      : {}),
  };
}

// GET /api/warmup/[id] — Detalhes de uma campanha específica
export async function GET(_req: Request, { params }: Params) {
  try {
    const { id } = await params;
    const campaign = await findWarmupCampaignDetails(id);
    if (!campaign) {
      return NextResponse.json(
        { error: 'Campanha não encontrada' },
        { status: 404 }
      );
    }
    return NextResponse.json(campaign);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// PATCH /api/warmup/[id] — Pausar, retomar, reativar em modo contínuo, ou encerrar campanha
export async function PATCH(req: Request, { params }: Params) {
  try {
    const { id } = await params;
    const { action, continuousMode } = await req.json();

    const campaign = await findWarmupCampaignById(id);
    if (!campaign) {
      return NextResponse.json(
        { error: 'Campanha não encontrada' },
        { status: 404 }
      );
    }

    if (continuousMode !== undefined && !action) {
      const updated = await updateWarmupCampaignRecord(id, {
        continuousMode: Boolean(continuousMode),
      });
      return NextResponse.json({
        success: true,
        message: 'Modo contínuo atualizado.',
        campaign: updated,
      });
    }

    if (action === 'pause') return await handlePauseCampaign(id, campaign);
    if (action === 'resume') {
      return await handleResumeCampaign(id, campaign, continuousMode);
    }
    if (action === 'stop') {
      await cancelCampaignWarmupJobs(id);
      await updateWarmupCampaignRecord(id, { status: 'STOPPED' });
      return NextResponse.json({
        success: true,
        message: 'Campanha encerrada.',
      });
    }

    return NextResponse.json(
      { error: 'Ação inválida. Use: pause, resume, stop' },
      { status: 400 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// DELETE /api/warmup/[id] — Remover campanha permanentemente
export async function DELETE(_req: Request, { params }: Params) {
  try {
    const { id } = await params;
    const campaign = await findWarmupCampaignById(id);
    if (!campaign) {
      return NextResponse.json(
        { error: 'Campanha não encontrada' },
        { status: 404 }
      );
    }

    await cancelCampaignWarmupJobs(id);
    await deleteWarmupCampaignRecord(id);
    return NextResponse.json({
      success: true,
      message: 'Campanha removida com sucesso.',
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// PUT /api/warmup/[id] — Editar parâmetros de uma campanha existente
export async function PUT(req: Request, { params }: Params) {
  try {
    const { id } = await params;
    const body = (await req.json()) as Record<string, unknown>;
    const campaign = await findWarmupCampaignById(id);
    if (!campaign) {
      return NextResponse.json(
        { error: 'Campanha não encontrada' },
        { status: 404 }
      );
    }

    const startHour = body.startHour as number | undefined;
    const endHour = body.endHour as number | undefined;
    if (
      startHour !== undefined &&
      endHour !== undefined &&
      (startHour < 0 ||
        startHour > 23 ||
        endHour < 1 ||
        endHour > 23 ||
        startHour >= endHour)
    ) {
      return NextResponse.json(
        { error: 'Horários inválidos' },
        { status: 400 }
      );
    }

    const updated = await updateWarmupCampaignRecord(
      id,
      buildCampaignPutUpdate(body, campaign)
    );

    await syncChipsWarmupStageInDb([
      updated.sourceInstance,
      updated.targetInstance,
    ]);

    if (updated.status === 'RUNNING') {
      await cancelCampaignWarmupJobs(id);
      await queueWarmupMessage(
        {
          campaignId: id,
          sourceInstance: updated.sourceInstance,
          targetPhone: updated.targetPhone,
          isFirstMessageOfDay: false,
        },
        30000,
        15000
      );
    }

    return NextResponse.json(updated);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
