import { describe, expect, it } from 'vitest';
import {
  countCampaignsByType,
  filterCampaigns,
  getCampaignDisplayType,
} from '../campaign-filters';
import type { CampaignItem } from '../campaigns-types';

function makeCampaign(overrides: Partial<CampaignItem> = {}): CampaignItem {
  return {
    id: 'camp-1',
    name: 'Campanha Teste',
    status: 'SENDING',
    delayMin: 120,
    delayMax: 160,
    template: { id: 'tpl-1', name: 'Extrair contatos' },
    stats: {
      total: 100,
      sent: 20,
      delivered: 10,
      read: 5,
      failed: 0,
      pending: 80,
      awaitingReply: 0,
    },
    createdAt: '2026-12-20T12:00:00Z',
    ...overrides,
  };
}

describe('campaign-filters', () => {
  it('separa campanhas enviando ativamente de campanhas só aguardando respostas', () => {
    const sending = makeCampaign({ id: '1', name: 'Garimpei' });
    const awaiting = makeCampaign({
      id: '2',
      name: 'Achado Oficial 14',
      stats: {
        total: 882,
        sent: 851,
        delivered: 16,
        read: 48,
        failed: 31,
        pending: 0,
        awaitingReply: 763,
      },
    });
    const paused = makeCampaign({ id: '3', status: 'PAUSED' });
    const scheduled = makeCampaign({
      id: '4',
      status: 'DRAFT',
      scheduledAt: '2026-12-25T10:00:00Z',
    });

    expect(getCampaignDisplayType(sending)).toBe('SENDING');
    expect(getCampaignDisplayType(awaiting)).toBe('AWAITING_REPLIES');
    expect(getCampaignDisplayType(paused)).toBe('PAUSED');
    expect(getCampaignDisplayType(scheduled)).toBe('SCHEDULED');

    const all = [sending, awaiting, paused, scheduled];
    expect(countCampaignsByType(all)).toEqual({
      ALL: 4,
      SENDING: 1,
      AWAITING_REPLIES: 1,
      PAUSED: 1,
      SCHEDULED: 1,
      DRAFT: 0,
      COMPLETED: 0,
      CANCELLED: 0,
    });

    expect(filterCampaigns(all, 'SENDING', '').map((c) => c.id)).toEqual(['1']);
    expect(
      filterCampaigns(all, 'AWAITING_REPLIES', '').map((c) => c.id)
    ).toEqual(['2']);
    expect(filterCampaigns(all, 'ALL', 'achado').map((c) => c.id)).toEqual([
      '2',
    ]);
  });
});
