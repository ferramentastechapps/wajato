import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  expandBrazilianPhoneVariants,
  matchBrazilianPhoneLoose,
} from '../chat-phone';
import {
  deduplicateNormalizedChats,
  enrichAndSortChats,
} from '../chat-chats-enrich';
import {
  findChatReplySignals,
  findPhonesWithReplies,
} from '../repositories/chat-repository';
import { prisma } from '../prisma';
import { lidResolver } from '../lid-resolver';

vi.mock('../prisma', () => ({
  prisma: {
    contact: {
      findMany: vi.fn(),
      upsert: vi.fn(),
    },
    chatMessage: {
      findMany: vi.fn(),
    },
    whatsAppInstance: {
      findMany: vi.fn(),
    },
  },
}));

vi.mock('../lid-resolver', () => ({
  lidResolver: {
    getLid: vi.fn(() => null),
    getPhone: vi.fn(() => null),
    addMapping: vi.fn(),
  },
}));

vi.mock('../logger', () => ({
  logger: {
    error: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
  },
}));

const contactMock = prisma.contact as unknown as {
  findMany: ReturnType<typeof vi.fn>;
  upsert: ReturnType<typeof vi.fn>;
};
const chatMessageMock = prisma.chatMessage as unknown as {
  findMany: ReturnType<typeof vi.fn>;
};
const instanceMock = prisma.whatsAppInstance as unknown as {
  findMany: ReturnType<typeof vi.fn>;
};
const lidResolverMock = lidResolver as unknown as {
  getLid: ReturnType<typeof vi.fn>;
};

beforeEach(() => {
  vi.clearAllMocks();
  contactMock.findMany.mockResolvedValue([]);
  contactMock.upsert.mockResolvedValue({});
  chatMessageMock.findMany.mockResolvedValue([]);
  instanceMock.findMany.mockResolvedValue([]);
  lidResolverMock.getLid.mockReturnValue(null);
});

describe('expandBrazilianPhoneVariants & matchBrazilianPhoneLoose', () => {
  it('expande variantes com/sem 55 e com/sem nono dígito', () => {
    const variants = expandBrazilianPhoneVariants('5514997862172');
    expect(variants).toEqual(
      expect.arrayContaining([
        '5514997862172',
        '14997862172',
        '1497862172',
        '551497862172',
      ])
    );

    const from10 = expandBrazilianPhoneVariants('1497862172');
    expect(from10).toEqual(
      expect.arrayContaining([
        '1497862172',
        '551497862172',
        '14997862172',
        '5514997862172',
      ])
    );
  });

  it('compara telefones brasileiros com tolerância a DDI e nono dígito', () => {
    expect(matchBrazilianPhoneLoose('5514997862172', '1497862172')).toBe(true);
    expect(matchBrazilianPhoneLoose('5514997862172', '5514999999999')).toBe(
      false
    );
  });
});

describe('findPhonesWithReplies & findChatReplySignals', () => {
  it('consulta MessageLog considerando repliedAt OU hookRepliedAt', async () => {
    contactMock.findMany.mockResolvedValue([{ phone: '5514997862172' }]);

    const phones = await findPhonesWithReplies(['5514997862172']);
    expect(phones).toEqual(['5514997862172']);
    expect(contactMock.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          phone: { in: ['5514997862172'] },
          logs: {
            some: {
              OR: [
                { repliedAt: { not: null } },
                { hookRepliedAt: { not: null } },
              ],
            },
          },
        },
      })
    );
  });

  it('inclui respostas vindas de ChatMessage (fromMe=false) e exclui chips próprios', async () => {
    contactMock.findMany.mockResolvedValue([]);
    instanceMock.findMany.mockResolvedValue([{ phone: '5511988887777' }]);
    chatMessageMock.findMany.mockResolvedValue([
      {
        remoteJid: '5514997862172@s.whatsapp.net',
        phone: '5514997862172',
      },
      {
        remoteJid: '5511988887777@s.whatsapp.net',
        phone: '5511988887777',
      },
      {
        remoteJid: '9988776655@lid',
        phone: null,
      },
    ]);

    const signals = await findChatReplySignals(
      ['5514997862172', '5511988887777'],
      [
        '5514997862172@s.whatsapp.net',
        '5511988887777@s.whatsapp.net',
        '9988776655@lid',
      ]
    );

    expect(signals.repliedPhones).toEqual(['5514997862172']);
    expect(signals.repliedRemoteJids).toContain('9988776655@lid');
    expect(signals.repliedRemoteJids).not.toContain(
      '5511988887777@s.whatsapp.net'
    );
  });
});

describe('enrichAndSortChats', () => {
  it('marca hasReplied=true para contato com resposta em formato diferente (sem 55 / sem 9º dígito)', async () => {
    contactMock.findMany
      .mockResolvedValueOnce([]) // findContactsByPhonesForChat
      .mockResolvedValueOnce([{ phone: '1497862172' }]); // findPhonesWithReplies

    const result = await enrichAndSortChats(
      [
        {
          id: '5514997862172@s.whatsapp.net',
          name: 'Daniel Correia',
          unreadCount: 0,
          conversationTimestamp: 1700000000,
          lastMessage: 'Você já conhece o Zuxo Player?',
          phoneNumber: '5514997862172',
          pushName: 'Daniel Correia',
          profilePicUrl: null,
          remoteJid: '5514997862172@s.whatsapp.net',
          instanceName: 'marcelo',
          hasInboundMessage: false,
        },
      ],
      'all'
    );

    expect(result).toHaveLength(1);
    expect(result[0].hasReplied).toBe(true);
  });

  it('marca hasReplied=true via hasInboundMessage ou LID no ChatMessage, ignorando grupos e chips próprios', async () => {
    instanceMock.findMany.mockResolvedValue([{ phone: '5511911112222' }]);
    lidResolverMock.getLid.mockImplementation((phone: string) =>
      phone === '5516999990000' ? '777888999@lid' : null
    );
    chatMessageMock.findMany.mockResolvedValue([
      { remoteJid: '777888999@lid', phone: null },
    ]);

    const deduped = deduplicateNormalizedChats([
      {
        id: '5521988881111@s.whatsapp.net',
        name: 'Lead Evolution',
        unreadCount: 1,
        conversationTimestamp: 100,
        lastMessage: 'Oi, quero testar',
        phoneNumber: '5521988881111',
        pushName: 'Lead Evolution',
        profilePicUrl: null,
        remoteJid: '5521988881111@s.whatsapp.net',
        instanceName: 'alanjota',
        hasInboundMessage: true,
      },
      {
        id: '5521988881111@s.whatsapp.net',
        name: 'Lead Evolution',
        unreadCount: 0,
        conversationTimestamp: 200,
        lastMessage: 'Te mandei o teste!',
        phoneNumber: '5521988881111',
        pushName: 'Lead Evolution',
        profilePicUrl: null,
        remoteJid: '5521988881111@s.whatsapp.net',
        instanceName: 'alanjota',
        hasInboundMessage: false,
      },
      {
        id: '5516999990000@s.whatsapp.net',
        name: 'Contato LID',
        unreadCount: 0,
        conversationTimestamp: 150,
        lastMessage: 'Ok',
        phoneNumber: '5516999990000',
        pushName: 'Contato LID',
        profilePicUrl: null,
        remoteJid: '5516999990000@s.whatsapp.net',
        instanceName: 'cineon',
        hasInboundMessage: false,
      },
      {
        id: '120363012345@g.us',
        name: 'Grupo Aquecimento',
        unreadCount: 0,
        conversationTimestamp: 300,
        lastMessage: 'Bom dia',
        phoneNumber: undefined,
        pushName: 'Grupo Aquecimento',
        profilePicUrl: null,
        remoteJid: '120363012345@g.us',
        instanceName: 'caio',
        hasInboundMessage: true,
      },
      {
        id: '5511911112222@s.whatsapp.net',
        name: 'Meu Outro Chip',
        unreadCount: 0,
        conversationTimestamp: 250,
        lastMessage: 'Tudo bem?',
        phoneNumber: '5511911112222',
        pushName: 'Meu Outro Chip',
        profilePicUrl: null,
        remoteJid: '5511911112222@s.whatsapp.net',
        instanceName: 'caio',
        hasInboundMessage: true,
      },
    ]);

    const result = await enrichAndSortChats(deduped, 'all');
    const byId = new Map(result.map((r) => [r.id, r]));

    expect(byId.get('5521988881111@s.whatsapp.net')?.hasReplied).toBe(true);
    expect(byId.get('5516999990000@s.whatsapp.net')?.hasReplied).toBe(true);
    expect(byId.get('120363012345@g.us')?.hasReplied).toBe(false);
    expect(byId.get('5511911112222@s.whatsapp.net')?.hasReplied).toBe(false);
  });
});
