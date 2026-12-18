import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getSessionUser } from '@/lib/auth';
import { logger } from '@/lib/logger';
import {
  buildRemarketingOverview,
  launchRemarketingCampaign,
  previewRemarketingAudience,
  sendDirectRecoveryMessage,
  upsertRemarketingSegment,
} from '@/lib/crm-remarketing';

const presetEnum = z.enum([
  'ALL',
  'TRIAL_EXPIRED',
  'TRIAL_ACTIVE',
  'REPLIED_NO_TRIAL',
  'SENT_NO_REPLY',
  'RECOVERY',
]);

const previewSchema = z.object({
  action: z.literal('PREVIEW'),
  funnelPreset: presetEnum.optional(),
  stageId: z.string().uuid().nullable().optional(),
});

const createSegmentSchema = z.object({
  action: z.literal('CREATE_SEGMENT'),
  name: z.string().trim().min(1, 'Nome do segmento é obrigatório'),
  description: z.string().trim().nullable().optional(),
  funnelPreset: presetEnum.optional(),
  stageId: z.string().uuid().nullable().optional(),
});

const launchSchema = z.object({
  action: z.literal('LAUNCH_CAMPAIGN'),
  campaignName: z.string().trim().min(1, 'Nome da campanha é obrigatório'),
  funnelPreset: presetEnum.optional(),
  stageId: z.string().uuid().nullable().optional(),
  templateId: z.string().uuid().nullable().optional(),
  customMessage: z.string().trim().nullable().optional(),
  delayMin: z.coerce.number().int().min(5).optional(),
  delayMax: z.coerce.number().int().min(5).optional(),
  startHour: z.coerce.number().int().min(0).max(23).optional(),
  endHour: z.coerce.number().int().min(0).max(23).optional(),
  startNow: z.boolean().optional(),
});

const directRecoverySchema = z.object({
  action: z.literal('SEND_RECOVERY_MESSAGE'),
  contactId: z.string().uuid('ID de contato inválido'),
  message: z.string().trim().nullable().optional(),
});

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const overview = await buildRemarketingOverview(
      user.role !== 'ADMIN' ? user.companyId : undefined
    );
    return NextResponse.json({ success: true, ...overview });
  } catch (error: unknown) {
    logger.error(
      '[CRM Remarketing] Erro ao carregar visão geral:',
      error instanceof Error ? error : { error: String(error) }
    );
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

    const body = (await request.json().catch(() => ({}))) as {
      action?: string;
    };

    if (body.action === 'PREVIEW') {
      const parsed = previewSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { message: parsed.error.issues[0].message },
          { status: 400 }
        );
      }
      const preview = await previewRemarketingAudience(parsed.data);
      return NextResponse.json({ success: true, ...preview });
    }

    if (body.action === 'CREATE_SEGMENT') {
      const parsed = createSegmentSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { message: parsed.error.issues[0].message },
          { status: 400 }
        );
      }
      const segment = await upsertRemarketingSegment({
        name: parsed.data.name,
        description: parsed.data.description,
        filters: {
          funnelPreset: parsed.data.funnelPreset ?? 'ALL',
          stageIds: parsed.data.stageId ? [parsed.data.stageId] : [],
          excludeActiveSubscribers: true,
          excludeOptOut: true,
        },
      });
      return NextResponse.json({ success: true, segment });
    }

    if (body.action === 'LAUNCH_CAMPAIGN') {
      const parsed = launchSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { message: parsed.error.issues[0].message },
          { status: 400 }
        );
      }
      const outcome = await launchRemarketingCampaign({
        ...parsed.data,
        companyId: user.role !== 'ADMIN' ? user.companyId : null,
      });
      if (!outcome.ok) {
        return NextResponse.json(
          { message: outcome.message },
          { status: outcome.status }
        );
      }
      return NextResponse.json({ success: true, ...outcome });
    }

    if (body.action === 'SEND_RECOVERY_MESSAGE') {
      const parsed = directRecoverySchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { message: parsed.error.issues[0].message },
          { status: 400 }
        );
      }
      const outcome = await sendDirectRecoveryMessage(parsed.data);
      if (!outcome.ok) {
        return NextResponse.json(
          { message: outcome.message },
          { status: outcome.status }
        );
      }
      return NextResponse.json({ success: true, ...outcome });
    }

    return NextResponse.json({ message: 'Ação inválida' }, { status: 400 });
  } catch (error: unknown) {
    logger.error(
      '[CRM Remarketing] Erro no POST:',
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
