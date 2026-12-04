import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

// Durações vendidas da CineON: meses -> nome do plano que vai na mensagem
const PLAN_BY_MONTHS: Record<number, string> = {
  1: '1 mês',
  3: '3 meses',
  6: '6 meses',
  12: '12 meses',
};

function addMonths(date: Date, months: number): Date {
  const d = new Date(date);
  const day = d.getDate();
  d.setMonth(d.getMonth() + months);
  // Mês alvo sem o dia original (ex.: 31/01 + 1 mês): volta ao último dia do mês alvo
  if (d.getDate() < day) d.setDate(0);
  return d;
}

/**
 * Botão "Confirmar pagamento" da tela de Assinaturas.
 * O admin confirma que o cliente pagou (ex.: cliente do Painel Plus, que
 * não tem webhook sem a API de Revenda) e o recordPaidRenewal faz o resto:
 * renova a assinatura e manda a mensagem de confirmação no WhatsApp.
 * Novo vencimento: a partir de agora ou do vencimento atual, o que for
 * maior, + a duração escolhida — nunca encurta o tempo já pago.
 */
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
    const sub = await prisma.subscription.findUnique({ where: { id } });
    if (!sub) {
      return NextResponse.json(
        { success: false, result: 'not_found', message: 'Assinatura não encontrada' },
        { status: 404 }
      );
    }

    const body = await request.json().catch(() => null);
    const months = Number(body?.months);
    const basePlanName = PLAN_BY_MONTHS[months];
    if (!basePlanName) {
      return NextResponse.json(
        { message: 'Duração inválida (use 1, 3, 6 ou 12 meses)' },
        { status: 400 }
      );
    }

    // Telas (conexões) do plano pago: a CineON vende 1, 2 ou 3. Sem o campo,
    // mantém o que a assinatura já tem.
    const connectionsRaw = body?.connections;
    let connections: number | null = null;
    if (connectionsRaw !== undefined && connectionsRaw !== null) {
      connections = Number(connectionsRaw);
      if (![1, 2, 3].includes(connections)) {
        return NextResponse.json(
          { message: 'Telas inválidas (use 1, 2 ou 3)' },
          { status: 400 }
        );
      }
    }
    const planName =
      connections && connections > 1
        ? `${basePlanName} — ${connections} telas`
        : basePlanName;

    const now = new Date();
    const base = sub.expiresAt.getTime() > now.getTime() ? sub.expiresAt : now;
    const expiresAt = addMonths(base, months);

    // Import dinâmico, igual à rota do webhook do Sigma: o módulo de
    // assinaturas carrega o evolutionApi (exige EVOLUTION_API_KEY).
    const { recordPaidRenewal } = await import('@/lib/subscriptions');
    const result = await recordPaidRenewal({
      username: sub.username,
      expiresAt,
      planName,
      connections,
      source: 'manual',
    });

    return NextResponse.json({ success: true, result, expiresAt: expiresAt.toISOString() });
  } catch (error: any) {
    console.error('Erro ao confirmar pagamento da assinatura:', error);
    return NextResponse.json({ message: 'Erro interno no servidor' }, { status: 500 });
  }
}
