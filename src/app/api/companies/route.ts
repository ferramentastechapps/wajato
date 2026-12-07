import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { logger } from '@/lib/logger';
import {
  createCompanyRecord,
  listCompaniesEnsureDefault,
} from '@/lib/repositories/company-repository';
import { companySchema } from '@/lib/validation';

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const companies = await listCompaniesEnsureDefault();
    return NextResponse.json({ success: true, companies });
  } catch (error: unknown) {
    logger.error(
      'Erro ao listar empresas:',
      error instanceof Error ? error : { error: String(error) }
    );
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

    const body = (await request.json()) as unknown;
    const result = companySchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { message: result.error.issues[0].message },
        { status: 400 }
      );
    }

    const company = await createCompanyRecord(result.data);
    return NextResponse.json({ success: true, company });
  } catch (error: unknown) {
    logger.error(
      'Erro ao criar empresa:',
      error instanceof Error ? error : { error: String(error) }
    );
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}
