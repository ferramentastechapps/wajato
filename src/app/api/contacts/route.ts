import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { logger } from '@/lib/logger';
import { evolutionApi } from '@/lib/evolution';
import { contactSchema, contactImportSchema } from '@/lib/validation';
import {
  buildContactsWhere,
  formatContactsCsvResponse,
  importContactsBatch,
} from '@/lib/contacts-api-helpers';
import {
  deleteAllContacts,
  deleteContactById,
  deleteContactsByGroup,
  deleteContactsByIds,
  deleteNoWhatsappContacts,
  deleteUngroupedContacts,
  listContactsWithStats,
  upsertSingleContactRecord,
} from '@/lib/repositories/contact-repository';

function toErrorMeta(err: unknown): Record<string, unknown> {
  return err instanceof Error
    ? { message: err.message }
    : { error: String(err) };
}

async function handleBulkImportContacts(body: unknown) {
  const result = contactImportSchema.safeParse(body);
  if (!result.success) {
    return NextResponse.json(
      { message: result.error.issues[0].message },
      { status: 400 }
    );
  }

  const { contacts, groupId: defaultGroupId } = result.data;
  const bulkResult = await importContactsBatch(contacts, defaultGroupId);
  return NextResponse.json({
    success: true,
    message: `${bulkResult.count} contatos importados com sucesso.`,
    count: bulkResult.count,
  });
}

async function handleBulkDeleteAction(
  body: Record<string, unknown>
): Promise<NextResponse | null> {
  if (body.action === 'clear_all') {
    const result = await deleteAllContacts();
    return NextResponse.json({
      success: true,
      message: 'Todos os contatos foram excluídos.',
      count: result.count,
    });
  }
  if (body.action === 'delete_by_group') {
    if (!body.groupId || typeof body.groupId !== 'string') {
      return NextResponse.json(
        { message: 'Grupo não informado' },
        { status: 400 }
      );
    }
    const result = await deleteContactsByGroup(body.groupId);
    return NextResponse.json({
      success: true,
      message: 'Contatos do grupo excluídos.',
      count: result.count,
    });
  }
  if (body.action === 'delete_ungrouped') {
    const result = await deleteUngroupedContacts();
    return NextResponse.json({
      success: true,
      message: 'Contatos avulsos excluídos.',
      count: result.count,
    });
  }
  if (body.action === 'delete_no_whatsapp') {
    const result = await deleteNoWhatsappContacts();
    return NextResponse.json({
      success: true,
      message: `${result.count} contatos sem WhatsApp foram excluídos com sucesso.`,
      count: result.count,
    });
  }
  return null;
}

export async function GET(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '50', 10);
    const where = buildContactsWhere(user, searchParams);
    const exportCsv = searchParams.get('export') === 'csv';

    const { contacts, total, groups, activeCount, optOutCount } =
      await listContactsWithStats(where, (page - 1) * limit, limit, exportCsv);

    if (exportCsv) {
      return formatContactsCsvResponse(contacts);
    }

    return NextResponse.json({
      success: true,
      contacts,
      groups,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      stats: { total, active: activeCount, optOut: optOutCount },
    });
  } catch (error: unknown) {
    logger.error('Erro ao listar contatos', toErrorMeta(error));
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

    const body = (await request.json()) as Record<string, unknown>;
    if (body.contacts && Array.isArray(body.contacts)) {
      return handleBulkImportContacts(body);
    }

    const result = contactSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { message: result.error.issues[0].message },
        { status: 400 }
      );
    }

    const data = result.data;
    const targetCompanyId =
      user.role !== 'ADMIN' ? user.companyId || null : data.companyId || null;

    const contact = await upsertSingleContactRecord({
      cleanPhone: evolutionApi.formatPhone(data.phone),
      name: data.name,
      tags: data.tags,
      groupId: data.groupId,
      stageId: data.stageId,
      value: data.value,
      notes: data.notes,
      targetCompanyId,
      preferredInstanceName: data.preferredInstanceName,
      optOut: data.optOut,
      chatbotPausedUntil: data.chatbotPausedUntil,
    });

    return NextResponse.json({ success: true, contact });
  } catch (error: unknown) {
    logger.error('Erro ao salvar contato', toErrorMeta(error));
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
    if (id) {
      await deleteContactById(id);
      return NextResponse.json({ success: true, message: 'Contato excluído' });
    }

    const body = (await request.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    const bulkResponse = await handleBulkDeleteAction(body);
    if (bulkResponse) return bulkResponse;

    if (body.ids && Array.isArray(body.ids)) {
      await deleteContactsByIds(body.ids as string[]);
      return NextResponse.json({
        success: true,
        message: 'Contatos excluídos em lote',
      });
    }

    return NextResponse.json(
      { message: 'Parâmetro ID, lista de IDs ou ação em massa ausente' },
      { status: 400 }
    );
  } catch (error: unknown) {
    logger.error('Erro ao excluir contato', toErrorMeta(error));
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}
