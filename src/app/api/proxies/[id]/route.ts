import type { Prisma } from '@prisma/client';
import { NextRequest, NextResponse } from 'next/server';
import { logger } from '@/lib/logger';
import { findProxyConflict } from '@/lib/proxy-allocation';
import {
  deleteProxyById,
  findProxyById,
  updateProxyById,
} from '@/lib/repositories/proxy-repository';

interface PatchProxyBody {
  url?: string;
  name?: string | null;
  isActive?: boolean;
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const proxy = await findProxyById(id);
    if (!proxy) {
      return NextResponse.json(
        { error: 'Proxy não encontrado' },
        { status: 404 }
      );
    }
    return NextResponse.json(proxy);
  } catch (error: unknown) {
    logger.error(
      'Erro ao buscar proxy:',
      error instanceof Error ? error : { error: String(error) }
    );
    return NextResponse.json(
      { error: 'Erro ao buscar proxy' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = (await req.json()) as PatchProxyBody;
    const updateData: Prisma.ProxyUpdateInput = {};
    if (body.url !== undefined) updateData.url = body.url;
    if (body.name !== undefined) updateData.name = body.name || null;
    if (body.isActive !== undefined) updateData.isActive = body.isActive;

    const proxy = await updateProxyById(id, updateData);
    return NextResponse.json(proxy);
  } catch (error: unknown) {
    logger.error(
      'Erro ao atualizar proxy:',
      error instanceof Error ? error : { error: String(error) }
    );
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Erro interno' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const proxy = await findProxyById(id);
    if (!proxy) {
      return NextResponse.json(
        { error: 'Proxy não encontrado' },
        { status: 404 }
      );
    }
    const conflict = await findProxyConflict(proxy.url);
    if (conflict) {
      return NextResponse.json(
        {
          error: `Não é possível remover proxy em uso pela instância "${conflict.instanceName}". Desconecte ou troque o proxy da instância primeiro.`,
        },
        { status: 400 }
      );
    }

    await deleteProxyById(id);
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    logger.error(
      'Erro ao deletar proxy:',
      error instanceof Error ? error : { error: String(error) }
    );
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Erro interno' },
      { status: 500 }
    );
  }
}
