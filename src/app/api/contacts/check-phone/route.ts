import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { evolutionApi } from '@/lib/evolution';
import { logger } from '@/lib/logger';
import { findContactByPhoneForCheck } from '@/lib/repositories/contact-repository';

// GET /api/contacts/check-phone?phone=5511999999999
// Retorna se o número já existe no banco, para feedback em tempo real no formulário
export async function GET(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const rawPhone = searchParams.get('phone') || '';

    if (!rawPhone || rawPhone.replace(/\D/g, '').length < 8) {
      return NextResponse.json({ exists: false });
    }

    const cleanPhone = evolutionApi.formatPhone(rawPhone);
    if (!cleanPhone) {
      return NextResponse.json({ exists: false });
    }

    const contact = await findContactByPhoneForCheck(cleanPhone);
    if (!contact) {
      return NextResponse.json({ exists: false });
    }

    return NextResponse.json({
      exists: true,
      contact: {
        id: contact.id,
        name: contact.name,
        optOut: contact.optOut,
        optOutAt: contact.optOutAt,
        group: contact.group,
        tags: contact.tags,
        createdAt: contact.createdAt,
      },
    });
  } catch (error: unknown) {
    logger.error(
      'Erro ao verificar telefone',
      error instanceof Error
        ? { message: error.message }
        : { error: String(error) }
    );
    return NextResponse.json({ exists: false });
  }
}
