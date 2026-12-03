import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { evolutionApi } from '@/lib/evolution';
import { prisma } from '@/lib/prisma';

const INSTANCE_NAME = process.env.EVOLUTION_INSTANCE_NAME || 'wajato-session';

// GET — Lista e sincroniza todas as instâncias cadastradas (para o dropdown no CreateWarmupModal)
export async function GET() {
  try {
    const instances = await prisma.whatsAppInstance.findMany({
      orderBy: { name: 'asc' },
      select: {
        name: true,
        status: true,
        phone: true,
        dailyMsgCount: true,
        maxDailyLimit: true,
        dailyLimitToday: true,
        warmupStage: true,
      },
    });

    // Sincroniza em paralelo com a Evolution API para refletir o status real do socket
    const synced = await Promise.all(
      instances.map(async (inst) => {
        try {
          const liveState = await evolutionApi.getConnectionState(inst.name);
          if (liveState !== inst.status) {
            await prisma.whatsAppInstance.updateMany({
              where: { name: inst.name },
              data: { status: liveState },
            });
            return { ...inst, status: liveState };
          }
        } catch {}
        return inst;
      })
    );

    return NextResponse.json(synced);
  } catch (error: any) {
    return NextResponse.json({ instances: [] }, { status: 200 });
  }
}

export async function POST() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    // Busca se já existe uma instância cadastrada para conectar
    const existingInstance = await prisma.whatsAppInstance.findFirst({
      orderBy: { updatedAt: 'asc' },
    });

    if (!existingInstance) {
      return NextResponse.json(
        { message: 'Nenhuma instância cadastrada. Crie uma conexão na tela de Conexões primeiro.' },
        { status: 400 }
      );
    }

    const targetName = existingInstance.name;
    const connectionState = await evolutionApi.getConnectionState(targetName);
    let qrCodeBase64 = null;

    if (connectionState === 'DISCONNECTED' || connectionState === 'INITIALIZING') {
      try {
        const connectData = await evolutionApi.getQRCode(targetName);
        qrCodeBase64 = connectData?.base64 || (connectData as any)?.qrcode?.base64 || null;
      } catch (error) {
        // Ignora
      }
    }

    if (qrCodeBase64 && !qrCodeBase64.startsWith('data:')) {
      qrCodeBase64 = `data:image/png;base64,${qrCodeBase64}`;
    }

    const dbStatus = connectionState === 'CONNECTED' ? 'CONNECTED' : (connectionState === 'INITIALIZING' ? 'INITIALIZING' : 'DISCONNECTED');

    const wasDisconnected = existingInstance.status === 'DISCONNECTED';

    await prisma.whatsAppInstance.update({
      where: { id: existingInstance.id },
      data: {
        status: dbStatus,
        qrCode: qrCodeBase64,
        updatedAt: new Date(),
      },
    });

    // Auto-inicia warmup se conectou agora e flag está ativa
    if (dbStatus === 'CONNECTED' && wasDisconnected && existingInstance.autoWarmup) {
      try {
        const hasWarmup = await prisma.warmupCampaign.findFirst({
          where: {
            sourceInstance: existingInstance.name,
            status: { in: ['RUNNING', 'PAUSED'] }
          },
        });

        if (!hasWarmup) {
          // Busca outros chips conectados com telefone (exceto este)
          const otherChips = await prisma.whatsAppInstance.findMany({
            where: {
              status: 'CONNECTED',
              phone: { not: null },
              name: { not: existingInstance.name },
            },
            select: { phone: true, profileName: true, name: true },
          });

          if (otherChips.length > 0) {
            // Pega todos os telefones e cria 1 campanha com múltiplos targets
            const targetPhones = otherChips.map(c => c.phone!).join(',');

            await prisma.warmupCampaign.create({
              data: {
                name: `Auto: ${existingInstance.name}`,
                sourceInstance: existingInstance.name,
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
          }
        }
      } catch (err) {
        console.error('[Auto-warmup] Erro ao criar campanha:', err);
      }
    }

    return NextResponse.json({
      success: true,
      status: dbStatus,
      qrCode: qrCodeBase64,
    });
  } catch (error: any) {
    console.error('Erro ao conectar WhatsApp:', error);
    return NextResponse.json(
      { message: error.message || 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}
