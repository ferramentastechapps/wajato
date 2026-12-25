import { getChipCategoryDailyCount, getTodayBRT } from './warmup-rate-limiter';

export function clampDailyLimit(value: number): number {
  return Math.min(2000, Math.max(1, value));
}

function sanitizePositiveCount(value: number | null | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? value
    : 0;
}

export function canReuseDbCountsFromYesterday(
  previousResetDate: string | null,
  yesterdayDate: Date
): boolean {
  const yesterdayBRT = getTodayBRT(yesterdayDate);
  return previousResetDate === null || previousResetDate === yesterdayBRT;
}

export async function resolveNextDayCategoryLimits(
  inst: {
    name: string;
    campaignDailyLimit: number | null;
    warmupDailyLimit: number | null;
    campaignDailyMsgCount: number | null;
    warmupDailyMsgCount: number | null;
    inheritPreviousDayLimits?: boolean | null;
  },
  yesterdayDate: Date,
  canUseDbCountsFromYesterday: boolean
): Promise<{ nextCampaignLimit: number; nextWarmupLimit: number }> {
  const currentCampaignLimit = inst.campaignDailyLimit ?? 200;
  const currentWarmupLimit = inst.warmupDailyLimit ?? 100;

  if (!inst.inheritPreviousDayLimits) {
    return {
      nextCampaignLimit: currentCampaignLimit,
      nextWarmupLimit: currentWarmupLimit,
    };
  }

  const [redisYesterdayCamp, redisYesterdayWarmup] = await Promise.all([
    getChipCategoryDailyCount(inst.name, 'CAMPAIGN', yesterdayDate).catch(
      () => 0
    ),
    getChipCategoryDailyCount(inst.name, 'WARMUP', yesterdayDate).catch(
      () => 0
    ),
  ]);

  const dbCamp = canUseDbCountsFromYesterday
    ? sanitizePositiveCount(inst.campaignDailyMsgCount)
    : 0;
  const dbWarmup = canUseDbCountsFromYesterday
    ? sanitizePositiveCount(inst.warmupDailyMsgCount)
    : 0;

  const yesterdayCampSent = Math.max(
    dbCamp,
    sanitizePositiveCount(redisYesterdayCamp)
  );
  const yesterdayWarmupSent = Math.max(
    dbWarmup,
    sanitizePositiveCount(redisYesterdayWarmup)
  );

  return {
    nextCampaignLimit:
      yesterdayCampSent > 0
        ? clampDailyLimit(yesterdayCampSent)
        : currentCampaignLimit,
    nextWarmupLimit:
      yesterdayWarmupSent > 0
        ? clampDailyLimit(yesterdayWarmupSent)
        : currentWarmupLimit,
  };
}
