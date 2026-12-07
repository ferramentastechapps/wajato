import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';

const PUBLIC_USER_SELECT = {
  id: true,
  username: true,
  name: true,
  email: true,
  role: true,
  companyId: true,
  company: { select: { id: true, name: true } },
  createdAt: true,
} as const;

export async function listUsers(companyId?: string | null) {
  return prisma.user.findMany({
    where: companyId ? { companyId } : {},
    select: PUBLIC_USER_SELECT,
    orderBy: { createdAt: 'desc' },
  });
}

export async function findUserConflict(
  username: string,
  email?: string | null
): Promise<'username' | 'email' | null> {
  const existingUsername = await prisma.user.findUnique({
    where: { username },
  });
  if (existingUsername) return 'username';

  if (email) {
    const existingEmail = await prisma.user.findUnique({ where: { email } });
    if (existingEmail) return 'email';
  }
  return null;
}

export async function createUserRecord(data: {
  username: string;
  email: string | null;
  name: string;
  password: string;
  role: 'ADMIN' | 'OPERATOR' | 'VIEWER';
  companyId: string | null;
}) {
  return prisma.user.create({
    data,
    select: PUBLIC_USER_SELECT,
  });
}

export async function deleteUserRecord(id: string) {
  return prisma.user.delete({ where: { id } });
}

export async function updateUserRecord(
  id: string,
  data: Prisma.UserUpdateInput
) {
  return prisma.user.update({
    where: { id },
    data,
    select: {
      id: true,
      username: true,
      name: true,
      email: true,
      role: true,
      companyId: true,
      company: { select: { id: true, name: true } },
    },
  });
}
