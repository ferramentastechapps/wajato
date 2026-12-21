import { describe, expect, it } from 'vitest';
import { findTargetStageIdForQuickFilter } from '../crm-helpers';
import type { Stage } from '../crm-types';

const STAGES: Stage[] = [
  {
    id: 's-new',
    name: 'Novos Leads',
    color: '#3b82f6',
    order: 0,
    contacts: [],
  },
  {
    id: 's-msg',
    name: 'Recebeu Mensagem',
    color: '#0ea5e9',
    order: 1,
    contacts: [],
  },
  { id: 's-rep', name: 'Respondeu', color: '#f59e0b', order: 2, contacts: [] },
  {
    id: 's-trial',
    name: 'Teste Gerado',
    color: '#8b5cf6',
    order: 3,
    contacts: [],
  },
  {
    id: 's-rec',
    name: 'Recuperação / Remarketing',
    color: '#f97316',
    order: 4,
    contacts: [],
  },
  {
    id: 's-won',
    name: 'Assinou / Ganho',
    color: '#10b981',
    order: 5,
    contacts: [],
  },
];

describe('findTargetStageIdForQuickFilter', () => {
  it('returns null for ALL so the board scrolls back to start', () => {
    expect(findTargetStageIdForQuickFilter('ALL', STAGES)).toBeNull();
  });

  it('maps each funnel quick filter to its corresponding stage', () => {
    expect(findTargetStageIdForQuickFilter('MESSAGE_SENT', STAGES)).toBe(
      's-msg'
    );
    expect(findTargetStageIdForQuickFilter('REPLIED', STAGES)).toBe('s-rep');
    expect(findTargetStageIdForQuickFilter('TRIAL_ACTIVE', STAGES)).toBe(
      's-trial'
    );
    expect(findTargetStageIdForQuickFilter('TRIAL_EXPIRED', STAGES)).toBe(
      's-rec'
    );
    expect(findTargetStageIdForQuickFilter('SIGNED_UP', STAGES)).toBe('s-won');
  });

  it('falls back to the first stage with matching contacts when stage names are custom', () => {
    const customStages: Stage[] = [
      { id: 'c1', name: 'Coluna A', color: '#111', order: 0, contacts: [] },
      {
        id: 'c2',
        name: 'Coluna B',
        color: '#222',
        order: 1,
        contacts: [{ id: 'lead-1', name: 'Maria', phone: '5511999', tags: [] }],
      },
    ];
    expect(
      findTargetStageIdForQuickFilter(
        'TRIAL_ACTIVE',
        customStages,
        (c) => c.id === 'lead-1'
      )
    ).toBe('c2');
  });
});
