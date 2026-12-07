import { NextRequest, NextResponse } from 'next/server';
import { logger } from '@/lib/logger';
import {
  createProxiesBatch,
  deleteUnusedProxies,
  listProxies,
} from '@/lib/repositories/proxy-repository';

function extractUrlList(body: unknown): string[] {
  if (Array.isArray(body)) {
    return body.map((u) => String(u ?? ''));
  }
  const obj = body as { urls?: unknown[]; url?: unknown } | null;
  if (Array.isArray(obj?.urls)) {
    return obj.urls.map((u) => String(u ?? ''));
  }
  return [String(obj?.url ?? '')];
}

export async function GET() {
  try {
    const proxies = await listProxies();
    return NextResponse.json(proxies);
  } catch (error: unknown) {
    logger.error(
      'Erro ao listar proxies:',
      error instanceof Error ? error : { error: String(error) }
    );
    return NextResponse.json(
      { error: 'Erro ao listar proxies' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as unknown;
    const urls = extractUrlList(body);

    if (!urls.length || urls.some((u) => !u.trim())) {
      return NextResponse.json(
        { error: 'Forneça pelo menos uma URL de proxy válida' },
        { status: 400 }
      );
    }

    const { created, errors } = await createProxiesBatch(urls);
    return NextResponse.json({
      created: created.length,
      proxies: created,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (error: unknown) {
    logger.error(
      'Erro ao cadastrar proxies:',
      error instanceof Error ? error : { error: String(error) }
    );
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Erro interno' },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  try {
    const result = await deleteUnusedProxies();
    return NextResponse.json({ deleted: result.count });
  } catch (error: unknown) {
    logger.error(
      'Erro ao remover proxies:',
      error instanceof Error ? error : { error: String(error) }
    );
    return NextResponse.json(
      { error: 'Erro ao remover proxies' },
      { status: 500 }
    );
  }
}
