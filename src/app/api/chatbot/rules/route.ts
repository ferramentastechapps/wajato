import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { logger } from '@/lib/logger';
import {
  deleteChatbotRuleRecord,
  findChatbotRuleByTrigger,
  listChatbotRulesAndLogs,
  saveChatbotRule,
  SaveChatbotRuleInput,
} from '@/lib/repositories/chatbot-repository';
import { chatbotRuleSchema } from '@/lib/validation';

function toErrorMeta(err: unknown): Record<string, unknown> {
  return err instanceof Error
    ? { message: err.message }
    : { error: String(err) };
}

function validateRuleBusinessConstraints(
  data: SaveChatbotRuleInput
): string | null {
  if (data.matchType === 'REGEX') {
    try {
      new RegExp(data.trigger);
    } catch {
      return 'Expressão regular inválida';
    }
  }
  if (data.action !== 'TAG_ONLY' && !data.response?.trim()) {
    return 'A mensagem de resposta é obrigatória para esta ação';
  }
  return null;
}

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const { rules, logs } = await listChatbotRulesAndLogs();
    return NextResponse.json({ success: true, rules, logs });
  } catch (error: unknown) {
    logger.error('Erro ao listar regras do chatbot', toErrorMeta(error));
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

    const body = await request.json();
    const result = chatbotRuleSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { message: result.error.issues[0].message },
        { status: 400 }
      );
    }

    const validationError = validateRuleBusinessConstraints(result.data);
    if (validationError) {
      return NextResponse.json({ message: validationError }, { status: 400 });
    }

    if (!result.data.id) {
      const existing = await findChatbotRuleByTrigger(result.data.trigger);
      if (existing) {
        return NextResponse.json(
          { message: 'Já existe uma regra cadastrada com essa palavra-chave' },
          { status: 400 }
        );
      }
    }

    const rule = await saveChatbotRule(result.data);
    return NextResponse.json({ success: true, rule });
  } catch (error: unknown) {
    logger.error('Erro ao salvar regra do chatbot', toErrorMeta(error));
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
    if (!id) {
      return NextResponse.json(
        { message: 'ID da regra não informado' },
        { status: 400 }
      );
    }

    await deleteChatbotRuleRecord(id);
    return NextResponse.json({
      success: true,
      message: 'Regra excluída com sucesso',
    });
  } catch (error: unknown) {
    logger.error('Erro ao excluir regra do chatbot', toErrorMeta(error));
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}
