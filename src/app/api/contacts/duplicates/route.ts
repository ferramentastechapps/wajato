import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { logger } from '@/lib/logger';
import { listNamedContactsForDuplicates } from '@/lib/repositories/contact-repository';

/**
 * GET /api/contacts/duplicates
 * Retorna pares de contatos que possuem o mesmo nome (case-insensitive)
 * mas números de telefone diferentes (possíveis duplicatas).
 */
export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const allContacts = await listNamedContactsForDuplicates();
    const byName: Record<string, typeof allContacts> = {};

    for (const contact of allContacts) {
      if (!contact.name) continue;
      const normalizedName = contact.name.trim().toLowerCase();
      if (!byName[normalizedName]) byName[normalizedName] = [];
      byName[normalizedName].push(contact);
    }

    const duplicateGroups = Object.entries(byName)
      .filter(([, contacts]) => contacts.length > 1)
      .map(([name, contacts]) => ({ name, contacts }));

    return NextResponse.json({
      success: true,
      total: duplicateGroups.reduce((acc, g) => acc + g.contacts.length, 0),
      groups: duplicateGroups.length,
      duplicates: duplicateGroups,
    });
  } catch (error: unknown) {
    logger.error(
      'Erro ao buscar duplicatas',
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
