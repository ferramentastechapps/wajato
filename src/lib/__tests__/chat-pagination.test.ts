import { describe, expect, it } from 'vitest';
import {
  CHAT_LIST_PAGE_SIZE,
  paginateChats,
} from '../../components/chat/chat-pagination';

describe('Conversas: botão Mostrar mais', () => {
  const list = Array.from({ length: 130 }, (_, i) => i);

  it('mostra a primeira página e conta o restante', () => {
    const page = paginateChats(list, CHAT_LIST_PAGE_SIZE);
    expect(page.visible).toHaveLength(50);
    expect(page.remaining).toBe(80);
    expect(page.hasMore).toBe(true);
  });

  it('cada clique libera mais uma página até acabar', () => {
    let count = CHAT_LIST_PAGE_SIZE;
    count = paginateChats(list, count).nextCount;
    expect(paginateChats(list, count).visible).toHaveLength(100);
    count = paginateChats(list, count).nextCount;
    const last = paginateChats(list, count);
    expect(last.visible).toHaveLength(130);
    expect(last.remaining).toBe(0);
    expect(last.hasMore).toBe(false);
  });

  it('lista curta não mostra botão', () => {
    const page = paginateChats([1, 2, 3], CHAT_LIST_PAGE_SIZE);
    expect(page.visible).toHaveLength(3);
    expect(page.hasMore).toBe(false);
  });
});
