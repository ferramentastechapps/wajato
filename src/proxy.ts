import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import jwt from 'jsonwebtoken';

// Rotas da API que funcionam sem login.
const PUBLIC_PATHS = [
  '/api/auth/login',
  '/api/auth/logout',
  '/api/auth/google',
  '/api/health',
  '/api/webhooks/sigma', // protegido por assinatura HMAC na própria rota
  '/api/webhooks/cineon-trial', // protegido por x-webhook-secret na própria rota
  '/api/uploads/', // mídia precisa ser baixada pela Evolution ao enviar
];

function isPublic(pathname: string): boolean {
  return PUBLIC_PATHS.some(
    (p) => pathname === p || pathname.startsWith(p.endsWith('/') ? p : p + '/')
  );
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isPublic(pathname)) return NextResponse.next();

  // Webhook da Evolution chega direto (host.docker.internal), nunca pelo túnel Cloudflare.
  // Pedido com cf-connecting-ip veio da internet: bloqueia.
  if (pathname === '/api/webhook') {
    if (request.headers.get('cf-connecting-ip')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    return NextResponse.next();
  }

  const token = request.cookies.get('wajato_token')?.value;
  const secret = process.env.JWT_SECRET;
  if (token && secret) {
    try {
      jwt.verify(token, secret);
      return NextResponse.next();
    } catch {
      // token inválido ou expirado
    }
  }
  return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
}

export const config = {
  matcher: '/api/:path*',
};
