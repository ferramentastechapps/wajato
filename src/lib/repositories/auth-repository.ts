import { prisma } from '@/lib/prisma';

export async function findOrLinkGoogleUser(params: {
  googleId: string;
  email: string;
  name?: string | null;
  avatarUrl?: string | null;
}) {
  const { googleId, email, name, avatarUrl } = params;

  const byGoogleId = await prisma.user.findFirst({ where: { googleId } });
  if (byGoogleId) return byGoogleId;

  const byEmail = await prisma.user.findFirst({ where: { email } });
  if (!byEmail) return null;

  return prisma.user.update({
    where: { id: byEmail.id },
    data: {
      googleId,
      name: byEmail.name || name || undefined,
      avatarUrl: byEmail.avatarUrl || avatarUrl || undefined,
    },
  });
}

export async function findUserForPasswordLogin(identifier: string) {
  return prisma.user.findFirst({
    where: {
      OR: [
        { username: { equals: identifier, mode: 'insensitive' } },
        { email: { equals: identifier, mode: 'insensitive' } },
      ],
    },
  });
}
