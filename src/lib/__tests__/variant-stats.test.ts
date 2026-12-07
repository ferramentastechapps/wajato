import { describe, it, expect } from 'vitest';
import {
  aggregateVariantStats,
  LEGACY_VARIANT_LABEL,
  VariantLogRow,
} from '../variant-stats';

function row(partial: Partial<VariantLogRow>): VariantLogRow {
  return {
    variantText: 'Olá {{nome}}!',
    status: 'SENT',
    sentAt: new Date(),
    deliveredAt: null,
    readAt: null,
    repliedAt: null,
    ...partial,
  };
}

describe('aggregateVariantStats', () => {
  it('agrupa por texto da variação e calcula taxas', () => {
    const stats = aggregateVariantStats([
      row({
        variantText: 'A',
        status: 'READ',
        readAt: new Date(),
        deliveredAt: new Date(),
        repliedAt: new Date(),
      }),
      row({ variantText: 'A', status: 'DELIVERED', deliveredAt: new Date() }),
      row({ variantText: 'B', status: 'SENT' }),
      row({ variantText: 'B', status: 'SENT' }),
    ]);

    expect(stats).toHaveLength(2);
    const a = stats.find((s) => s.variantText === 'A');
    expect(a).toBeDefined();
    if (!a) throw new Error('Expected stats for variant A');
    expect(a.sent).toBe(2);
    expect(a.delivered).toBe(2);
    expect(a.read).toBe(1);
    expect(a.replies).toBe(1);
    expect(a.replyRate).toBe(0.5);
    expect(a.readRate).toBe(0.5);

    const b = stats.find((s) => s.variantText === 'B');
    expect(b).toBeDefined();
    if (!b) throw new Error('Expected stats for variant B');
    expect(b.sent).toBe(2);
    expect(b.replies).toBe(0);
    expect(b.replyRate).toBe(0);
  });

  it('ordena pela maior taxa de resposta', () => {
    const stats = aggregateVariantStats([
      row({ variantText: 'fraca' }),
      row({ variantText: 'forte', repliedAt: new Date() }),
    ]);
    expect(stats[0].variantText).toBe('forte');
  });

  it('ignora logs ainda não enviados e agrupa legados sem variantText', () => {
    const stats = aggregateVariantStats([
      row({ variantText: null, sentAt: null, status: 'PENDING' }),
      row({ variantText: null }),
    ]);
    expect(stats).toHaveLength(1);
    expect(stats[0].variantText).toBe(LEGACY_VARIANT_LABEL);
    expect(stats[0].legacy).toBe(true);
    expect(stats[0].sent).toBe(1);
  });
});
