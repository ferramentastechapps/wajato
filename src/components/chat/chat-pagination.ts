export const CHAT_LIST_PAGE_SIZE = 50;

export function paginateChats<T>(list: T[], visibleCount: number) {
  const safeCount = Math.max(CHAT_LIST_PAGE_SIZE, visibleCount || 0);
  const visible = list.slice(0, safeCount);
  return {
    visible,
    remaining: Math.max(0, list.length - visible.length),
    hasMore: visible.length < list.length,
    nextCount: safeCount + CHAT_LIST_PAGE_SIZE,
  };
}
