import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { logger } from '@/lib/logger';
import {
  fetchCampaignLogsForVariants,
  fetchInboundReplyMessagesForWindow,
} from '@/lib/repositories/campaign-repository';
import {
  REPLY_AFTER_TOLERANCE_SEC,
  REPLY_SENT_TOLERANCE_SEC,
  type RepliedLogRow,
  type VariantReply,
  collectVariantReplies,
} from '@/lib/variant-replies';
import { aggregateVariantStats } from '@/lib/variant-stats';

async function buildRepliesByVariantMap(
  logs: Awaited<ReturnType<typeof fetchCampaignLogsForVariants>>
): Promise<Map<string, VariantReply[]>> {
  const repliesByVariant = new Map<string, VariantReply[]>();
  const repliedRows: RepliedLogRow[] = [];

  for (const l of logs) {
    if (l.repliedAt && l.sentAt) {
      repliedRows.push({
        variantText: l.variantText,
        sentAt: l.sentAt,
        repliedAt: l.repliedAt,
        contactName: l.contact.name,
        contactPhone: l.contact.phone,
      });
    }
  }

  if (repliedRows.length === 0) return repliesByVariant;

  const phones = Array.from(new Set(repliedRows.map((r) => r.contactPhone)));
  let minTs = Infinity;
  let maxTs = -Infinity;
  for (const row of repliedRows) {
    const sentSec = Math.floor(new Date(row.sentAt).getTime() / 1000);
    const repliedSec = Math.floor(new Date(row.repliedAt).getTime() / 1000);
    if (sentSec < minTs) minTs = sentSec;
    if (repliedSec > maxTs) maxTs = repliedSec;
  }

  const messages = await fetchInboundReplyMessagesForWindow(
    phones,
    minTs - REPLY_SENT_TOLERANCE_SEC,
    maxTs + REPLY_AFTER_TOLERANCE_SEC
  );

  const groups = collectVariantReplies(repliedRows, messages);
  for (const g of groups) {
    repliesByVariant.set(g.variantText, g.replies);
  }
  return repliesByVariant;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const { id } = await params;
    const logs = await fetchCampaignLogsForVariants(id);
    const stats = aggregateVariantStats(logs);
    const repliesByVariant = await buildRepliesByVariantMap(logs);

    const statsWithReplies = stats.map((s) => ({
      ...s,
      replyDetails: repliesByVariant.get(s.variantText) || [],
    }));

    return NextResponse.json({ success: true, stats: statsWithReplies });
  } catch (error: unknown) {
    logger.error(
      'Erro ao buscar estatísticas por variação:',
      error instanceof Error ? error : { error: String(error) }
    );
    return NextResponse.json({ message: 'Erro interno' }, { status: 500 });
  }
}
