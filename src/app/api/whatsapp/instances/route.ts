import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { evolutionApi } from '@/lib/evolution';
import { prisma } from '@/lib/prisma';
import {
  autoRegisterMissingApiInstances,
  syncAndEnrichInstance,
} from '@/lib/whatsapp/instances-sync';

// GET — Lista e sincroniza todas as instâncias do banco local com a Evolution API
export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const apiInstances = await evolutionApi.fetchInstances();
    await autoRegisterMissingApiInstances(apiInstances, user.companyId);

    const whereInst: any = {};
    if (user.role !== 'ADMIN') {
      whereInst.companyId = user.companyId || '__none__';
    }

    const dbInstances = await prisma.whatsAppInstance.findMany({
      where: whereInst,
      include: { company: { select: { id: true, name: true } } },
      orderBy: { name: 'asc' },
    });

    const enrichedInstances = await Promise.all(
      dbInstances.map((dbInst) => syncAndEnrichInstance(dbInst, apiInstances))
    );

    return NextResponse.json(enrichedInstances);
  } catch (error: any) {
    console.error('Erro ao listar conexões:', error);
    return NextResponse.json(
      { error: error.message || 'Erro interno' },
      { status: 500 }
    );
  }
}

// POST — Cadastra uma nova instância (cria no gateway e insere no banco local)
export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const body = await req.json();
    const { name, proxy } = body;

    if (!name || typeof name !== 'string') {
      return NextResponse.json(
        { error: 'O nome da instância é obrigatório' },
        { status: 400 }
      );
    }

    const cleanName = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '');
    if (!cleanName) {
      return NextResponse.json(
        { error: 'Nome de instância inválido' },
        { status: 400 }
      );
    }

    const existing = await prisma.whatsAppInstance.findUnique({
      where: { name: cleanName },
    });
    if (existing) {
      return NextResponse.json(
        { error: 'Já existe uma instância cadastrada com este nome' },
        { status: 400 }
      );
    }

    let qrCodeBase64 = null;
    let connectionState: 'CONNECTED' | 'INITIALIZING' | 'DISCONNECTED' =
      'DISCONNECTED';

    try {
      const createData = await evolutionApi.createInstance(cleanName);
      qrCodeBase64 = createData?.qrcode?.base64 || null;
      connectionState =
        createData?.instance?.status === 'open'
          ? 'CONNECTED'
          : qrCodeBase64
            ? 'DISCONNECTED'
            : 'INITIALIZING';
    } catch (err: any) {
      try {
        const qrData = await evolutionApi.getQRCode(cleanName);
        qrCodeBase64 = qrData?.base64 || null;
        connectionState = 'DISCONNECTED';
      } catch {
        return NextResponse.json(
          { error: err.message || 'Erro ao criar instância na API Evolution' },
          { status: 500 }
        );
      }
    }

    const dbStatus =
      connectionState === 'CONNECTED'
        ? 'CONNECTED'
        : qrCodeBase64
          ? 'DISCONNECTED'
          : 'INITIALIZING';
    const newInst = await prisma.whatsAppInstance.create({
      data: {
        name: cleanName,
        status: dbStatus,
        qrCode: qrCodeBase64,
        proxy: proxy || null,
        companyId: user.companyId || null,
      },
    });

    if (proxy) {
      try {
        await evolutionApi.setInstanceProxy(cleanName, proxy);
        console.log(
          `[POST Instance] Proxy configurado com sucesso para ${cleanName}`
        );
      } catch (proxyErr) {
        console.error(
          `[POST Instance] Erro ao configurar proxy para ${cleanName}:`,
          proxyErr
        );
      }
    }

    const appUrl =
      process.env.APP_URL ||
      process.env.NEXT_PUBLIC_APP_URL ||
      'http://localhost:3000';
    try {
      await evolutionApi.setWebhook(cleanName, `${appUrl}/api/webhook`);
    } catch (webhookErr) {
      console.error(
        `Erro ao configurar webhook para ${cleanName}:`,
        webhookErr
      );
    }

    return NextResponse.json(
      { success: true, instance: newInst },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('Erro ao cadastrar instância:', error);
    return NextResponse.json(
      { error: error.message || 'Erro interno' },
      { status: 500 }
    );
  }
}
