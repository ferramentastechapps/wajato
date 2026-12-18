import { describe, it, expect, vi, beforeEach, type Mock } from 'vitest';
import {
  normalizeChatRemoteJid,
  recordChatMessage,
  getLocalMessages,
  getLocalChatSummaries,
} from '../chat-store';
import { prisma } from '../prisma';

// Mock do prisma
vi.mock('../prisma', () => {
  return {
    prisma: {
      chatMessage: {
        findFirst: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
      },
    },
  };
});

// Mock do logger
vi.mock('../logger', () => {
  return {
    logger: {
      error: vi.fn(),
      info: vi.fn(),
      warn: vi.fn(),
    },
  };
});

interface ChatMessageDelegateMock {
  findFirst: Mock<() => Promise<{ id: string } | null>>;
  create: Mock<
    (args: {
      data: Record<string, unknown>;
    }) => Promise<Record<string, unknown>>
  >;
  findMany: Mock<
    (args: {
      where: Record<string, unknown>;
    }) => Promise<Array<Record<string, unknown>>>
  >;
}

const chatMessage = prisma.chatMessage as unknown as ChatMessageDelegateMock;

beforeEach(() => {
  vi.clearAllMocks();
  chatMessage.findFirst.mockResolvedValue(null);
  chatMessage.create.mockResolvedValue({});
  chatMessage.findMany.mockResolvedValue([]);
});

describe('normalizeChatRemoteJid', () => {
  it('remove o sufixo duplicado de um JID de telefone', () => {
    expect(
      normalizeChatRemoteJid('554196723153@s.whatsapp.net@s.whatsapp.net')
    ).toBe('554196723153@s.whatsapp.net');
  });

  it('remove o sufixo duplicado de um JID de LID', () => {
    expect(normalizeChatRemoteJid('123456789@lid@s.whatsapp.net')).toBe(
      '123456789@lid'
    );
  });

  it('mantém JIDs legítimos intactos', () => {
    expect(normalizeChatRemoteJid('554196723153@s.whatsapp.net')).toBe(
      '554196723153@s.whatsapp.net'
    );
    expect(normalizeChatRemoteJid('123456789@lid')).toBe('123456789@lid');
    expect(normalizeChatRemoteJid('120363012345@g.us')).toBe(
      '120363012345@g.us'
    );
    expect(normalizeChatRemoteJid('554196723153')).toBe('554196723153');
  });
});

describe('recordChatMessage', () => {
  it('grava o envio feito a partir da thread do número na MESMA conversa (sem criar a gêmea)', async () => {
    // Formato que o caminho antigo produzia ao enviar pelo painel: a chave
    // com o sufixo duplicado e o telefone contendo o JID inteiro.
    await recordChatMessage({
      instanceName: 'diogo',
      remoteJid: '554196723153@s.whatsapp.net@s.whatsapp.net',
      phone: '554196723153@s.whatsapp.net',
      fromMe: true,
      body: 'Perfeito, Philco! Vamos instalar o Zuxo.',
      messageId: 'wamid.123',
    });

    expect(chatMessage.create).toHaveBeenCalledTimes(1);
    const data = chatMessage.create.mock.calls[0][0].data;
    expect(data.remoteJid).toBe('554196723153@s.whatsapp.net');
    expect(data.phone).toBe('554196723153');
  });

  it('grava o envio a partir de uma thread @lid na mesma conversa', async () => {
    await recordChatMessage({
      instanceName: 'diogo',
      remoteJid: '123456789@lid@s.whatsapp.net',
      phone: '123456789@lid',
      fromMe: true,
      body: 'Olá!',
      messageId: 'wamid.124',
    });

    const data = chatMessage.create.mock.calls[0][0].data;
    expect(data.remoteJid).toBe('123456789@lid');
    expect(data.phone).toBeNull();
  });

  it('mantém intacto o registro de uma mensagem recebida legítima', async () => {
    await recordChatMessage({
      instanceName: 'diogo',
      remoteJid: '554196723153@s.whatsapp.net',
      phone: '554196723153',
      pushName: 'ZEC Danilo',
      fromMe: false,
      body: 'Philco',
      messageId: 'wamid.125',
    });

    const data = chatMessage.create.mock.calls[0][0].data;
    expect(data.remoteJid).toBe('554196723153@s.whatsapp.net');
    expect(data.phone).toBe('554196723153');
    expect(data.pushName).toBe('ZEC Danilo');
  });

  it('não grava de novo quando o messageId já existe (eco do webhook)', async () => {
    chatMessage.findFirst.mockResolvedValueOnce({ id: 'já-existe' });

    await recordChatMessage({
      instanceName: 'diogo',
      remoteJid: '554196723153@s.whatsapp.net',
      phone: '554196723153',
      fromMe: true,
      body: 'Perfeito, Philco!',
      messageId: 'wamid.123',
    });

    expect(chatMessage.create).not.toHaveBeenCalled();
  });
});

describe('getLocalMessages', () => {
  it('busca também a variante gêmea (sufixo duplicado) e mescla sem duplicar', async () => {
    chatMessage.findMany.mockResolvedValue([
      {
        id: 'local-2',
        remoteJid: '554196723153@s.whatsapp.net@s.whatsapp.net',
        fromMe: true,
        body: 'Perfeito, Philco!',
        messageId: 'wamid.123',
        timestamp: 200,
        pushName: null,
      },
      {
        id: 'local-1',
        remoteJid: '554196723153@s.whatsapp.net',
        fromMe: false,
        body: 'Philco',
        messageId: 'wamid.122',
        timestamp: 100,
        pushName: 'ZEC Danilo',
      },
    ]);

    const out = await getLocalMessages(
      'diogo',
      '554196723153@s.whatsapp.net',
      100
    );

    const where = chatMessage.findMany.mock.calls[0][0].where;
    expect(where.remoteJid).toEqual({
      in: [
        '554196723153@s.whatsapp.net',
        '554196723153@s.whatsapp.net@s.whatsapp.net',
      ],
    });
    expect(out).toHaveLength(2);
    // A mensagem da gêmea sai sob o JID da conversa certa
    const sent = out.find((m) => m.key.fromMe);
    expect(sent?.key.remoteJid).toBe('554196723153@s.whatsapp.net');
  });

  it('reconstrói imageMessage, audioMessage e mediaUrl para mídias salvas localmente', async () => {
    chatMessage.findMany.mockResolvedValue([
      {
        id: 'local-img',
        remoteJid: '554196723153@s.whatsapp.net',
        fromMe: false,
        body: '[Imagem]',
        mediaUrl: '/api/uploads/chat_img1.jpg',
        mediaType: 'image',
        mimeType: 'image/jpeg',
        fileName: null,
        messageId: 'wamid.img1',
        timestamp: 300,
        pushName: 'Cliente',
      },
      {
        id: 'local-aud',
        remoteJid: '554196723153@s.whatsapp.net',
        fromMe: false,
        body: '[Áudio]',
        mediaUrl: '/api/uploads/chat_aud1.ogg',
        mediaType: 'audio',
        mimeType: 'audio/ogg',
        fileName: null,
        messageId: 'wamid.aud1',
        timestamp: 250,
        pushName: 'Cliente',
      },
    ]);

    const out = (await getLocalMessages(
      'diogo',
      '554196723153@s.whatsapp.net',
      100
    )) as Array<{
      mediaUrl?: string;
      message?: {
        imageMessage?: { caption?: string; mimetype?: string };
        audioMessage?: { mimetype?: string };
      };
    }>;

    expect(out).toHaveLength(2);
    expect(out[0].mediaUrl).toBe('/api/uploads/chat_img1.jpg');
    expect(out[0].message?.imageMessage).toEqual({
      caption: undefined,
      mimetype: 'image/jpeg',
    });
    expect(out[1].mediaUrl).toBe('/api/uploads/chat_aud1.ogg');
    expect(out[1].message?.audioMessage).toEqual({ mimetype: 'audio/ogg' });
  });
});

describe('getLocalChatSummaries', () => {
  it('apresenta o resumo da gêmea sob o JID e o telefone certos (a lista mescla)', async () => {
    chatMessage.findMany.mockResolvedValue([
      {
        instanceName: 'diogo',
        remoteJid: '554196723153@s.whatsapp.net@s.whatsapp.net',
        phone: '554196723153@s.whatsapp.net',
        pushName: null,
        body: 'Perfeito, Philco!',
        timestamp: 200,
        fromMe: true,
      },
      {
        instanceName: 'diogo',
        remoteJid: '554196723153@s.whatsapp.net',
        phone: '554196723153',
        pushName: 'ZEC Danilo',
        body: 'Philco',
        timestamp: 100,
        fromMe: false,
      },
    ]);

    const out = await getLocalChatSummaries(['diogo']);

    expect(out).toHaveLength(1);
    expect(out[0].remoteJid).toBe('554196723153@s.whatsapp.net');
    expect(out[0].phone).toBe('554196723153');
    expect(out[0].lastBody).toBe('Perfeito, Philco!');
    expect(out[0].pushName).toBe('ZEC Danilo');
  });
});
