import type { Prisma } from '@prisma/client';
import { NextResponse } from 'next/server';
import { getSessionUser, hashPassword } from '@/lib/auth';
import { logger } from '@/lib/logger';
import {
  deleteUserRecord,
  updateUserRecord,
} from '@/lib/repositories/user-repository';
import { z } from 'zod';

const updateUserSchema = z.object({
  name: z.string().trim().optional(),
  email: z.string().trim().email('E-mail inválido').optional().nullable(),
  password: z
    .string()
    .min(6, 'A senha deve ter no mínimo 6 caracteres')
    .optional(),
  role: z.enum(['ADMIN', 'OPERATOR', 'VIEWER']).optional(),
  companyId: z.string().uuid('ID de empresa inválido').optional().nullable(),
});

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionUser();
    if (!session || session.role !== 'ADMIN') {
      return NextResponse.json(
        { message: 'Acesso restrito ao administrador' },
        { status: 403 }
      );
    }

    const { id } = await params;
    if (id === session.id) {
      return NextResponse.json(
        { message: 'Você não pode excluir seu próprio usuário.' },
        { status: 400 }
      );
    }

    await deleteUserRecord(id);
    return NextResponse.json({
      success: true,
      message: 'Usuário removido com sucesso.',
    });
  } catch (error: unknown) {
    logger.error(
      'Erro ao deletar usuário:',
      error instanceof Error ? error : { error: String(error) }
    );
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}

async function buildUserUpdateInput(
  parsed: z.infer<typeof updateUserSchema>
): Promise<Prisma.UserUpdateInput> {
  const { name, email, password, role, companyId } = parsed;
  const dataToUpdate: Prisma.UserUpdateInput = {};
  if (name !== undefined) dataToUpdate.name = name;
  if (email !== undefined) dataToUpdate.email = email || null;
  if (role !== undefined) dataToUpdate.role = role;
  if (companyId !== undefined) {
    dataToUpdate.company = companyId
      ? { connect: { id: companyId } }
      : { disconnect: true };
  }
  if (password) {
    dataToUpdate.password = await hashPassword(password);
  }
  return dataToUpdate;
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionUser();
    if (!session || session.role !== 'ADMIN') {
      return NextResponse.json(
        { message: 'Acesso restrito ao administrador' },
        { status: 403 }
      );
    }

    const { id } = await params;
    const body = (await request.json()) as unknown;
    const result = updateUserSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { message: result.error.issues[0].message },
        { status: 400 }
      );
    }

    const dataToUpdate = await buildUserUpdateInput(result.data);
    const updated = await updateUserRecord(id, dataToUpdate);
    return NextResponse.json({ success: true, user: updated });
  } catch (error: unknown) {
    logger.error(
      'Erro ao atualizar usuário:',
      error instanceof Error ? error : { error: String(error) }
    );
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}
