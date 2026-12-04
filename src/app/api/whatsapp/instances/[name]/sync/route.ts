import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { evolutionApi } from '@/lib/evolution';

export async function POST(
  request: Request,
  { params }: { params: { name: string } }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const instanceName = params.name;

    // Busca status real na Evolution API
    const status = await evolutionApi.getConnectionState(instanceName);

    // Atualiza no banco
    await prisma.whatsAppInstance.update({
      where: { name: instanceName },
      data: {
        status,
        updatedAt: new Date(),
      },
    });

    console.log(`[Sync] Instância ${instanceName} sincronizada: ${status}`);

    return NextResponse.json({
      success: true,
      status,
      message: `Status atualizado para ${status}`
    });
  } catch (error: any) {
    console.error('[Sync] Erro ao sincronizar instância:', error);
    return NextResponse.json(
      { message: 'Erro ao sincronizar status da instância' },
      { status: 500 }
    );
  }
}
