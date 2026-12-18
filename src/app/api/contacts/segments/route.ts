import { Prisma } from '@prisma/client';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getSessionUser } from '@/lib/auth';
import { logger } from '@/lib/logger';
import {
  countLinkedCampaignsForSegment,
  deleteContactSegmentRecord,
  findContactSegmentByName,
  listContactSegments,
  saveContactSegment,
} from '@/lib/repositories/contact-repository';

const segmentSchema = z.object({
  id: z.string().uuid().optional().nullable(),
  name: z.string().trim().min(1, 'Nome do segmento é obrigatório'),
  description: z.string().trim().optional().nullable(),
  filters: z.object({
    groupId: z.string().uuid().optional().nullable(),
    tags: z.array(z.string()).default([]),
    excludedTags: z.array(z.string()).default([]),
    engagement: z
      .enum(['ALL', 'READ', 'DELIVERED', 'UNENGAGED'])
      .default('ALL'),
    stageIds: z.array(z.string().uuid()).optional().default([]),
    funnelPreset: z
      .enum([
        'ALL',
        'TRIAL_EXPIRED',
        'TRIAL_ACTIVE',
        'REPLIED_NO_TRIAL',
        'SENT_NO_REPLY',
        'RECOVERY',
      ])
      .optional()
      .default('ALL'),
    excludeActiveSubscribers: z.boolean().optional().default(false),
    excludeOptOut: z.boolean().optional().default(false),
  }),
});

function toErrorMeta(err: unknown): Record<string, unknown> {
  return err instanceof Error
    ? { message: err.message }
    : { error: String(err) };
}

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const segments = await listContactSegments();
    return NextResponse.json({ success: true, segments });
  } catch (error: unknown) {
    logger.error('Erro ao listar segmentos', toErrorMeta(error));
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const body = await request.json();
    const result = segmentSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { message: result.error.issues[0].message },
        { status: 400 }
      );
    }

    const { id, name, description, filters } = result.data;
    if (!id) {
      const existing = await findContactSegmentByName(name);
      if (existing) {
        return NextResponse.json(
          { message: 'Já existe um segmento com esse nome' },
          { status: 400 }
        );
      }
    }

    const segment = await saveContactSegment({
      id,
      name,
      description,
      filters: filters as Prisma.InputJsonValue,
    });
    return NextResponse.json({ success: true, segment });
  } catch (error: unknown) {
    logger.error('Erro ao salvar segmento', toErrorMeta(error));
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json(
        { message: 'ID do segmento não informado' },
        { status: 400 }
      );
    }

    const linkedCampaigns = await countLinkedCampaignsForSegment(id);
    if (linkedCampaigns > 0) {
      return NextResponse.json(
        {
          message: 'Não é possível excluir um segmento vinculado a campanhas',
        },
        { status: 400 }
      );
    }

    await deleteContactSegmentRecord(id);
    return NextResponse.json({
      success: true,
      message: 'Segmento excluído com sucesso',
    });
  } catch (error: unknown) {
    logger.error('Erro ao excluir segmento', toErrorMeta(error));
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}
