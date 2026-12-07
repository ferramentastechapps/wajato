import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { evolutionApi } from '@/lib/evolution';
import { logger } from '@/lib/logger';

/**
 * POST /api/contacts/check-whatsapp
 * Body: { phone: string, instanceName: string }
 * Verifica se um número está ativo no WhatsApp via Evolution API
 */
async function verifyWhatsappPresence(instanceName: string, phone: string) {
  const cleanPhone = evolutionApi.formatPhone(phone);
  if (!cleanPhone) {
    return NextResponse.json({ exists: false, message: 'Número inválido' });
  }

  const result = await evolutionApi.checkWhatsAppNumber(
    instanceName,
    cleanPhone
  );

  return NextResponse.json({
    exists: result?.exists ?? false,
    jid: result?.jid ?? null,
    name: result?.name ?? null,
  });
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const { phone, instanceName } = await request.json();
    if (!phone || !instanceName) {
      return NextResponse.json(
        { message: 'phone e instanceName são obrigatórios' },
        { status: 400 }
      );
    }

    return await verifyWhatsappPresence(instanceName, phone);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error('Erro ao verificar WhatsApp', { message });
    // Retorna false em vez de 500 para não quebrar a UI
    return NextResponse.json({ exists: false, error: message });
  }
}
