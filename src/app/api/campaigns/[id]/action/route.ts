import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { logger } from '@/lib/logger';
import { cancelCampaignJobs, queueMessage } from '@/lib/queue';
import {
  cancelPendingCampaignLogs,
  countConnectedCampaignInstances,
  countPendingCampaignLogs,
  findCampaignWithSegmentAndGroup,
  prepareCampaignLogsForStart,
  resolveCampaignTargetContacts,
  setCampaignStatus,
} from '@/lib/repositories/campaign-repository';

async function startCampaignAction(
  id: string,
  campaign: NonNullable<
    Awaited<ReturnType<typeof findCampaignWithSegmentAndGroup>>
  >
): Promise<NextResponse> {
  const connectedCount = await countConnectedCampaignInstances(
    campaign.instanceMode,
    campaign.instanceNames || []
  );
  if (connectedCount === 0) {
    return NextResponse.json(
      {
        message:
          'Nenhuma instância de WhatsApp conectada. Conecte ao menos um chip antes de disparar.',
      },
      { status: 400 }
    );
  }

  const contacts = await resolveCampaignTargetContacts(campaign);
  if (contacts.length === 0) {
    return NextResponse.json(
      {
        message:
          'A segmentação ou grupo selecionado não possui contatos válidos.',
      },
      { status: 400 }
    );
  }

  await setCampaignStatus(id, 'SENDING');
  await cancelCampaignJobs(id);

  const firstPending = await prepareCampaignLogsForStart(id, contacts);
  let startMessage = 'Campanha iniciada com sucesso';

  if (firstPending) {
    await queueMessage(
      {
        messageLogId: firstPending.id,
        campaignId: id,
        contactId: firstPending.contactId,
        phone: firstPending.contact.phone,
      },
      0
    );
  } else {
    const remainingPending = await countPendingCampaignLogs(id);
    if (remainingPending === 0) {
      await setCampaignStatus(id, 'COMPLETED');
      startMessage = 'Todos os contatos desta campanha já foram processados.';
    } else {
      startMessage = `Todos os ganchos já foram enviados. ${remainingPending} contato(s) aguardando resposta.`;
    }
  }

  logger.info(
    `[Campanha] ${campaign.name} iniciada/retomada. Disparos agendados dinamicamente.`
  );
  return NextResponse.json({
    success: true,
    message: startMessage,
  });
}

async function pauseCampaignAction(
  id: string,
  campaignName: string
): Promise<NextResponse> {
  await setCampaignStatus(id, 'PAUSED');
  await cancelCampaignJobs(id);
  logger.info(`[Campanha] ${campaignName} pausada. Fila limpa.`);
  return NextResponse.json({ success: true, message: 'Campanha pausada' });
}

async function cancelCampaignAction(
  id: string,
  campaignName: string
): Promise<NextResponse> {
  await setCampaignStatus(id, 'CANCELLED');
  await cancelCampaignJobs(id);
  await cancelPendingCampaignLogs(id);
  logger.info(`[Campanha] ${campaignName} cancelada.`);
  return NextResponse.json({ success: true, message: 'Campanha cancelada' });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const { id } = await params;
    const { action } = (await request.json()) as { action?: string };
    const campaign = await findCampaignWithSegmentAndGroup(id);
    if (!campaign) {
      return NextResponse.json(
        { message: 'Campanha não encontrada' },
        { status: 404 }
      );
    }

    if (action === 'START') return startCampaignAction(id, campaign);
    if (action === 'PAUSE') return pauseCampaignAction(id, campaign.name);
    if (action === 'CANCEL') return cancelCampaignAction(id, campaign.name);

    return NextResponse.json({ message: 'Ação inválida' }, { status: 400 });
  } catch (error: unknown) {
    logger.error(
      'Erro na ação da campanha:',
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
