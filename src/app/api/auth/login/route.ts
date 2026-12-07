import { NextResponse } from 'next/server';
import { comparePassword, setSessionCookie, signToken } from '@/lib/auth';
import { logger } from '@/lib/logger';
import { redisConnection } from '@/lib/redis';
import { findUserForPasswordLogin } from '@/lib/repositories/auth-repository';
import { loginSchema } from '@/lib/validation';

async function checkLoginRateLimit(ip: string): Promise<boolean> {
  try {
    const key = `rate_limit:login:${ip}`;
    const limit = 5;
    const windowSeconds = 60;

    const redisPromise = (async () => {
      const current = await redisConnection.incr(key);
      if (current === 1) {
        await redisConnection.expire(key, windowSeconds);
      }
      return current > limit;
    })();

    const timeoutPromise = new Promise<boolean>((resolve) => {
      setTimeout(() => resolve(false), 1000);
    });

    return await Promise.race([redisPromise, timeoutPromise]);
  } catch (err: unknown) {
    logger.warn('[Login Rate Limit] Erro no Redis, liberando login:', {
      error: err instanceof Error ? err.message : undefined,
    });
    return false;
  }
}

async function authenticateUserCredentials(username: string, password: string) {
  const user = await findUserForPasswordLogin(username.toLowerCase().trim());
  if (!user) {
    return { error: 'Credenciais inválidas', status: 401 as const };
  }
  if (!user.password) {
    return {
      error:
        'Esta conta usa login com Google. Clique em "Continuar com Google".',
      status: 401 as const,
    };
  }
  if (!(await comparePassword(password, user.password))) {
    return { error: 'Credenciais inválidas', status: 401 as const };
  }
  return { user };
}

export async function POST(request: Request) {
  try {
    const ip =
      request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';

    if (await checkLoginRateLimit(ip)) {
      return NextResponse.json(
        {
          message:
            'Muitas tentativas de login. Por favor, tente novamente mais tarde.',
        },
        { status: 429 }
      );
    }

    const body = (await request.json()) as unknown;
    const result = loginSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { message: result.error.issues[0].message },
        { status: 400 }
      );
    }

    const authResult = await authenticateUserCredentials(
      result.data.username,
      result.data.password
    );
    if ('error' in authResult) {
      return NextResponse.json(
        { message: authResult.error },
        { status: authResult.status }
      );
    }
    const { user } = authResult;

    const token = signToken({
      userId: user.id,
      username: user.username,
      role: user.role,
      companyId: user.companyId,
    });
    await setSessionCookie(token);

    redisConnection.del(`rate_limit:login:${ip}`).catch(() => {});

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        companyId: user.companyId,
      },
    });
  } catch (error: unknown) {
    logger.error(
      'Erro na API de login:',
      error instanceof Error ? error : { error: String(error) }
    );
    return NextResponse.json(
      { message: 'Erro interno no servidor' },
      { status: 500 }
    );
  }
}
