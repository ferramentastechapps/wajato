import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

// GET - Lista todos proxies
export async function GET() {
  try {
    const proxies = await prisma.proxy.findMany({
      orderBy: [
        { isActive: 'desc' },
        { inUse: 'asc' },
        { createdAt: 'asc' },
      ],
    });
    return NextResponse.json(proxies);
  } catch (error) {
    console.error('Erro ao listar proxies:', error);
    return NextResponse.json({ error: 'Erro ao listar proxies' }, { status: 500 });
  }
}

// POST - Cadastra novos proxies (batch ou único)
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    // Aceita array de URLs ou objeto com array
    const urls: string[] = Array.isArray(body)
      ? body
      : body.urls || [body.url];

    if (!urls.length || urls.some(u => !u?.trim())) {
      return NextResponse.json(
        { error: 'Forneça pelo menos uma URL de proxy válida' },
        { status: 400 }
      );
    }

    const created = [];
    const errors = [];

    for (const url of urls) {
      const trimmedUrl = url.trim();

      // Valida formato básico
      if (!trimmedUrl.match(/^(https?|socks5):\/\/.+/i)) {
        errors.push({ url: trimmedUrl, error: 'Formato inválido (use http://, https:// ou socks5://)' });
        continue;
      }

      try {
        // Verifica se já existe
        const existing = await prisma.proxy.findUnique({ where: { url: trimmedUrl } });
        if (existing) {
          errors.push({ url: trimmedUrl, error: 'Proxy já cadastrado' });
          continue;
        }

        const proxy = await prisma.proxy.create({
          data: { url: trimmedUrl },
        });
        created.push(proxy);
      } catch (err: any) {
        errors.push({ url: trimmedUrl, error: err.message });
      }
    }

    return NextResponse.json({
      created: created.length,
      proxies: created,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (error: any) {
    console.error('Erro ao cadastrar proxies:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// DELETE - Remove todos proxies não utilizados
export async function DELETE() {
  try {
    const result = await prisma.proxy.deleteMany({
      where: { inUse: false },
    });
    return NextResponse.json({ deleted: result.count });
  } catch (error) {
    console.error('Erro ao remover proxies:', error);
    return NextResponse.json({ error: 'Erro ao remover proxies' }, { status: 500 });
  }
}
