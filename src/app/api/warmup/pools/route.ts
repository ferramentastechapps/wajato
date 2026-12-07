import { NextResponse } from 'next/server';
import {
  createWarmupPoolRecord,
  findInstancesByNames,
  getWarmupPoolLogMetrics,
  listWarmupPoolsWithCount,
} from '@/lib/repositories/warmup-pool-repository';
import { queuePoolMessage } from '@/lib/warmup-pool-queue';
import { getRampUpTarget } from '@/lib/warmup-schedule';

interface CreatePoolBody {
  name?: string;
  instanceNames?: string[];
  totalDays?: number;
  startHour?: number;
  endHour?: number;
  initialMsgsPerDay?: number;
  maxMsgsPerDay?: number;
  continuousMode?: boolean;
}

async function createAndSchedulePool(body: CreatePoolBody) {
  const {
    name,
    instanceNames,
    totalDays = 30,
    startHour = 8,
    endHour = 22,
    initialMsgsPerDay = 5,
    maxMsgsPerDay = 150,
    continuousMode = true,
  } = body;

  if (!name || !Array.isArray(instanceNames) || instanceNames.length < 2) {
    return NextResponse.json(
      {
        error: 'Nome e no mínimo 2 instâncias participantes são obrigatórios.',
      },
      { status: 400 }
    );
  }

  const instancesInDb = await findInstancesByNames(instanceNames);
  if (instancesInDb.length !== instanceNames.length) {
    return NextResponse.json(
      {
        error:
          'Uma ou mais instâncias fornecidas não existem no banco de dados.',
      },
      { status: 400 }
    );
  }

  const targetMsgs = getRampUpTarget(1, initialMsgsPerDay, maxMsgsPerDay);
  const pool = await createWarmupPoolRecord({
    name,
    instanceNames,
    continuousMode: Boolean(continuousMode),
    totalDays,
    targetMsgsToday: targetMsgs,
    initialMsgsPerDay,
    maxMsgsPerDay,
    startHour,
    endHour,
  });

  await queuePoolMessage(
    { poolId: pool.id, isFirstMessageOfDay: true },
    30000,
    15000
  );

  return NextResponse.json(pool, { status: 201 });
}

export async function GET() {
  try {
    const pools = await listWarmupPoolsWithCount();
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const enriched = await Promise.all(
      pools.map(async (pool) => {
        const { lastLog, successLogs, msgsToday, typeStats } =
          await getWarmupPoolLogMetrics(pool.id, todayStart);
        const totalLogs = pool._count.logs;
        const successRate = totalLogs > 0 ? successLogs / totalLogs : 1;

        return {
          ...pool,
          stats: {
            total: totalLogs,
            successful: successLogs,
            successRate: Math.round(successRate * 100),
            msgsToday,
            lastMessage: lastLog
              ? {
                  text: lastLog.message,
                  from: lastLog.fromInstance,
                  to: lastLog.toInstance,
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
    const body = (await req.json()) as CreatePoolBody;
    return await createAndSchedulePool(body);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
