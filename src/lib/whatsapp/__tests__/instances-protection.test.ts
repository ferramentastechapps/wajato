import { describe, expect, it } from 'vitest';
import {
  computeWarmupProgress,
  countDistinctWarmupContacts,
} from '../instances-protection';

describe('instances-protection warmup stages', () => {
  it('mantém em FOUNDATION abaixo de 50% de progresso', () => {
    const res = computeWarmupProgress(
      [
        {
          id: 'c1',
          sourceInstance: 'chip1',
          targetPhone: '5511999991111',
          currentDay: 10,
          totalDays: 30,
          heatScore: 53,
          status: 'RUNNING',
        },
      ],
      [],
      { instanceName: 'chip1', dbWarmupStage: 'FOUNDATION' }
    );

    expect(res.warmupProgress).toBe(33);
    expect(res.warmupStage).toBe('FOUNDATION');
    expect(res.isMatured).toBe(false);
    expect(res.activeWarmupType).toBe('SINGLE');
  });

  it('promove para EXPANSION quando atinge 70% de aquecimento', () => {
    const res = computeWarmupProgress(
      [
        {
          id: 'c1',
          sourceInstance: 'chip1',
          targetPhone: '5511999991111',
          currentDay: 21,
          totalDays: 30,
          heatScore: 79,
          status: 'RUNNING',
        },
      ],
      [],
      { instanceName: 'chip1', dbWarmupStage: 'FOUNDATION' }
    );

    expect(res.warmupProgress).toBe(70);
    expect(res.warmupStage).toBe('EXPANSION');
    expect(res.isMatured).toBe(false);
    expect(res.activeWarmupType).toBe('SINGLE');
  });

  it('mantém em EXPANSION ao completar 100% com apenas 1 contato', () => {
    const res = computeWarmupProgress(
      [
        {
          id: 'c1',
          sourceInstance: 'chip1',
          targetPhone: '5511999991111',
          currentDay: 30,
          totalDays: 30,
          heatScore: 100,
          status: 'RUNNING',
          continuousMode: true,
        },
      ],
      [],
      { instanceName: 'chip1', dbWarmupStage: 'FOUNDATION' }
    );

    expect(res.warmupProgress).toBe(100);
    expect(res.distinctContacts).toBe(1);
    expect(res.warmupStage).toBe('EXPANSION');
    expect(res.isMatured).toBe(false);
    expect(res.activeWarmupType).toBe('SINGLE');
  });

  it('promove para MATURED ao completar 100% com 2 ou mais contatos ou pool concluído', () => {
    const twoContacts = computeWarmupProgress(
      [
        {
          id: 'c1',
          sourceInstance: 'chip1',
          targetPhone: '5511999991111',
          currentDay: 30,
          totalDays: 30,
          heatScore: 100,
          status: 'COMPLETED',
        },
        {
          id: 'c2',
          sourceInstance: 'chip1',
          targetPhone: '5511988882222',
          currentDay: 5,
          totalDays: 30,
          heatScore: 42,
          status: 'RUNNING',
        },
      ],
      [],
      { instanceName: 'chip1', dbWarmupStage: 'EXPANSION' }
    );

    expect(twoContacts.warmupStage).toBe('MATURED');
    expect(twoContacts.isMatured).toBe(true);
    expect(twoContacts.activeWarmupType).toBe('MATURED');

    const poolAt70 = computeWarmupProgress(
      [],
      [
        {
          id: 'p1',
          instanceNames: ['chip1', 'chip2', 'chip3'],
          currentDay: 21,
          totalDays: 30,
          heatScore: 79,
          status: 'RUNNING',
        },
      ],
      { instanceName: 'chip1', dbWarmupStage: 'FOUNDATION' }
    );

    expect(poolAt70.warmupProgress).toBe(70);
    expect(poolAt70.warmupStage).toBe('EXPANSION');
    expect(poolAt70.isMatured).toBe(false);
    expect(poolAt70.activeWarmupType).toBe('POOL');
  });

  it('conta contatos distintos sem duplicar parceiros bidirecionais', () => {
    const count = countDistinctWarmupContacts(
      [
        {
          id: 'c1',
          sourceInstance: 'chip1',
          targetInstance: 'chip2',
          targetPhone: '5511988882222',
          currentDay: 10,
          totalDays: 30,
          heatScore: 50,
          status: 'RUNNING',
        },
        {
          id: 'c2',
          sourceInstance: 'chip2',
          targetInstance: 'chip1',
          targetPhone: '5511999991111',
          currentDay: 10,
          totalDays: 30,
          heatScore: 50,
          status: 'RUNNING',
        },
        {
          id: 'c3',
          sourceInstance: 'chip3',
          targetInstance: 'chip1',
          targetPhone: '5511999991111',
          currentDay: 10,
          totalDays: 30,
          heatScore: 50,
          status: 'RUNNING',
        },
      ],
      [],
      'chip1'
    );

    expect(count).toBe(2);
  });
});
