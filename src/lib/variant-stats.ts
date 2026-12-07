// Estatísticas de desempenho por variação da mensagem principal da campanha.
// Cada MessageLog guarda o texto exato da variação enviada (variantText);
// a resposta do contato é atribuída no webhook (repliedAt).

export interface VariantLogRow {
  variantText: string | null;
  status: string;
  sentAt: Date | string | null;
  deliveredAt: Date | string | null;
  readAt: Date | string | null;
  repliedAt: Date | string | null;
}

export interface VariantStat {
  variantText: string;
  /** true quando o envio é anterior à medição (sem variantText gravado) */
  legacy: boolean;
  sent: number;
  delivered: number;
  read: number;
  replies: number;
  replyRate: number; // 0..1 sobre sent
  readRate: number; // 0..1 sobre sent
}

export const LEGACY_VARIANT_LABEL = '(envios anteriores à medição)';

function accumulateVariantRow(
  byText: Map<string, VariantStat>,
  row: VariantLogRow
): void {
  const legacy = !row.variantText;
  const key = row.variantText || LEGACY_VARIANT_LABEL;

  let stat = byText.get(key);
  if (!stat) {
    stat = {
      variantText: key,
      legacy,
      sent: 0,
      delivered: 0,
      read: 0,
      replies: 0,
      replyRate: 0,
      readRate: 0,
    };
    byText.set(key, stat);
  }

  stat.sent += 1;
  if (row.deliveredAt || row.status === 'DELIVERED' || row.status === 'READ') {
    stat.delivered += 1;
  }
  if (row.readAt || row.status === 'READ') stat.read += 1;
  if (row.repliedAt) stat.replies += 1;
}

export function aggregateVariantStats(rows: VariantLogRow[]): VariantStat[] {
  const byText = new Map<string, VariantStat>();

  for (const row of rows) {
    if (!row.sentAt) continue;
    accumulateVariantRow(byText, row);
  }

  const stats = Array.from(byText.values());
  for (const stat of stats) {
    stat.replyRate = stat.sent > 0 ? stat.replies / stat.sent : 0;
    stat.readRate = stat.sent > 0 ? stat.read / stat.sent : 0;
  }

  // Melhor taxa de resposta primeiro; desempate por volume de envios
  stats.sort((a, b) => b.replyRate - a.replyRate || b.sent - a.sent);
  return stats;
}
