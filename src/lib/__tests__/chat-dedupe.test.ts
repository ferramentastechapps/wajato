import { describe, it, expect } from 'vitest';
import { dedupeChatMessages } from '../chat-dedupe';

function msg(id: string | null, fromMe: boolean, text: string, ts: number) {
  return {
    key: { id, fromMe, remoteJid: '5516999990014@s.whatsapp.net' },
    message: { conversation: text },
    messageTimestamp: ts,
  };
}

describe('dedupeChatMessages', () => {
  it('remove cópia exata com o mesmo id (mensagem recebida duplicada)', () => {
    const list = [
      msg('3EB0ABC', false, 'Olá! Como vai?', 1796234442),
      msg('3EB0ABC', false, 'Olá! Como vai?', 1796234442),
      msg('3EB0DEF', true, 'Tô bem!', 1796234450),
    ];
    const out = dedupeChatMessages(list);
    expect(out).toHaveLength(2);
    expect(out[0].key.id).toBe('3EB0ABC');
  });

  it('remove cópia sem o mesmo id quando autor+texto+timestamp são iguais', () => {
    const list = [
      msg('id-da-evolution', false, 'Bom dia, amor', 1796388690),
      msg('uuid-local', false, 'Bom dia, amor', 1796388690),
    ];
    expect(dedupeChatMessages(list)).toHaveLength(1);
  });

  it('mantém mensagens legítimas repetidas em horários diferentes (roteiro de aquecimento)', () => {
    const list = [
      msg('a1', true, 'Olá! Como vai?', 1796230528),
      msg('a2', true, 'Olá! Como vai?', 1796231632),
      msg('a3', false, 'Olá! Como vai?', 1796234442),
    ];
    expect(dedupeChatMessages(list)).toHaveLength(3);
  });

  it('não mistura lados: mesmo texto e hora, autores diferentes, ficam os dois', () => {
    const list = [msg('x1', true, 'Oi', 1000), msg('x2', false, 'Oi', 1000)];
    expect(dedupeChatMessages(list)).toHaveLength(2);
  });

  it('mantém duas imagens distintas enviadas no mesmo segundo', () => {
    const list = [
      {
        key: {
          id: 'm1',
          fromMe: false,
          remoteJid: '5516999990014@s.whatsapp.net',
        },
        message: { imageMessage: { caption: '' } },
        mediaUrl: '/api/uploads/chat_m1.jpg',
        messageTimestamp: 2000,
      },
      {
        key: {
          id: 'm2',
          fromMe: false,
          remoteJid: '5516999990014@s.whatsapp.net',
        },
        message: { imageMessage: { caption: '' } },
        mediaUrl: '/api/uploads/chat_m2.jpg',
        messageTimestamp: 2000,
      },
    ];
    expect(dedupeChatMessages(list)).toHaveLength(2);
  });
});
