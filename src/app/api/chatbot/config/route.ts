import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { logger } from '@/lib/logger';
import {
  getOrCreateCompanyChatbotConfig,
  getOrCreateGlobalChatbotConfig,
  maskChatbotConfig,
  SaveChatbotConfigInput,
  upsertCompanyChatbotConfig,
  upsertGlobalChatbotConfig,
} from '@/lib/repositories/chatbot-repository';
import { chatbotConfigSchema } from '@/lib/validation';

function toErrorMeta(err: unknown): Record<string, unknown> {
  return err instanceof Error
    ? { message: err.message }
    : { error: String(err) };
}

function parseOptionalJsonField(
  raw: string | null | undefined,
  errorMessage: string
): { value: string | null } | { error: string } {
  if (!raw?.trim()) return { value: null };
  try {
    JSON.parse(raw);
    return { value: raw.trim() };
  } catch {
    return { error: errorMessage };
  }
}

function buildConfigInputFromParsed(
  data: ReturnType<typeof chatbotConfigSchema.parse>
): { input: SaveChatbotConfigInput } | { error: string } {
  const trialResult = parseOptionalJsonField(
    data.trialPanelConfig,
    'O JSON dos links dos painéis está inválido — confira e salve de novo'
  );
  if ('error' in trialResult) return trialResult;

  const mediaResult = parseOptionalJsonField(
    data.agentMedia,
    'O JSON das mídias do agente está inválido — confira e salve de novo'
  );
  if ('error' in mediaResult) return mediaResult;

  return {
    input: {
      companyId: data.companyId,
      aiEnabled: data.aiEnabled,
      aiContext: data.aiContext,
      flowScript: data.flowScript?.trim() ? data.flowScript : null,
      trialPanelConfig: trialResult.value,
      agentMedia: mediaResult.value,
      ownerAlertPhone: data.ownerAlertPhone?.trim() || null,
      aiModel: data.aiModel?.trim() || null,
      geminiApiKey: data.geminiApiKey,
      businessHoursOnly: data.businessHoursOnly,
      startHour: data.startHour,
      endHour: data.endHour,
    },
  };
}

export async function GET(request: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const companyId = request.nextUrl.searchParams.get('companyId');
    if (companyId) {
      const config = await getOrCreateCompanyChatbotConfig(companyId);
      if (!config) {
        return NextResponse.json(
          { message: 'Empresa não encontrada' },
          { status: 404 }
        );
      }
      return NextResponse.json({
        success: true,
        config: maskChatbotConfig(config),
      });
    }

    const config = await getOrCreateGlobalChatbotConfig();
    return NextResponse.json({
      success: true,
      config: maskChatbotConfig(config),
    });
  } catch (error: unknown) {
    logger.error('Erro ao buscar configuração do chatbot', toErrorMeta(error));
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}

async function saveAndBuildConfigResponse(
  data: ReturnType<typeof chatbotConfigSchema.parse>
) {
  const parsed = buildConfigInputFromParsed(data);
  if ('error' in parsed) {
    return NextResponse.json({ message: parsed.error }, { status: 400 });
  }

  if (data.companyId) {
    const config = await upsertCompanyChatbotConfig(
      data.companyId,
      parsed.input
    );
    if (!config) {
      return NextResponse.json(
        { message: 'Empresa não encontrada' },
        { status: 404 }
      );
    }
    return NextResponse.json({
      success: true,
      config: maskChatbotConfig(config),
    });
  }

  const config = await upsertGlobalChatbotConfig(parsed.input);
  return NextResponse.json({
    success: true,
    config: maskChatbotConfig(config),
  });
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const body = await request.json();
    const result = chatbotConfigSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { message: result.error.issues[0].message },
        { status: 400 }
      );
    }

    return await saveAndBuildConfigResponse(result.data);
  } catch (error: unknown) {
    logger.error('Erro ao salvar configuração do chatbot', toErrorMeta(error));
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}
