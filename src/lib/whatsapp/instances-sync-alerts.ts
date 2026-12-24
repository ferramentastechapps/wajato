import { prisma } from '@/lib/prisma';
import type { ChipHealthEvent } from '@/lib/chip-protection-telemetry';

async function findLatestCampaignSendIso(
  instanceName: string
): Promise<string | null> {
  if (typeof prisma.messageLog?.findFirst !== 'function') return null;

  const lastCampaignLog = await prisma.messageLog
    .findFirst({
      where: {
        OR: [
          { instanceName, sentAt: { not: null } },
          { hookInstanceName: instanceName, hookSentAt: { not: null } },
        ],
      },
      orderBy: { updatedAt: 'desc' },
      select: {
        instanceName: true,
        hookInstanceName: true,
        sentAt: true,
        hookSentAt: true,
      },
    })
    .catch(() => null);

  if (!lastCampaignLog) return null;
  const isHook =
    lastCampaignLog.hookInstanceName === instanceName &&
    lastCampaignLog.instanceName !== instanceName;
  const ts = isHook ? lastCampaignLog.hookSentAt : lastCampaignLog.sentAt;
  return ts ? ts.toISOString() : null;
}

export async function resolveInstanceAlertTimestamps(params: {
  instanceName: string;
  status: string;
  dailyMsgCount: number;
  dailyLimitToday: number;
  campaignDailyMsgCount: number;
  campaignDailyLimit: number;
  unrepliedBlockEnabled: boolean;
  unrepliedMsgCount: number;
  maxUnrepliedLimit: number;
  unrepliedPausedAt: string | null;
  dailyLimitPausedAt: string | null;
  lastMessageAt: Date | null;
  updatedAt: Date;
  healthEvents: ChipHealthEvent[];
}) {
  const lastActivityAt = params.lastMessageAt
    ? params.lastMessageAt.toISOString()
    : null;
  const isBlockedByCampaignDaily =
    params.campaignDailyMsgCount >= params.campaignDailyLimit;
  const isBlockedByTotalDaily = params.dailyMsgCount >= params.dailyLimitToday;

  let resolvedDailyPausedAt = params.dailyLimitPausedAt;
  if (
    params.status === 'CONNECTED' &&
    (isBlockedByCampaignDaily || isBlockedByTotalDaily) &&
    !resolvedDailyPausedAt
  ) {
    if (isBlockedByCampaignDaily) {
      resolvedDailyPausedAt = await findLatestCampaignSendIso(
        params.instanceName
      );
    }
    if (!resolvedDailyPausedAt) {
      resolvedDailyPausedAt = lastActivityAt || params.updatedAt.toISOString();
    }
  }

  const isBlockedByUnreplied =
    params.unrepliedBlockEnabled &&
    params.unrepliedMsgCount >= params.maxUnrepliedLimit;
  const resolvedUnrepliedPausedAt =
    params.status === 'CONNECTED' && isBlockedByUnreplied
      ? params.unrepliedPausedAt ||
        lastActivityAt ||
        params.updatedAt.toISOString()
      : null;

  const latestHealthEvent = params.healthEvents.find(
    (ev) => ev.type === 'FAILURE' || ev.type === 'DISCONNECTED'
  );

  return {
    lastActivityAt,
    resolvedDailyPausedAt,
    resolvedUnrepliedPausedAt,
    lastHealthEventAt: latestHealthEvent?.timestamp ?? null,
  };
}
