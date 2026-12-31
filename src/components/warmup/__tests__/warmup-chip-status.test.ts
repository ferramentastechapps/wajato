import { describe, expect, it } from 'vitest';
import { getCampaignChipConnectivity } from '../warmup-chip-status';
import type { WhatsAppInst } from '../warmup-page-types';

const makeInst = (name: string, status: string): WhatsAppInst => ({
  name,
  status,
  phone: '5516999990000',
});

describe('getCampaignChipConnectivity', () => {
  it('allows resume when both source and target chips are CONNECTED', () => {
    const res = getCampaignChipConnectivity(
      { sourceInstance: 'carolina', targetInstance: 'marcela', isGroup: false },
      [makeInst('carolina', 'CONNECTED'), makeInst('marcela', 'CONNECTED')]
    );
    expect(res.canResume).toBe(true);
    expect(res.offlineChips).toEqual([]);
  });

  it('blocks resume and identifies target chip when source is online and target is missing/offline', () => {
    const res = getCampaignChipConnectivity(
      { sourceInstance: 'carolina', targetInstance: 'caio', isGroup: false },
      [makeInst('carolina', 'CONNECTED')]
    );
    expect(res.canResume).toBe(false);
    expect(res.offlineChips).toEqual([{ name: 'caio', status: undefined }]);
    expect(res.badgeLabel).toBe('● caio offline');
    expect(res.tooltip).toContain('caio');
  });

  it('blocks resume when source chip is offline or initializing', () => {
    const res = getCampaignChipConnectivity(
      { sourceInstance: 'amanda', targetInstance: 'carolina', isGroup: false },
      [makeInst('amanda', 'INITIALIZING'), makeInst('carolina', 'CONNECTED')]
    );
    expect(res.canResume).toBe(false);
    expect(res.badgeLabel).toBe('● amanda conectando');
  });

  it('lists both chips when both source and target are offline', () => {
    const res = getCampaignChipConnectivity(
      { sourceInstance: 'amanda', targetInstance: 'caio', isGroup: false },
      [makeInst('amanda', 'DISCONNECTED')]
    );
    expect(res.canResume).toBe(false);
    expect(res.badgeLabel).toBe('● amanda e caio offline');
  });

  it('only checks source chip for groups or external numbers without targetInstance', () => {
    const res = getCampaignChipConnectivity(
      { sourceInstance: 'carolina', targetInstance: undefined, isGroup: true },
      [makeInst('carolina', 'CONNECTED')]
    );
    expect(res.canResume).toBe(true);
  });
});
