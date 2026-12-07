import { NextResponse } from 'next/server';
import { getSessionUser, hashPassword } from '@/lib/auth';
import { logger } from '@/lib/logger';
import {
  createUserRecord,
  findUserConflict,
  listUsers,
} from '@/lib/repositories/user-repository';
import { z } from 'zod';

const createUserSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'O usuário deve ter no mínimo 3 caracteres'),
  email: z.string().trim().email('E-mail inválido').optional().nullable(),
  name: z.string().trim().min(1, 'Nome é obrigatório').optional().nullable(),
  password: z.string().min(6, 'A senha deve ter no mínimo 6 caracteres'),
  role: z.enum(['ADMIN', 'OPERATOR', 'VIEWER']).default('OPERATOR'),
  companyId: z.string().uuid('ID da empresa inválido').optional().nullable(),
});

export async function GET(request: Request) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }
    if (session.role !== 'ADMIN') {
      return NextResponse.json(
        { message: 'Acesso restrito ao administrador' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const users = await listUsers(searchParams.get('companyId'));
    return NextResponse.json({ success: true, users });
  } catch (error: unknown) {
    logger.error(
      'Erro ao listar usuários:',
      error instanceof Error ? error : { error: String(error) }
    );
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}

async function requireAdminSession() {
  const session = await getSessionUser();
  if (!session) {
    return {
      error: NextResponse.json({ message: 'Não autorizado' }, { status: 401 }),
    };
  }
  if (session.role !== 'ADMIN') {
    return {
      error: NextResponse.json(
        { message: 'Acesso restrito ao administrador' },
        { status: 403 }
      ),
    };
  }
  return { session };
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdminSession();
    if ('error' in auth) return auth.error;

    const body = (await request.json()) as unknown;
    const result = createUserSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { message: result.error.issues[0].message },
        { status: 400 }
      );
    }

    const { username, email, name, password, role, companyId } = result.data;
    const conflict = await findUserConflict(username, email);
    if (conflict) {
      const message =
        conflict === 'username'
          ? 'Este nome de usuário já está em uso.'
          : 'Este e-mail já está em uso.';
      return NextResponse.json({ message }, { status: 409 });
    }

    const hashedPassword = await hashPassword(password);
    const newUser = await createUserRecord({
      username,
      email: email || null,
      name: name || username,
      password: hashedPassword,
      role,
      companyId: companyId || null,
    });

    return NextResponse.json({ success: true, user: newUser });
  } catch (error: unknown) {
    logger.error(
      'Erro ao criar usuário:',
      error instanceof Error ? error : { error: String(error) }
    );
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}
