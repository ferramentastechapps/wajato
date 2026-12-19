import { describe, it, expect, vi, beforeEach } from 'vitest';
import { POST } from '../route';
import { evolutionApi } from '@/lib/evolution';
import { recordChatMessage } from '@/lib/chat-store';
import { pauseChatbotForPhone } from '@/lib/chatbot-pause';

// Mock da Evolution API (formatPhone fiel ao real: JID com '@' passa intacto)
vi.mock('@/lib/evolution', () => {
  return {
    evolutionApi: {
      formatPhone: (p: string) => (p.includes('@') ? p : p.replace(/\D/g, '')),
      sendTextMessage: vi.fn().mockResolvedValue({ key: { id: 'wamid.999' } }),
      sendMediaMessage: vi.fn().mockResolvedValue({ key: { id: 'wamid.998' } }),
      sendAudioUrl: vi.fn().mockResolvedValue({ key: { id: 'wamid.997' } }),
    },
  };
});

// Mock do prisma (seleção de instância ativa quando instanceName vem 'all')
vi.mock('@/lib/prisma', () => {
  return {
    prisma: {
      whatsAppInstance: {
        findFirst: vi.fn().mockResolvedValue({ name: 'diogo' }),
      },
    },
  };
});

// Mock do histórico local: captura o que a rota manda gravar
vi.mock('@/lib/chat-store', () => {
  return {
    recordChatMessage: vi.fn().mockResolvedValue(undefined),
  };
});

vi.mock('@/lib/chatbot-pause', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/chatbot-pause')>();
  return {
    ...actual,
    pauseChatbotForPhone: vi
      .fn()
      .mockResolvedValue(new Date('2026-12-19T21:30:00.000Z')),
  };
});

function postRequest(body: Record<string, unknown>) {
  return new Request('http://localhost/api/chat/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(evolutionApi.sendTextMessage).mockResolvedValue({
    key: { id: 'wamid.999' },
  });
});

describe('POST /api/chat/send', () => {
  it('envio a partir da thread do número grava na MESMA conversa (não cria a gêmea)', async () => {
    const res = await POST(
      postRequest({
        instanceName: 'diogo',
        remoteJid: '554196723153@s.whatsapp.net',
        message: 'Perfeito, Philco! Vamos instalar o Zuxo.',
      })
    );

    expect(res.status).toBe(200);
    expect(recordChatMessage).toHaveBeenCalledTimes(1);
    const arg = vi.mocked(recordChatMessage).mock.calls[0][0];
    expect(arg.remoteJid).toBe('554196723153@s.whatsapp.net');
    expect(arg.phone).toBe('554196723153');
    expect(arg.fromMe).toBe(true);
    expect(pauseChatbotForPhone).toHaveBeenCalledWith('554196723153');
    const json = await res.json();
    expect(json.chatbotPausedUntil).toBe('2026-12-19T21:30:00.000Z');
  });

  it('envio a partir de uma thread @lid grava na mesma conversa @lid', async () => {
    const res = await POST(
      postRequest({
        instanceName: 'diogo',
        remoteJid: '123456789@lid',
        message: 'Olá!',
      })
    );

    expect(res.status).toBe(200);
    const arg = vi.mocked(recordChatMessage).mock.calls[0][0];
    expect(arg.remoteJid).toBe('123456789@lid');
    expect(arg.phone).toBeNull();
  });

  it('envio para grupo grava na conversa do grupo', async () => {
    const res = await POST(
      postRequest({
        instanceName: 'diogo',
        remoteJid: '120363012345@g.us',
        message: 'Bom dia, grupo!',
      })
    );

    expect(res.status).toBe(200);
    const arg = vi.mocked(recordChatMessage).mock.calls[0][0];
    expect(arg.remoteJid).toBe('120363012345@g.us');
    expect(arg.phone).toBeNull();
    expect(pauseChatbotForPhone).not.toHaveBeenCalled();
  });

  it('envio de áudio grava mídia de áudio e dispara sendAudioUrl', async () => {
    const res = await POST(
      postRequest({
        instanceName: 'diogo',
        remoteJid: '554196723153@s.whatsapp.net',
        mediaUrl: '/api/uploads/media_test.ogg',
        mediaType: 'audio',
      })
    );

    expect(res.status).toBe(200);
    expect(evolutionApi.sendAudioUrl).toHaveBeenCalledWith(
      'diogo',
      '554196723153@s.whatsapp.net',
      '/api/uploads/media_test.ogg'
    );
    const arg = vi.mocked(recordChatMessage).mock.calls[0][0];
    expect(arg.mediaUrl).toBe('/api/uploads/media_test.ogg');
    expect(arg.mediaType).toBe('audio');
    expect(arg.mimeType).toBe('audio/ogg');
  });
});
