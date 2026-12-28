import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/repositories/chat-repository', () => ({
  findChatReplySignals: vi.fn(),
  findContactsByPhonesForChat: vi.fn(),
  upsertMissingContactNamesForChat: vi.fn(),
  findConnectedInstanceNames: vi.fn(),
}));
vi.mock('@/lib/chat-store', () => ({ getLocalChatSummaries: vi.fn() }));
vi.mock('@/lib/evolution', () => ({ evolutionApi: {} }));

import { deduplicateNormalizedChats } from '../chat-chats-enrich';
import { normalizeChatTimestamp } from '../chat-chats-helper';
import type { NormalizedChatItem } from '../chat-chats-helper';

const chat = (p: Partial<NormalizedChatItem>): NormalizedChatItem => ({
  id: '5511999999999@s.whatsapp.net',
  name: 'Cliente',
  unreadCount: 0,
  conversationTimestamp: 100,
  lastMessage: 'oi',
  phoneNumber: '5511999999999',
  pushName: null,
  profilePicUrl: null,
  remoteJid: '5511999999999@s.whatsapp.net',
  instanceName: 'lorena',
  ...p,
});

describe('Responderam: lista completa e ordenada', () => {
  it('timestamp Baileys {low,high} e ms viram segundos', () => {
    expect(normalizeChatTimestamp({ low: 1000, high: 0 })).toBe(1000);
    expect(normalizeChatTimestamp(1735000000000)).toBe(1735000000);
    expect(normalizeChatTimestamp('1735000000')).toBe(1735000000);
    expect(normalizeChatTimestamp(NaN)).toBeUndefined();
  });

  it('mesmo cliente em chips diferentes não some na dedup', () => {
    const out = deduplicateNormalizedChats([
      chat({ instanceName: 'lorena' }),
      chat({ instanceName: 'anaisa' }),
    ]);
    expect(out).toHaveLength(2);
  });

  it('local mais novo vence Evolution velho/NaN no mesmo chip', () => {
    const out = deduplicateNormalizedChats([
      chat({ conversationTimestamp: NaN, lastMessage: 'template' }),
      chat({
        conversationTimestamp: 200,
        lastMessage: 'Não',
        hasInboundMessage: true,
      }),
    ]);
    expect(out).toHaveLength(1);
    expect(out[0].conversationTimestamp).toBe(200);
    expect(out[0].lastMessage).toBe('Não');
    expect(out[0].hasInboundMessage).toBe(true);
  });
});
