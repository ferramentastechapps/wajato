import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { evolutionApi } from '@/lib/evolution';
import { logger } from '@/lib/logger';
import {
  ImportedContactInfo,
  resolveOrCreateImportGroup,
  upsertImportedContactsBatch,
} from '@/lib/repositories/contact-sync-repository';

interface ImportParticipantCandidate {
  id?: string;
  phoneNumber?: string;
  name?: string;
  admin?: string | null;
  isAdmin?: boolean;
  isSuperAdmin?: boolean;
}

function validateImportPayload(body: {
  instanceName?: unknown;
  groupJids?: unknown;
  targetGroupId?: unknown;
  createGroupName?: unknown;
}): string | null {
  if (!body.instanceName || typeof body.instanceName !== 'string') {
    return 'instanceName é obrigatório';
  }
  if (!Array.isArray(body.groupJids) || body.groupJids.length === 0) {
    return 'Selecione ao menos um grupo';
  }
  if (!body.targetGroupId && !body.createGroupName) {
    return 'Informe um grupo de contatos de destino ou um nome para criar um novo';
  }
  return null;
}

function isGroupAdmin(p: ImportParticipantCandidate): boolean {
  return Boolean(p.admin || p.isAdmin || p.isSuperAdmin);
}

function collectGroupParticipant(
  p: ImportParticipantCandidate,
  groupTag: string | null,
  phoneSet: Set<string>,
  contactMap: Map<string, ImportedContactInfo>
) {
  const finalJid = p.phoneNumber || p.id;
  if (!finalJid) return;

  const rawPhone = finalJid.split('@')[0];
  if (!rawPhone) return;

  const formatted = evolutionApi.formatPhone(rawPhone);
  if (!formatted) return;

  phoneSet.add(formatted);
  const info = contactMap.get(formatted) || { name: null, tags: [] };
  if (!info.name && p.name) info.name = p.name;
  if (groupTag && !info.tags.includes(groupTag)) info.tags.push(groupTag);
  contactMap.set(formatted, info);
}

async function gatherParticipantsFromGroups(
  instanceName: string,
  groupJids: string[]
) {
  const groupNameByJid = new Map<string, string>();
  const allGroups = await evolutionApi.fetchGroups(instanceName);
  for (const g of allGroups) {
    if (g?.id && g?.subject) {
      groupNameByJid.set(g.id, String(g.subject).trim());
    }
  }

  const phoneSet = new Set<string>();
  const contactMap = new Map<string, ImportedContactInfo>();
  let adminsSkipped = 0;

  for (const groupJid of groupJids) {
    const participants = (await evolutionApi.fetchGroupParticipants(
      instanceName,
      groupJid
    )) as ImportParticipantCandidate[];
    const groupTag = groupNameByJid.get(groupJid) || null;

    for (const p of participants) {
      if (isGroupAdmin(p)) {
        adminsSkipped++;
        continue;
      }
      collectGroupParticipant(p, groupTag, phoneSet, contactMap);
    }
  }

  return { phoneSet, contactMap, adminsSkipped };
}

/**
 * POST /api/contacts/import-whatsapp
 */
export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const body = await request.json();
    const validationError = validateImportPayload(body);
    if (validationError) {
      return NextResponse.json({ message: validationError }, { status: 400 });
    }

    const { instanceName, groupJids, targetGroupId, createGroupName } = body;
    const finalGroupId = await resolveOrCreateImportGroup(
      targetGroupId,
      createGroupName,
      instanceName
    );
    if (!finalGroupId) {
      return NextResponse.json(
        { message: 'Grupo de contatos não encontrado' },
        { status: 404 }
      );
    }

    const { phoneSet, contactMap, adminsSkipped } =
      await gatherParticipantsFromGroups(instanceName, groupJids);

    if (phoneSet.size === 0) {
      return NextResponse.json({
        success: true,
        message: 'Nenhum participante encontrado nos grupos selecionados.',
        imported: 0,
        skipped: 0,
        total: 0,
      });
    }

    const phonesArray = Array.from(phoneSet);
    const { created, updated } = await upsertImportedContactsBatch(
      finalGroupId,
      phonesArray,
      contactMap
    );

    return NextResponse.json({
      success: true,
      message:
        `Importação concluída: ${created} novos contatos criados, ${updated} contatos existentes atualizados.` +
        (adminsSkipped > 0
          ? ` ${adminsSkipped} administradores ignorados.`
          : ''),
      imported: created,
      updated,
      total: phonesArray.length,
      adminsSkipped,
    });
  } catch (error: unknown) {
    logger.error(
      'Erro ao importar contatos do WhatsApp',
      error instanceof Error
        ? { message: error.message }
        : { error: String(error) }
    );
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}
