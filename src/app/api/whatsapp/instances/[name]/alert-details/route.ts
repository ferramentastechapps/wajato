import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import {
  getChipHealthEvents,
  getChipUnrepliedPausedAt,
} from '@/lib/chip-protection-telemetry';
import { logger } from '@/lib/logger';
import {
  findInstanceAlertDiagnosticsRecords,
  findInstanceByName,
} from '@/lib/repositories/whatsapp-repository';
import {
  getInstanceDailyCount,
  getInstanceHourlyCount,
} from '@/lib/warmup-rate-limiter';
import { buildInstanceAlertDiagnostics } from '@/lib/whatsapp/alert-diagnostics';

type Params = { params: Promise<{ name: string }> };

export async function GET(_req: Request, { params }: Params) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const { name } = await params;
    const dbInst = await findInstanceByName(name);
    if (!dbInst) {
      return NextResponse.json(
        { error: 'Instância não encontrada' },
        { status: 404 }
      );
    }

    const [
      unrepliedPausedAt,
      healthEvents,
      redisDailyCount,
      redisHourlyCount,
      records,
    ] = await Promise.all([
      getChipUnrepliedPausedAt(name),
      getChipHealthEvents(name, 25),
      getInstanceDailyCount(name).catch(() => 0),
      getInstanceHourlyCount(name).catch(() => 0),
      findInstanceAlertDiagnosticsRecords(name),
    ]);

    const { lastInboundChat } = records;
    const lastInboundChatAt = lastInboundChat
      ? lastInboundChat.timestamp
        ? new Date(lastInboundChat.timestamp * 1000)
        : lastInboundChat.createdAt
      : null;

    const diagnostics = buildInstanceAlertDiagnostics({
      instance: {
        name: dbInst.name,
        profileName: dbInst.profileName,
        phone: dbInst.phone,
        status: dbInst.status,
        healthScore: dbInst.healthScore,
        proxy: dbInst.proxy,
        dailyMsgCount: Math.max(dbInst.dailyMsgCount, redisDailyCount),
        dailyLimitToday: dbInst.dailyLimitToday ?? 200,
        hourlyMsgCount: redisHourlyCount,
        unrepliedMsgCount: dbInst.unrepliedMsgCount,
        maxUnrepliedLimit: dbInst.maxUnrepliedLimit,
        unrepliedBlockEnabled: dbInst.unrepliedBlockEnabled,
        warmupStage: dbInst.warmupStage,
        updatedAt: dbInst.updatedAt,
      },
      unrepliedPausedAt,
      healthEvents,
      failedMessageLogs: records.failedMessageLogs,
      outboundMessageLogs: records.outboundMessageLogs,
      warmupLogs: records.warmupLogs,
      warmupPoolLogs: records.warmupPoolLogs,
      lastInboundChatAt,
      warmupCampaigns: records.warmupCampaigns,
      warmupPools: records.warmupPools,
    });

    return NextResponse.json(diagnostics);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Erro interno no servidor';
    logger.error('Erro ao buscar diagnóstico de alerta do chip', { message });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
