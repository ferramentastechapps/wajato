import { NextResponse } from 'next/server';
import {
  deduplicateNormalizedChats,
  enrichAndSortChats,
} from '@/lib/chat-chats-enrich';
import {
  fetchScopedChats,
  learnLidMappingsFromChats,
  loadLocalMappedChats,
  normalizeEvolutionChat,
} from '@/lib/chat-chats-helper';
import { logger } from '@/lib/logger';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const instanceName = searchParams.get('instanceName');

    if (!instanceName) {
      return NextResponse.json(
        { error: 'Parâmetro instanceName é obrigatório' },
        { status: 400 }
      );
    }

    const { chats, scopeNames } = await fetchScopedChats(instanceName);
    if (scopeNames.length === 0) {
      return NextResponse.json([]);
    }

    learnLidMappingsFromChats(chats);
    const mappedChats = chats.map(normalizeEvolutionChat);
    const localMapped = await loadLocalMappedChats(scopeNames);
    const uniqueMappedChats = deduplicateNormalizedChats([
      ...mappedChats,
      ...localMapped,
    ]);
    const finalChats = await enrichAndSortChats(
      uniqueMappedChats,
      instanceName
    );

    return NextResponse.json(finalChats);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error('[Chats Route] Erro ao listar chats', { message });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
