import { Prisma } from '@prisma/client';
import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { evolutionApi } from '@/lib/evolution';
import { logger } from '@/lib/logger';
import {
  applyInvalidContactsAction,
  clearInvalidTagForValidContacts,
  findContactsForWhatsappValidation,
  ValidatableContact,
} from '@/lib/repositories/contact-sync-repository';

function buildValidationWhere(body: {
  ids?: unknown;
  groupId?: string;
  validateAll?: boolean;
}): Prisma.ContactWhereInput | null {
  if (Array.isArray(body.ids) && body.ids.length > 0) {
    return { id: { in: body.ids as string[] } };
  }
  if (body.groupId) {
    return { groupId: body.groupId };
  }
  if (body.validateAll) {
    return { optOut: false };
  }
  return null;
}

async function classifyContactsByWhatsapp(
  instanceName: string,
  contacts: ValidatableContact[]
) {
  const chunkSize = 50;
  const invalidIds: string[] = [];
  const validIds: string[] = [];

  for (let i = 0; i < contacts.length; i += chunkSize) {
    const chunk = contacts.slice(i, i + chunkSize);
    const checkResults = await evolutionApi.checkWhatsAppNumbers(
      instanceName,
      chunk.map((c) => c.phone)
    );

    for (const contact of chunk) {
      const cleanPhone = contact.phone.replace(/\D/g, '');
      const match = checkResults.find((r) => {
        const rNum =
          r.phone.replace(/\D/g, '') || r.formattedPhone.replace(/\D/g, '');
        return rNum.includes(cleanPhone) || cleanPhone.includes(rNum);
      });
      if (match?.exists === true) {
        validIds.push(contact.id);
      } else {
        invalidIds.push(contact.id);
      }
    }
  }

  return { validIds, invalidIds };
}

async function runWhatsappValidation(
  instanceName: string,
  where: Prisma.ContactWhereInput,
  actionOnInvalid: string
) {
  const contacts = await findContactsForWhatsappValidation(where);
  if (contacts.length === 0) {
    return NextResponse.json({
      success: true,
      message: 'Nenhum contato encontrado para validação.',
      stats: {
        totalChecked: 0,
        validCount: 0,
        invalidCount: 0,
        updatedCount: 0,
        deletedCount: 0,
      },
    });
  }

  const { validIds, invalidIds } = await classifyContactsByWhatsapp(
    instanceName,
    contacts
  );
  const { updatedCount, deletedCount } = await applyInvalidContactsAction(
    invalidIds,
    contacts,
    actionOnInvalid
  );
  await clearInvalidTagForValidContacts(validIds, contacts);

  return NextResponse.json({
    success: true,
    message: `Validação concluída: ${validIds.length} válidos e ${invalidIds.length} sem WhatsApp.`,
    stats: {
      totalChecked: contacts.length,
      validCount: validIds.length,
      invalidCount: invalidIds.length,
      updatedCount,
      deletedCount,
    },
  });
}

/**
 * POST /api/contacts/validate-whatsapp
 * Validador e Higienizador de Contatos em Lote via Evolution API.
 */
export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const body = await request.json();
    const {
      instanceName,
      ids,
      groupId,
      validateAll,
      actionOnInvalid = 'tag_and_optout',
    } = body;

    if (!instanceName) {
      return NextResponse.json(
        { message: 'Nome da instância do WhatsApp é obrigatório' },
        { status: 400 }
      );
    }

    const where = buildValidationWhere({ ids, groupId, validateAll });
    if (!where) {
      return NextResponse.json(
        { message: 'Selecione contatos, um grupo ou escolha validar todos.' },
        { status: 400 }
      );
    }

    return await runWhatsappValidation(instanceName, where, actionOnInvalid);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Erro interno no servidor';
    logger.error('Erro na validação em lote de WhatsApp', { message });
    return NextResponse.json({ message }, { status: 500 });
  }
}
