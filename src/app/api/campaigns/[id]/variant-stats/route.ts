import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { aggregateVariantStats } from '@/lib/variant-stats';
import {
  collectVariantReplies,
  REPLY_SENT_TOLERANCE_SEC,
  REPLY_AFTER_TOLERANCE_SEC,
} from '@/lib/variant-replies';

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

    const logs = await prisma.messageLog.findMany({
      where: { campaignId: id, sentAt: { not: null } },
      select: {
        variantText: true,
        status: true,
        sentAt: true,
        deliveredAt: true,
        readAt: true,
        repliedAt: true,
        contact: { select: { name: true, phone: true } },
      },
    });

    const stats = aggregateVariantStats(logs);

    // Textos das respostas atribuídas (o que cada contato respondeu), para a
    // tela mostrar além da contagem. Um item por log respondido, então o
    // tamanho de replyDetails é sempre igual ao contador replies da variação.
    const repliedLogs = logs.filter((l) => l.repliedAt && l.sentAt);
    const repliesByVariant = new Map<string, ReturnType<typeof collectVariantReplies>[number]['replies']>();
    if (repliedLogs.length > 0) {
      const phones = Array.from(new Set(repliedLogs.map((l) => l.contact.phone)));
      let minTs = Infinity;
      let maxTs = -Infinity;
      for (const l of repliedLogs) {
        const sentSec = Math.floor(new Date(l.sentAt!).getTime() / 1000);
        const repliedSec = Math.floor(new Date(l.repliedAt!).getTime() / 1000);
        if (sentSec < minTs) minTs = sentSec;
        if (repliedSec > maxTs) maxTs = repliedSec;
      }
      const messages = await prisma.chatMessage.findMany({
        where: {
          fromMe: false,
          timestamp: {
            gte: minTs - REPLY_SENT_TOLERANCE_SEC,
            lte: maxTs + REPLY_AFTER_TOLERANCE_SEC,
          },
          OR: [
            { phone: { in: phones } },
            { remoteJid: { in: phones.map((p) => `${p}@s.whatsapp.net`) } },
          ],
        },
        select: { phone: true, remoteJid: true, body: true, timestamp: true },
      });

      const groups = collectVariantReplies(
        repliedLogs.map((l) => ({
          variantText: l.variantText,
          sentAt: l.sentAt!,
          repliedAt: l.repliedAt!,
          contactName: l.contact.name,
          contactPhone: l.contact.phone,
        })),
        messages
      );
      for (const g of groups) repliesByVariant.set(g.variantText, g.replies);
    }

    const statsWithReplies = stats.map((s) => ({
      ...s,
      replyDetails: repliesByVariant.get(s.variantText) || [],
    }));

    return NextResponse.json({ success: true, stats: statsWithReplies });
  } catch (error: any) {
    console.error('Erro ao buscar estatísticas por variação:', error);
    return NextResponse.json({ message: 'Erro interno' }, { status: 500 });
  }
}
