import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const { instanceName } = await req.json();

    if (!instanceName) {
      return NextResponse.json({ error: 'instanceName obrigatório' }, { status: 400 });
    }

    const instance = await prisma.whatsAppInstance.findUnique({
      where: { name: instanceName },
    });

    if (!instance) {
      return NextResponse.json({ error: 'Instância não encontrada' }, { status: 404 });
    }

    if (instance.status !== 'CONNECTED') {
      return NextResponse.json({ error: 'Chip precisa estar conectado' }, { status: 400 });
    }

    if (!instance.autoWarmup) {
      return NextResponse.json({ error: 'Auto-aquecimento não está ativo' }, { status: 400 });
    }

    // Verifica se já tem campanha ativa
    const hasWarmup = await prisma.warmupCampaign.findFirst({
      where: {
        sourceInstance: instanceName,
        status: { in: ['RUNNING', 'PAUSED'] }
      },
    });

    if (hasWarmup) {
      return NextResponse.json({ message: 'Campanha já existe', campaign: hasWarmup });
    }

    // Busca outros chips conectados com telefone (exceto este)
    const otherChips = await prisma.whatsAppInstance.findMany({
      where: {
        status: 'CONNECTED',
        phone: { not: null },
        name: { not: instanceName },
      },
      select: { phone: true },
    });

    if (otherChips.length === 0) {
      return NextResponse.json({ error: 'Nenhum outro chip conectado para aquecimento mútuo' }, { status: 400 });
    }

    // Cria campanha com todos os chips como targets
    const targetPhones = otherChips.map(c => c.phone!).join(',');

    const campaign = await prisma.warmupCampaign.create({
      data: {
        name: `Auto: ${instanceName}`,
        sourceInstance: instanceName,
        targetInstance: null,
        targetPhone: otherChips[0].phone!,
        targetPhones,
        isGroup: false,
        isPrimaryContact: true,
        stage: 'FOUNDATION',
        continuousMode: true,
        totalDays: 30,
        currentDay: 1,
        targetMsgsToday: 5,
        initialMsgsPerDay: 5,
        maxMsgsPerDay: 150,
        startHour: 8,
        endHour: 22,
        morningQuota: 2,
        afternoonQuota: 2,
        eveningQuota: 1,
      },
    });

    return NextResponse.json({ success: true, campaign });
  } catch (error: any) {
    console.error('[Auto-warmup] Erro ao criar campanha:', error);
    return NextResponse.json({ error: error.message || 'Erro interno' }, { status: 500 });
  }
}
