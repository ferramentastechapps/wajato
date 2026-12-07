import { NextResponse } from 'next/server';
import { setSessionCookie, signToken } from '@/lib/auth';
import { logger } from '@/lib/logger';
import { findOrLinkGoogleUser } from '@/lib/repositories/auth-repository';

interface GoogleTokenResponse {
  access_token?: string;
}

interface GoogleProfileResponse {
  sub?: string;
  email?: string;
  name?: string;
  picture?: string;
}

function resolveGoogleRedirectUri(request: Request, appUrl?: string): string {
  if (appUrl) {
    return `${appUrl.replace(/\/$/, '')}/api/auth/google/callback`;
  }
  const host = request.headers.get('host') || '';
  const protocol =
    request.headers.get('x-forwarded-proto') ||
    (host.includes('localhost') ? 'http' : 'https');
  return `${protocol}://${host}/api/auth/google/callback`;
}

async function fetchGoogleProfileFromCode(params: {
  code: string;
  googleClientId: string;
  googleClientSecret: string;
  redirectUri: string;
}): Promise<{ profile?: GoogleProfileResponse; errorRedirect?: string }> {
  const { code, googleClientId, googleClientSecret, redirectUri } = params;

  const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      code,
      client_id: googleClientId,
      client_secret: googleClientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
  });

  const tokenData = (await tokenResponse.json()) as GoogleTokenResponse;
  if (!tokenResponse.ok) {
    logger.error('[Google OAuth] Erro ao trocar código pelo token:', {
      tokenData,
    });
    return { errorRedirect: '/login?error=google_token_exchange_failed' };
  }

  const profileResponse = await fetch(
    'https://www.googleapis.com/oauth2/v3/userinfo',
    {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    }
  );

  const profileData = (await profileResponse.json()) as GoogleProfileResponse;
  if (!profileResponse.ok) {
    logger.error('[Google OAuth] Erro ao carregar perfil do Google:', {
      profileData,
    });
    return { errorRedirect: '/login?error=google_profile_fetch_failed' };
  }

  return { profile: profileData };
}

interface VerifiedGoogleProfile {
  sub: string;
  email: string;
  name?: string;
  picture?: string;
}

async function resolveProfileOrRedirect(
  request: Request,
  appUrl: string | undefined,
  baseUrl: string
): Promise<VerifiedGoogleProfile | NextResponse> {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const errorParam = searchParams.get('error');

  if (errorParam || !code) {
    logger.error('[Google OAuth] Erro retornado ou código ausente:', {
      errorParam,
    });
    return NextResponse.redirect(
      new URL('/login?error=google_failed', baseUrl)
    );
  }

  const googleClientId = process.env.GOOGLE_CLIENT_ID;
  const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!googleClientId || !googleClientSecret) {
    logger.error(
      '[Google OAuth] Credenciais do Google não configuradas nas variáveis de ambiente.'
    );
    return NextResponse.redirect(
      new URL('/login?error=google_not_configured', baseUrl)
    );
  }

  const { profile, errorRedirect } = await fetchGoogleProfileFromCode({
    code,
    googleClientId,
    googleClientSecret,
    redirectUri: resolveGoogleRedirectUri(request, appUrl),
  });
  if (errorRedirect || !profile) {
    return NextResponse.redirect(
      new URL(errorRedirect || '/login?error=google_failed', baseUrl)
    );
  }

  if (!profile.email || !profile.sub) {
    logger.error('[Google OAuth] Perfil do Google sem endereço de e-mail.');
    return NextResponse.redirect(
      new URL('/login?error=google_email_missing', baseUrl)
    );
  }

  return {
    sub: profile.sub,
    email: profile.email,
    name: profile.name,
    picture: profile.picture,
  };
}

export async function GET(request: Request) {
  const appUrl = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL;
  const baseUrl = appUrl || request.url;

  try {
    const profileOrRedirect = await resolveProfileOrRedirect(
      request,
      appUrl,
      baseUrl
    );
    if (profileOrRedirect instanceof NextResponse) return profileOrRedirect;

    const {
      sub: googleId,
      email,
      name,
      picture: avatarUrl,
    } = profileOrRedirect;
    const user = await findOrLinkGoogleUser({
      googleId,
      email,
      name,
      avatarUrl,
    });
    if (!user) {
      logger.warn(
        `[Google OAuth] Tentativa de login não autorizada do e-mail: ${email}`
      );
      const errUrl = new URL('/login', baseUrl);
      errUrl.searchParams.set('error', 'google_unauthorized');
      errUrl.searchParams.set('email', email);
      return NextResponse.redirect(errUrl);
    }

    const token = signToken({
      userId: user.id,
      username: user.username,
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl,
    });
    await setSessionCookie(token);

    return NextResponse.redirect(new URL('/', baseUrl));
  } catch (error: unknown) {
    logger.error(
      '[Google OAuth] Erro geral no callback:',
      error instanceof Error ? error : { error: String(error) }
    );
    return NextResponse.redirect(new URL('/login?error=server_error', baseUrl));
  }
}
