import { describe, it, expect, beforeAll } from 'vitest';
import { NextRequest } from 'next/server';
import jwt from 'jsonwebtoken';
import { proxy } from '../proxy';

const SECRET = 'test_secret';
beforeAll(() => {
  process.env.JWT_SECRET = SECRET;
});

function req(path: string, opts: { token?: string; cf?: boolean } = {}) {
  const headers = new Headers();
  if (opts.token) headers.set('cookie', `wajato_token=${opts.token}`);
  if (opts.cf) headers.set('cf-connecting-ip', '1.2.3.4');
  return new NextRequest(`http://localhost:3000${path}`, { headers });
}

describe('proxy', () => {
  it('bloqueia rota sem login', () => {
    expect(proxy(req('/api/chat/send')).status).toBe(401);
    expect(proxy(req('/api/warmup/pools')).status).toBe(401);
    expect(proxy(req('/api/uploads')).status).toBe(401); // POST de upload exige login
  });

  it('bloqueia token inválido', () => {
    const bad = jwt.sign({ userId: 'x' }, 'outra_chave');
    expect(proxy(req('/api/chat/send', { token: bad })).status).toBe(401);
  });

  it('libera com token válido', () => {
    const ok = jwt.sign({ userId: 'x' }, SECRET);
    expect(proxy(req('/api/chat/send', { token: ok })).status).toBe(200);
  });

  it('libera rotas públicas', () => {
    expect(proxy(req('/api/auth/login')).status).toBe(200);
    expect(proxy(req('/api/auth/google/callback')).status).toBe(200);
    expect(proxy(req('/api/uploads/media_1.png')).status).toBe(200);
    expect(proxy(req('/api/health')).status).toBe(200);
    expect(proxy(req('/api/webhooks/cineon-trial')).status).toBe(200);
  });

  it('não confunde prefixo parecido', () => {
    expect(proxy(req('/api/healthx')).status).toBe(401);
  });

  it('webhook: aceita local, recusa vindo do Cloudflare', () => {
    expect(proxy(req('/api/webhook')).status).toBe(200);
    expect(proxy(req('/api/webhook', { cf: true })).status).toBe(403);
  });
});
