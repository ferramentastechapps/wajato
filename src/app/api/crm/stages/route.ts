import type { Prisma } from '@prisma/client';
import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { computePipelineMetrics } from '@/lib/crm-metrics';
import { evolutionApi } from '@/lib/evolution';
import { logger } from '@/lib/logger';
import {
  ensureStandardCrmStages,
  syncCrmPipelineLeads,
} from '@/lib/crm-pipeline';
import {
  deleteCrmStageRecord,
  getCrmStagesAndUnassigned,
  moveCrmContactStage,
  reorderCrmStagesBatch,
  saveCrmStageRecord,
  updateCrmContactRecord,
  upsertCrmQuickLead,
} from '@/lib/repositories/crm-repository';
import { z } from 'zod';

const stageSchema = z.object({
  id: z.string().uuid().optional().nullable(),
  name: z.string().trim().min(1, 'Nome do estágio é obrigatório'),
  color: z.string().trim().default('#3b82f6'),
  order: z.coerce.number().int().default(0),
});

const moveSchema = z.object({
  contactId: z.string().uuid('ID de contato inválido'),
  stageId: z.string().uuid('ID de estágio inválido').nullable(),
});

const updateContactSchema = z.object({
  contactId: z.string().uuid('ID de contato inválido'),
  name: z.string().trim().nullable().optional(),
  phone: z.string().trim().optional(),
  value: z.coerce.number().min(0).optional(),
  tags: z.array(z.string().trim()).optional(),
  notes: z.string().nullable().optional(),
  stageId: z.string().uuid('ID de estágio inválido').nullable().optional(),
  groupId: z.string().uuid('ID de grupo inválido').nullable().optional(),
  preferredInstanceName: z.preprocess(
    (val) => (val === '' ? null : val),
    z.string().trim().nullable().optional()
  ),
});

const quickAddLeadSchema = z.object({
  name: z.string().trim().nullable().optional(),
  phone: z.string().trim().min(8, 'O telefone deve ter no mínimo 8 dígitos'),
  value: z.coerce.number().min(0).default(0),
  tags: z.array(z.string().trim()).default([]),
  notes: z.string().nullable().optional(),
  stageId: z.string().uuid('ID de estágio inválido').nullable().optional(),
  groupId: z.string().uuid('ID de grupo inválido').nullable().optional(),
  preferredInstanceName: z.preprocess(
    (val) => (val === '' ? null : val),
    z.string().trim().nullable().optional()
  ),
});

const reorderSchema = z.object({
  stages: z.array(
    z.object({
      id: z.string().uuid(),
      order: z.number().int(),
    })
  ),
});

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const contactWhere: Prisma.ContactWhereInput = {};
    if (user.role !== 'ADMIN') {
      contactWhere.companyId = user.companyId || '__none__';
    }

    const { stages, unassignedContacts, unassignedTotal } =
      await getCrmStagesAndUnassigned(contactWhere);
    const metrics = computePipelineMetrics(stages, unassignedContacts);

    return NextResponse.json({
      success: true,
      stages,
      unassignedContacts,
      unassignedTotal,
      metrics,
    });
  } catch (error: unknown) {
    logger.error(
      'Erro ao listar estágios do CRM:',
      error instanceof Error ? error : { error: String(error) }
    );
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}

async function handleMoveAction(body: unknown): Promise<NextResponse> {
  const result = moveSchema.safeParse(body);
  if (!result.success) {
    return NextResponse.json(
      { message: result.error.issues[0].message },
      { status: 400 }
    );
  }
  const contact = await moveCrmContactStage(
    result.data.contactId,
    result.data.stageId
  );
  return NextResponse.json({ success: true, contact });
}

function buildRelationUpdate(
  id: string | null | undefined
): { connect: { id: string } } | { disconnect: true } | undefined {
  if (id === undefined) return undefined;
  return id ? { connect: { id } } : { disconnect: true };
}

async function handleUpdateContactAction(body: unknown): Promise<NextResponse> {
  const result = updateContactSchema.safeParse(body);
  if (!result.success) {
    return NextResponse.json(
      { message: result.error.issues[0].message },
      { status: 400 }
    );
  }
  const {
    contactId,
    name,
    phone,
    value,
    tags,
    notes,
    stageId,
    groupId,
    preferredInstanceName,
  } = result.data;
  const updateData: Prisma.ContactUpdateInput = {};
  if (name !== undefined) updateData.name = name || null;
  if (phone !== undefined) updateData.phone = evolutionApi.formatPhone(phone);
  if (value !== undefined) updateData.value = value;
  if (tags !== undefined) updateData.tags = tags;
  if (notes !== undefined) updateData.notes = notes || null;
  if (preferredInstanceName !== undefined) {
    updateData.preferredInstanceName = preferredInstanceName || null;
  }
  const stageRel = buildRelationUpdate(stageId);
  if (stageRel) updateData.stage = stageRel;
  const groupRel = buildRelationUpdate(groupId);
  if (groupRel) updateData.group = groupRel;

  const contact = await updateCrmContactRecord(contactId, updateData);
  return NextResponse.json({ success: true, contact });
}

async function handleQuickAddLeadAction(
  body: unknown,
  user: { role: string; companyId: string | null }
): Promise<NextResponse> {
  const result = quickAddLeadSchema.safeParse(body);
  if (!result.success) {
    return NextResponse.json(
      { message: result.error.issues[0].message },
      { status: 400 }
    );
  }

  const {
    name,
    phone,
    value,
    tags,
    notes,
    stageId,
    groupId,
    preferredInstanceName,
  } = result.data;
  const cleanPhone = evolutionApi.formatPhone(phone);
  const contact = await upsertCrmQuickLead({
    cleanPhone,
    name,
    value,
    tags,
    notes,
    stageId,
    groupId,
    preferredInstanceName,
    companyId: user.role !== 'ADMIN' ? user.companyId || null : null,
  });
  return NextResponse.json({ success: true, contact });
}

async function handleReorderStagesAction(body: unknown): Promise<NextResponse> {
  const result = reorderSchema.safeParse(body);
  if (!result.success) {
    return NextResponse.json(
      { message: result.error.issues[0].message },
      { status: 400 }
    );
  }
  await reorderCrmStagesBatch(result.data.stages);
  return NextResponse.json({ success: true });
}

async function handleSyncPipelineAction(
  body: { mode?: string; forceUpgrade?: boolean },
  user: { role: string; companyId: string | null }
): Promise<NextResponse> {
  if (body.forceUpgrade) {
    await ensureStandardCrmStages({ forceUpgrade: true });
  }
  const mode =
    body.mode === 'full' || body.mode === 'unassigned' ? body.mode : 'advance';
  const companyId = user.role !== 'ADMIN' ? user.companyId || null : null;
  const stats = await syncCrmPipelineLeads({ mode, companyId });
  return NextResponse.json({ success: true, stats });
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const body = (await request.json()) as {
      action?: string;
      mode?: string;
      forceUpgrade?: boolean;
    };
    if (body.action === 'MOVE') return handleMoveAction(body);
    if (body.action === 'UPDATE_CONTACT') {
      return handleUpdateContactAction(body);
    }
    if (body.action === 'QUICK_ADD_LEAD') {
      return handleQuickAddLeadAction(body, user);
    }
    if (body.action === 'REORDER_STAGES') {
      return handleReorderStagesAction(body);
    }
    if (body.action === 'SYNC_PIPELINE') {
      return handleSyncPipelineAction(body, user);
    }
    if (body.action === 'APPLY_STANDARD_FUNNEL') {
      return handleSyncPipelineAction(
        { mode: body.mode || 'advance', forceUpgrade: true },
        user
      );
    }

    const result = stageSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { message: result.error.issues[0].message },
        { status: 400 }
      );
    }

    const stage = await saveCrmStageRecord(result.data);
    return NextResponse.json({ success: true, stage });
  } catch (error: unknown) {
    logger.error(
      'Erro ao salvar estágio/lead do CRM:',
      error instanceof Error ? error : { error: String(error) }
    );
    return NextResponse.json(
      {
        message:
          error instanceof Error ? error.message : 'Erro interno no servidor',
      },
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
        { message: 'ID do estágio não informado' },
        { status: 400 }
      );
    }

    await deleteCrmStageRecord(id);
    return NextResponse.json({
      success: true,
      message: 'Estágio excluído com sucesso',
    });
  } catch (error: unknown) {
    logger.error(
      'Erro ao excluir estágio do CRM:',
      error instanceof Error ? error : { error: String(error) }
    );
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}
