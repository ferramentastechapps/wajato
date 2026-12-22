import { NextResponse } from 'next/server';
import { evolutionApi } from '@/lib/evolution';
import {
  countWarmupCampaignsBySource,
  createWarmupCampaignRecord,
  getWarmupCampaignLogMetrics,
  listWarmupCampaignsWithCount,
} from '@/lib/repositories/warmup-repository';
import { queueWarmupMessage } from '@/lib/warmup-queue';
import { allocateDailyQuota, getRampUpTarget } from '@/lib/warmup-schedule';
import { syncChipsWarmupStageInDb } from '@/lib/whatsapp/warmup-stage-sync';

interface CreateWarmupBody {
  name?: string;
  sourceInstance?: string;
  targetInstance?: string;
  targetPhone?: string;
  targetPhones?: string;
  customContext?: string;
  continuousMode?: boolean;
  totalDays?: number;
  startHour?: number;
  endHour?: number;
  initialMsgsPerDay?: number;
  maxMsgsPerDay?: number;
  enableStatus?: boolean;
  statusFrequency?: number;
  statusType?: string;
  startDay?: number;
}

function countConsecutiveFailures(logs: Array<{ status: string }>): number {
  let count = 0;
  for (const log of logs) {
    if (log.status === 'FAILED') count++;
    else break;
  }
  return count;
}

function randomDistribute(total: number, count: number): number[] {
  if (count === 1) return [total];
  const weights = Array.from({ length: count }, () => Math.random() + 0.1);
  const sumWeights = weights.reduce((a, b) => a + b, 0);
  const shares = weights.map((w) =>
    Math.max(1, Math.round((w / sumWeights) * total))
  );
  let diff = total - shares.reduce((a, b) => a + b, 0);
  let i = 0;
  while (diff !== 0) {
    const delta = diff > 0 ? 1 : -1;
    if (shares[i % count] + delta >= 1) {
      shares[i % count] += delta;
      diff -= delta;
    }
    i++;
  }
  return shares;
}

async function checkConnectedInstance(
  instanceName: string,
  roleLabel: string
): Promise<string | null> {
  const state = await evolutionApi.getConnectionState(instanceName);
  if (state !== 'CONNECTED') {
    return `A instância ${roleLabel} "${instanceName}" não está conectada ao WhatsApp (status: ${state}). Por favor, reconecte-a na aba Conexões.`;
  }
  return null;
}

async function validateWarmupConnections(
  sourceInstance: string,
  targetInstance?: string
): Promise<string | null> {
  const srcErr = await checkConnectedInstance(sourceInstance, 'de origem');
  if (srcErr) return srcErr;
  if (targetInstance) {
    return checkConnectedInstance(targetInstance, 'parceira');
  }
  return null;
}

function validateWarmupPostInput(params: {
  sourceInstance?: string;
  phonesList: string[];
  startHour: number;
  endHour: number;
  initialMsgsPerDay: number;
}): string | null {
  if (!params.sourceInstance || params.phonesList.length === 0) {
    return 'Instância de origem e telefones de destino são obrigatórios';
  }
  if (
    params.startHour < 0 ||
    params.startHour > 23 ||
    params.endHour < 1 ||
    params.endHour > 23 ||
    params.startHour >= params.endHour
  ) {
    return 'Horários inválidos';
  }
  if (params.initialMsgsPerDay < 1 || params.initialMsgsPerDay > 50) {
    return 'initialMsgsPerDay deve ser entre 1 e 50';
  }
  return null;
}

function resolveCampaignLabel(params: {
  totalPhones: number;
  customName?: string;
  sourceInstance: string;
  cleanLabel: string;
  isPrimary: boolean;
}): string {
  if (params.totalPhones > 1) {
    const prefix = params.customName || `Aquecimento ${params.sourceInstance}`;
    return `${prefix} (${params.cleanLabel})`;
  }
  if (params.customName) return params.customName;
  return params.isPrimary
    ? `Base: ${params.sourceInstance}`
    : `Expansão: ${params.cleanLabel}`;
}

async function createAndQueueSingleCampaign(params: {
  body: CreateWarmupBody;
  sourceInstance: string;
  phone: string;
  totalPhones: number;
  isPrimary: boolean;
  resolvedStartDay: number;
  initialQuota: number;
  maxQuota: number;
}) {
  const { body, sourceInstance, phone, isPrimary, resolvedStartDay } = params;
  const cleanLabel = phone.endsWith('@g.us') ? phone.split('@')[0] : phone;
  const dayTarget = getRampUpTarget(
    resolvedStartDay,
    params.initialQuota,
    params.maxQuota
  );
  const quota = allocateDailyQuota(dayTarget);

  const campaign = await createWarmupCampaignRecord({
    name: resolveCampaignLabel({
      totalPhones: params.totalPhones,
      customName: body.name,
      sourceInstance,
      cleanLabel,
      isPrimary,
    }),
    sourceInstance,
    targetInstance: body.targetInstance || null,
    targetPhone: phone,
    targetPhones: phone,
    customContext: body.customContext || null,
    isGroup: phone.endsWith('@g.us'),
    isPrimaryContact: isPrimary,
    stage: isPrimary ? 'FOUNDATION' : 'EXPANSION',
    continuousMode: Boolean(body.continuousMode ?? true),
    totalDays: body.totalDays ?? 30,
    currentDay: resolvedStartDay,
    targetMsgsToday: dayTarget,
    initialMsgsPerDay: params.initialQuota,
    maxMsgsPerDay: params.maxQuota,
    startHour: body.startHour ?? 8,
    endHour: body.endHour ?? 22,
    enableStatus: body.enableStatus ?? false,
    statusFrequency: body.statusFrequency ?? 2,
    statusType: body.statusType ?? 'text',
    morningQuota: quota.morning,
    afternoonQuota: quota.afternoon,
    eveningQuota: quota.evening,
  });

  await queueWarmupMessage(
    {
      campaignId: campaign.id,
      sourceInstance,
      targetPhone: phone,
      isFirstMessageOfDay: true,
    },
    30000,
    20000
  );
  return campaign;
}

async function createAndQueueCampaignBatch(
  body: CreateWarmupBody,
  sourceInstance: string,
  phonesList: string[]
) {
  const totalDays = body.totalDays ?? 30;
  const perContactInitial = randomDistribute(
    body.initialMsgsPerDay ?? 5,
    phonesList.length
  );
  const perContactMax = randomDistribute(
    body.maxMsgsPerDay ?? 150,
    phonesList.length
  );
  const existingCount = await countWarmupCampaignsBySource(sourceInstance);
  const resolvedStartDay = Math.min(Math.max(1, body.startDay ?? 1), totalDays);

  let firstCampaign = null;
  for (let idx = 0; idx < phonesList.length; idx++) {
    const campaign = await createAndQueueSingleCampaign({
      body,
      sourceInstance,
      phone: phonesList[idx],
      totalPhones: phonesList.length,
      isPrimary: existingCount === 0 && idx === 0,
      resolvedStartDay,
      initialQuota: perContactInitial[idx],
      maxQuota: perContactMax[idx],
    });
    if (!firstCampaign) firstCampaign = campaign;
  }
  await syncChipsWarmupStageInDb([sourceInstance, body.targetInstance]);
  return firstCampaign;
}

export async function GET() {
  try {
    const campaigns = await listWarmupCampaignsWithCount();
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const enriched = await Promise.all(
      campaigns.map(async (camp) => {
        const { lastLog, lastLogs, successLogs, msgsToday, typeStats } =
          await getWarmupCampaignLogMetrics(camp.id, todayStart);
        const totalLogs = camp._count.logs;
        const successRate = totalLogs > 0 ? successLogs / totalLogs : 1;

        return {
          ...camp,
          stats: {
            total: totalLogs,
            successful: successLogs,
            successRate: Math.round(successRate * 100),
            msgsToday,
            heatScore: camp.heatScore,
            consecutiveFailures: countConsecutiveFailures(lastLogs),
            lastMessage: lastLog
              ? {
                  text: lastLog.message,
                  at: lastLog.createdAt,
                  type: lastLog.messageType,
                }
              : null,
            messageTypeBreakdown: Object.fromEntries(
              typeStats.map((t) => [t.messageType, t._count.id])
            ),
          },
        };
      })
    );

    return NextResponse.json(enriched);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as CreateWarmupBody;
    const resolvedTargets = body.targetPhones || body.targetPhone || '';
    const phonesList = resolvedTargets
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);

    const validationError = validateWarmupPostInput({
      sourceInstance: body.sourceInstance,
      phonesList,
      startHour: body.startHour ?? 8,
      endHour: body.endHour ?? 22,
      initialMsgsPerDay: body.initialMsgsPerDay ?? 5,
    });
    if (validationError || !body.sourceInstance) {
      return NextResponse.json(
        {
          error:
            validationError ??
            'Instância de origem e telefones de destino são obrigatórios',
        },
        { status: 400 }
      );
    }

    const connErr = await validateWarmupConnections(
      body.sourceInstance,
      body.targetInstance
    );
    if (connErr) return NextResponse.json({ error: connErr }, { status: 400 });

    const firstCampaign = await createAndQueueCampaignBatch(
      body,
      body.sourceInstance,
      phonesList
    );
    return NextResponse.json(firstCampaign, { status: 201 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
