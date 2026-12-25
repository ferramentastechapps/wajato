import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/chip-router', () => ({
  generateDailyLimitWithJitter: vi.fn((base: number) => base),
}));

vi.mock('@/lib/evolution', () => ({
  evolutionApi: {},
}));

import { buildPatchDatabaseFields } from '../instance-route-helpers';

describe('buildPatchDatabaseFields', () => {
  it('inclui inheritPreviousDayLimits quando enviado no PATCH', () => {
    const fields = buildPatchDatabaseFields(
      {
        campaignDailyLimit: 67,
        warmupDailyLimit: 50,
        inheritPreviousDayLimits: true,
      },
      {
        maxDailyLimit: 200,
        dailyLimitToday: 200,
        campaignDailyLimit: 200,
        warmupDailyLimit: 100,
      }
    );

    expect(fields).toMatchObject({
      campaignDailyLimit: 67,
      warmupDailyLimit: 50,
      inheritPreviousDayLimits: true,
    });
  });

  it('permite desativar inheritPreviousDayLimits mantendo os demais campos', () => {
    const fields = buildPatchDatabaseFields(
      {
        inheritPreviousDayLimits: false,
      },
      {
        maxDailyLimit: 200,
        dailyLimitToday: 200,
        campaignDailyLimit: 67,
        warmupDailyLimit: 50,
      }
    );

    expect(fields).toEqual({
      inheritPreviousDayLimits: false,
    });
  });
});
