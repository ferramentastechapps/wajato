import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { cookies } from 'next/headers';
import { prisma } from './prisma';
import { logger } from './logger';

const JWT_SECRET = process.env.JWT_SECRET as string;
if (!JWT_SECRET) throw new Error('JWT_SECRET não configurado no .env');
const COOKIE_NAME = 'wajato_token';

export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

export async function comparePassword(
  password: string,
  hashed: string
): Promise<boolean> {
  return bcrypt.compare(password, hashed);
}

export function signToken(payload: {
  userId: string;
  username: string;
  role?: string;
  companyId?: string | null;
  email?: string | null;
  name?: string | null;
  avatarUrl?: string | null;
}): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}

export function verifyToken(token: string): {
  userId: string;
  username: string;
  role?: string;
  companyId?: string | null;
  email?: string | null;
  name?: string | null;
  avatarUrl?: string | null;
} | null {
  try {
    return jwt.verify(token, JWT_SECRET) as {
      userId: string;
      username: string;
      role?: string;
      companyId?: string | null;
      email?: string | null;
      name?: string | null;
      avatarUrl?: string | null;
    };
  } catch {
    return null;
  }
}

/**
 * Obtém o usuário logado atualmente com base nos cookies da requisição.
 * Apropriado para Server Components e Server Actions.
 */
export async function getSessionUser() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;

    if (!token) return null;

    const decoded = verifyToken(token);
    if (!decoded) return null;

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        username: true,
        email: true,
        name: true,
        avatarUrl: true,
        role: true,
        companyId: true,
        company: { select: { id: true, name: true } },
      },
    });

    return user;
  } catch (error: unknown) {
    logger.error(
      'Erro ao obter sessão de usuário:',
      error instanceof Error ? error : { error: String(error) }
    );
    return null;
  }
}

/**
 * Define o cookie de autenticação na resposta.
 * Apropriado para Server Actions ou API Routes.
 */
export async function setSessionCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set({
    name: COOKIE_NAME,
    value: token,
    httpOnly: true,
    secure:
      process.env.NODE_ENV === 'production' &&
      process.env.NEXT_PUBLIC_APP_URL?.startsWith('https'),
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 7, // 7 dias
    path: '/',
  });
}

/**
 * Remove o cookie de autenticação.
 */
export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}
