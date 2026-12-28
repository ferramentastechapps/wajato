import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import {
  buildChipDisconnectionPattern,
  evaluateChipPreDisconnectionRisk,
  type ChipLiveRiskInput,
  type DisconnectionSampleRow,
} from '../chip-disconnection-predictor';
import {
  checkChipPreDisconnectionRisk,
  monitorPreDisconnectionRisks,
} from '../chip-pre-disconnect-alert';
import { prisma } from '../prisma';
import { sendSystemAlert } from '../system-alert';
import {
  claimPreDisconnectAlertCooldown,
  clearPreDisconnectAlertCooldown,
  getChipHealthEvents,
} from '../chip-protection-telemetry';
import {
  getInstanceDailyCount,
  getInstanceHourlyCount,
} from '../warmup-rate-limiter';

vi.mock('../prisma', () => ({
  prisma: {
    whatsAppInstance: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
    },
    chipDisconnectionAnalysis: {
      findMany: vi.fn(),
    },
  },
}));

vi.mock('../system-alert', () => ({
  sendSystemAlert: vi.fn(),
}));

vi.mock('../chip-protection-telemetry', () => ({
  getChipHealthEvents: vi.fn(),
  claimPreDisconnectAlertCooldown: vi.fn(),
  clearPreDisconnectAlertCooldown: vi.fn(),
}));

vi.mock('../warmup-rate-limiter', () => ({
  getInstanceDailyCount: vi.fn(),
  getInstanceHourlyCount: vi.fn(),
}));

vi.mock('../logger', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

const findManyInstances = prisma.whatsAppInstance.findMany as unknown as Mock;
const findUniqueInstance = prisma.whatsAppInstance
  .findUnique as unknown as Mock;
const findManyAnalyses = prisma.chipDisconnectionAnalysis
  .findMany as unknown as Mock;
const alertMock = sendSystemAlert as unknown as Mock;
const healthEventsMock = getChipHealthEvents as unknown as Mock;
const claimCooldownMock = claimPreDisconnectAlertCooldown as unknown as Mock;
const clearCooldownMock = clearPreDisconnectAlertCooldown as unknown as Mock;
const dailyCountMock = getInstanceDailyCount as unknown as Mock;
const hourlyCountMock = getInstanceHourlyCount as unknown as Mock;

function makeLiveChip(
  overrides: Partial<ChipLiveRiskInput> = {}
): ChipLiveRiskInput {
  return {
    name: 'marcela',
    profileName: 'Marcela',
    status: 'CONNECTED',
    companyId: 'emp-1',
    isOfficial: false,
    healthScore: 100,
    dailyMsgCount: 10,
    dailyLimitToday: 200,
    hourlyMsgCount: 5,
    unrepliedMsgCount: 2,
    maxUnrepliedLimit: 20,
    unrepliedBlockEnabled: true,
    proxy: 'http://user:pass@proxy:10021',
    allowCampaigns: true,
    warmupStage: 'MATURED',
    ...overrides,
  };
}

describe('chip-disconnection-predictor', () => {
  it('identifica risco alto/crítico antes da desconexão quando há rajada de falhas + aproximação do volume histórico de queda', () => {
    const now = new Date('2026-12-26T22:15:00.000Z'); // 19:15 BRT
    const history: DisconnectionSampleRow[] = [
      {
        instanceName: 'marcela',
        disconnectedAt: new Date('2026-12-24T22:10:00.000Z'), // 19:10 BRT
        messagesSentToday: 72,
        healthScore: 83,
        averageSendIntervalSeconds: 1800,
      },
      {
        instanceName: 'marcela',
        disconnectedAt: new Date('2026-12-25T22:30:00.000Z'), // 19:30 BRT
        messagesSentToday: 70,
        healthScore: 80,
        averageSendIntervalSeconds: 1900,
      },
    ];

    const pattern = buildChipDisconnectionPattern('marcela', history, now);
    const assessment = evaluateChipPreDisconnectionRisk(
      makeLiveChip({
        dailyMsgCount: 65,
        healthScore: 72,
      }),
      pattern,
      [
        {
          id: 'e1',
          type: 'FAILURE',
          reason: "the store doesn't contain a device JID",
          delta: -3,
          previousScore: 78,
          newScore: 75,
          timestamp: new Date(now.getTime() - 10 * 60 * 1000).toISOString(),
        },
        {
          id: 'e2',
          type: 'FAILURE',
          reason: 'client is nil',
          delta: -3,
          previousScore: 75,
          newScore: 72,
          timestamp: new Date(now.getTime() - 4 * 60 * 1000).toISOString(),
        },
      ],
      now
    );

    expect(pattern.typicalDropVolume).toBe(70);
    expect(pattern.peakDropHoursBRT).toContain(19);
    expect(assessment.riskLevel).toBe('CRITICAL');
    expect(assessment.riskScore).toBeGreaterThanOrEqual(75);
    expect(assessment.reasons.some((r) => r.includes('falhas de envio'))).toBe(
      true
    );
    expect(assessment.reasons.some((r) => r.includes('padrão de queda'))).toBe(
      true
    );
  });

  it('mantém risco LOW quando o chip opera normalmente sem falhas nem padrões de queda', () => {
    const now = new Date('2026-12-26T14:00:00.000Z');
    const pattern = buildChipDisconnectionPattern('julia', [], now);
    const assessment = evaluateChipPreDisconnectionRisk(
      makeLiveChip({ name: 'julia', dailyMsgCount: 12, healthScore: 100 }),
      pattern,
      [],
      now
    );

    expect(assessment.riskLevel).toBe('LOW');
    expect(assessment.riskScore).toBe(0);
    expect(assessment.reasons).toHaveLength(0);
  });
});

describe('chip-pre-disconnect-alert', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    alertMock.mockResolvedValue(true);
    claimCooldownMock.mockResolvedValue(true);
    clearCooldownMock.mockResolvedValue(undefined);
    healthEventsMock.mockResolvedValue([]);
    dailyCountMock.mockResolvedValue(0);
    hourlyCountMock.mockResolvedValue(0);
    findManyAnalyses.mockResolvedValue([]);
  });

  it('envia alerta preventivo no WhatsApp antes da queda quando monitorPreDisconnectionRisks detecta risco alto', async () => {
    const now = new Date('2026-12-26T15:00:00.000Z');
    findManyInstances.mockResolvedValueOnce([
      makeLiveChip({
        name: 'caio',
        profileName: 'Caio',
        healthScore: 42,
        dailyMsgCount: 80,
      }),
    ]);
    healthEventsMock.mockResolvedValueOnce([
      {
        id: '1',
        type: 'FAILURE',
        reason: 'connection closed',
        delta: -1,
        previousScore: 43,
        newScore: 42,
        timestamp: new Date(now.getTime() - 5 * 60 * 1000).toISOString(),
      },
      {
        id: '2',
        type: 'FAILURE',
        reason: 'stream errored 428',
        delta: -1,
        previousScore: 44,
        newScore: 43,
        timestamp: new Date(now.getTime() - 12 * 60 * 1000).toISOString(),
      },
    ]);

    const sentCount = await monitorPreDisconnectionRisks(now);

    expect(sentCount).toBe(1);
    expect(claimCooldownMock).toHaveBeenCalledWith('caio', 'CRITICAL');
    expect(alertMock).toHaveBeenCalledOnce();
    expect(alertMock.mock.calls[0][0]).toContain('Alerta Preventivo');
    expect(alertMock.mock.calls[0][0]).toContain('caio');
    expect(alertMock.mock.calls[0][1]).toEqual({ companyId: 'emp-1' });
  });

  it('libera cooldown se sendSystemAlert retornar false e respeita cooldown ativo', async () => {
    const now = new Date('2026-12-26T15:00:00.000Z');
    findUniqueInstance.mockResolvedValue(
      makeLiveChip({ name: 'beatriz', healthScore: 40 })
    );
    healthEventsMock.mockResolvedValue([
      {
        id: '1',
        type: 'FAILURE',
        reason: 'timeout',
        delta: -3,
        previousScore: 43,
        newScore: 40,
        timestamp: new Date(now.getTime() - 2 * 60 * 1000).toISOString(),
      },
      {
        id: '2',
        type: 'FAILURE',
        reason: 'timeout',
        delta: -3,
        previousScore: 46,
        newScore: 43,
        timestamp: new Date(now.getTime() - 8 * 60 * 1000).toISOString(),
      },
    ]);

    alertMock.mockResolvedValueOnce(false);
    const first = await checkChipPreDisconnectionRisk('beatriz', now);
    expect(first).toBe(false);
    expect(clearCooldownMock).toHaveBeenCalledWith('beatriz');

    claimCooldownMock.mockResolvedValueOnce(false);
    const second = await checkChipPreDisconnectionRisk('beatriz', now);
    expect(second).toBe(false);
    expect(alertMock).toHaveBeenCalledTimes(1);
  });
});
