import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

// GET - Busca proxy específico
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const proxy = await prisma.proxy.findUnique({
      where: { id: params.id },
    });
    if (!proxy) {
      return NextResponse.json({ error: 'Proxy não encontrado' }, { status: 404 });
    }
    return NextResponse.json(proxy);
  } catch (error) {
    console.error('Erro ao buscar proxy:', error);
    return NextResponse.json({ error: 'Erro ao buscar proxy' }, { status: 500 });
  }
}

// PATCH - Atualiza proxy
export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await req.json();
    const { url, name, isActive } = body;

    const updateData: any = {};
    if (url !== undefined) updateData.url = url;
    if (name !== undefined) updateData.name = name || null;
    if (isActive !== undefined) updateData.isActive = isActive;

    const proxy = await prisma.proxy.update({
      where: { id: params.id },
      data: updateData,
    });

    return NextResponse.json(proxy);
  } catch (error: any) {
    console.error('Erro ao atualizar proxy:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// DELETE - Remove proxy específico
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const proxy = await prisma.proxy.findUnique({ where: { id: params.id } });
    if (!proxy) {
      return NextResponse.json({ error: 'Proxy não encontrado' }, { status: 404 });
    }

    if (proxy.inUse) {
      return NextResponse.json(
        { error: 'Não é possível remover proxy em uso. Desconecte a instância primeiro.' },
        { status: 400 }
      );
    }

    await prisma.proxy.delete({ where: { id: params.id } });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Erro ao deletar proxy:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
