import { describe, it, expect } from 'vitest';
import { computePipelineMetrics } from '../crm-metrics';

describe('computePipelineMetrics', () => {
  it('conta os contatos sem estágio no total de leads (caso reportado: 100 na coluna, KPI 0)', () => {
    const unassigned = Array.from({ length: 100 }, () => ({ value: null }));
    const metrics = computePipelineMetrics(
      [
        { name: 'Novos Leads', contacts: [] },
        { name: 'Primeiro Contato', contacts: [] },
      ],
      unassigned
    );
    expect(metrics.totalLeads).toBe(100);
    expect(metrics.unassignedCount).toBe(100);
  });

  it('soma o valor do pipeline de todos os cards exibidos, com e sem estágio', () => {
    const metrics = computePipelineMetrics(
      [{ name: 'Negociação', contacts: [{ value: 500 }, { value: 250 }] }],
      [{ value: 100 }, { value: null }, { value: 50 }]
    );
    expect(metrics.totalLeads).toBe(5);
    expect(metrics.totalPipelineValue).toBe(900);
  });

  it('conta ganhos apenas nos estágios de fechamento/ganho', () => {
    const metrics = computePipelineMetrics(
      [
        {
          name: 'Fechado / Ganho',
          contacts: [{ value: 1000 }, { value: 200 }],
        },
        { name: 'Apresentação', contacts: [{ value: 300 }] },
      ],
      [{ value: 999 }]
    );
    expect(metrics.wonCount).toBe(2);
    expect(metrics.totalWonValue).toBe(1200);
    // o valor sem estágio entra no pipeline, mas nunca no ganho
    expect(metrics.totalPipelineValue).toBe(2499);
  });

  it('retorna zeros quando o funil está vazio', () => {
    expect(computePipelineMetrics([], [])).toEqual({
      totalLeads: 0,
      totalPipelineValue: 0,
      totalWonValue: 0,
      wonCount: 0,
      unassignedCount: 0,
    });
  });
});
