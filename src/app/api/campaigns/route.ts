import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const campaigns = await prisma.campaign.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        group: { select: { id: true, name: true } },
        segment: { select: { id: true, name: true } },
        template: { select: { id: true, name: true, imageUrl: true } },
        followUpTemplate: { select: { id: true, name: true, imageUrl: true } },
        company: { select: { id: true, name: true, segment: true } },
        _count: {
          select: { logs: true },
        },
      },
    });

    // Formata retorno com contagem de status de logs para cada campanha
    const formattedCampaigns = await Promise.all(
      campaigns.map(async (camp) => {
        const stats = await prisma.messageLog.groupBy({
          by: ['status'],
          where: { campaignId: camp.id },
          _count: { id: true },
        });

        const statusCounts = {
          PENDING: 0,
          SENT: 0,
          DELIVERED: 0,
          READ: 0,
          FAILED: 0,
        };

        stats.forEach((s) => {
          statusCounts[s.status as keyof typeof statusCounts] = s._count.id;
        });

        const totalSent = statusCounts.SENT + statusCounts.DELIVERED + statusCounts.READ;

        return {
          ...camp,
          stats: {
            total: camp._count.logs,
            sent: totalSent,
            delivered: statusCounts.DELIVERED,
            read: statusCounts.READ,
            failed: statusCounts.FAILED,
            pending: statusCounts.PENDING,
          },
        };
      })
    );

    return NextResponse.json({ success: true, campaigns: formattedCampaigns });
  } catch (error: any) {
    console.error('Erro ao listar campanhas:', error);
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}

import { campaignSchema } from '@/lib/validation';

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const body = await request.json();
    const result = campaignSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { message: result.error.issues[0].message },
        { status: 400 }
      );
    }

    const { name, templateId, groupId, segmentId, companyId, delayMin, delayMax, messageVariants, batchSize, batchCooldown, startHour, endHour, allowedDays, instanceMode, instanceNames, scheduledAt, followUpEnabled, followUpTemplateId, followUpDelayHours } = result.data;

    // Se companyId não foi informado, busca a empresa padrão
    let finalCompanyId = companyId;
    if (!finalCompanyId) {
      const defaultComp = await prisma.company.findFirst({
        where: { isDefault: true },
      });
      if (defaultComp) {
        finalCompanyId = defaultComp.id;
      }
    }

    const campaign = await prisma.campaign.create({
      data: {
        name,
        templateId,
        followUpEnabled: !!followUpEnabled,
        followUpTemplateId: followUpEnabled && followUpTemplateId ? followUpTemplateId : null,
        followUpDelayHours: followUpDelayHours || 24,
        groupId: groupId || null,
        segmentId: segmentId || null,
        companyId: finalCompanyId || null,
        delayMin,
        delayMax,
        messageVariants: messageVariants || [],
        batchSize: batchSize || 0,
        batchCooldown: batchCooldown || 600,
        startHour: startHour ?? 8,
        endHour: endHour ?? 20,
        allowedDays: allowedDays || [1, 2, 3, 4, 5, 6],
        instanceMode: instanceMode || 'AUTO_MATURE',
        instanceNames: instanceNames || [],
        scheduledAt: scheduledAt ? new Date(scheduledAt) : null,
        status: 'DRAFT',
      },
      include: {
        group: { select: { name: true } },
        segment: { select: { name: true } },
        template: { select: { name: true } },
        followUpTemplate: { select: { name: true } },
        company: { select: { name: true } },
      },
    });

    return NextResponse.json({ success: true, campaign });
  } catch (error: any) {
    console.error('Erro ao criar campanha:', error);
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}

