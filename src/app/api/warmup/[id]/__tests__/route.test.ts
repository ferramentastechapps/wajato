import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PATCH } from '../route';
import { evolutionApi } from '@/lib/evolution';
import {
  findWarmupCampaignById,
  findWarmupChipsConnectionStatus,
  updateWarmupCampaignRecord,
} from '@/lib/repositories/warmup-repository';

vi.mock('@/lib/evolution', () => ({
  evolutionApi: {
    getConnectionState: vi.fn(),
  },
}));

vi.mock('@/lib/repositories/warmup-repository', () => ({
  deleteWarmupCampaignRecord: vi.fn(),
  findWarmupCampaignById: vi.fn(),
  findWarmupCampaignDetails: vi.fn(),
  findWarmupChipsConnectionStatus: vi.fn(),
  updateWarmupCampaignRecord: vi.fn(),
}));

vi.mock('@/lib/warmup-queue', () => ({
  cancelCampaignWarmupJobs: vi.fn().mockResolvedValue(undefined),
  queueWarmupMessage: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/whatsapp/warmup-stage-sync', () => ({
  syncChipsWarmupStageInDb: vi.fn().mockResolvedValue(undefined),
}));

const makeCampaign = (overrides: Record<string, unknown> = {}) => ({
  id: 'camp-1',
  name: 'Carolina e caio amigos',
  sourceInstance: 'carolina',
  targetInstance: 'caio',
  targetPhone: '5516982101623',
  isGroup: false,
  status: 'PAUSED',
  continuousMode: true,
  currentDay: 19,
  totalDays: 30,
  msgsSentToday: 0,
  targetMsgsToday: 38,
  maxMsgsPerDay: 38,
  heatScore: 80,
  ...overrides,
});

describe('PATCH /api/warmup/[id] resume connectivity check', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('blocks resume with 400 when target chip is missing or offline in DB', async () => {
    vi.mocked(findWarmupCampaignById).mockResolvedValue(
      makeCampaign() as never
    );
    vi.mocked(findWarmupChipsConnectionStatus).mockResolvedValue([
      { name: 'carolina', status: 'CONNECTED' },
    ]);
    vi.mocked(evolutionApi.getConnectionState).mockResolvedValue('CONNECTED');

    const res = await PATCH(
      new Request('http://localhost/api/warmup/camp-1', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'resume' }),
      }),
      { params: Promise.resolve({ id: 'camp-1' }) }
    );

    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toContain('caio');
    expect(updateWarmupCampaignRecord).not.toHaveBeenCalled();
  });

  it('blocks resume with 400 when live Evolution state is DISCONNECTED', async () => {
    vi.mocked(findWarmupCampaignById).mockResolvedValue(
      makeCampaign() as never
    );
    vi.mocked(findWarmupChipsConnectionStatus).mockResolvedValue([
      { name: 'carolina', status: 'CONNECTED' },
      { name: 'caio', status: 'CONNECTED' },
    ]);
    vi.mocked(evolutionApi.getConnectionState)
      .mockResolvedValueOnce('CONNECTED')
      .mockResolvedValueOnce('DISCONNECTED');

    const res = await PATCH(
      new Request('http://localhost/api/warmup/camp-1', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'resume' }),
      }),
      { params: Promise.resolve({ id: 'camp-1' }) }
    );

    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toContain('caio');
    expect(updateWarmupCampaignRecord).not.toHaveBeenCalled();
  });

  it('allows resume when both source and target chips are CONNECTED', async () => {
    const camp = makeCampaign({ targetInstance: 'marcela' });
    vi.mocked(findWarmupCampaignById).mockResolvedValue(camp as never);
    vi.mocked(findWarmupChipsConnectionStatus).mockResolvedValue([
      { name: 'carolina', status: 'CONNECTED' },
      { name: 'marcela', status: 'CONNECTED' },
    ]);
    vi.mocked(evolutionApi.getConnectionState).mockResolvedValue('CONNECTED');
    vi.mocked(updateWarmupCampaignRecord).mockResolvedValue({
      ...camp,
      status: 'RUNNING',
    } as never);

    const res = await PATCH(
      new Request('http://localhost/api/warmup/camp-1', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'resume' }),
      }),
      { params: Promise.resolve({ id: 'camp-1' }) }
    );

    expect(res.status).toBe(200);
    expect(updateWarmupCampaignRecord).toHaveBeenCalled();
  });
});
