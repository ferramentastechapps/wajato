import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { aggregateVariantStats } from '@/lib/variant-stats';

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
      },
    });

    const stats = aggregateVariantStats(logs);

    return NextResponse.json({ success: true, stats });
  } catch (error: any) {
    console.error('Erro ao buscar estatísticas por variação:', error);
    return NextResponse.json({ message: 'Erro interno' }, { status: 500 });
  }
}
