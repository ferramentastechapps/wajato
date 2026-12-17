import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  buildSpintaxWarmupFallback,
  selectConversationTopic,
} from '../warmup-ai/warmup-spintax-and-fallback';
import { CONVERSATION_TOPICS } from '../warmup-ai/warmup-media-catalog';

describe('warmup-ai topics and fallback', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('rotates conversation topics without repeating until exhausted for a conversationKey', () => {
    const key = `test-conv-${Date.now()}`;
    const seen = new Set<string>();
    const sampleSize = Math.min(8, CONVERSATION_TOPICS.length);

    for (let i = 0; i < sampleSize; i++) {
      const topic = selectConversationTopic([], key);
      expect(CONVERSATION_TOPICS).toContain(topic);
      expect(seen.has(topic)).toBe(false);
      seen.add(topic);
    }
  });

  it('builds non-empty spintax fallback without unresolved braces', () => {
    const friendMsg = buildSpintaxWarmupFallback('amigos brasileiros', []);
    expect(friendMsg.trim().length).toBeGreaterThan(0);
    expect(friendMsg).not.toMatch(/\{|\}/);

    const loveMsg = buildSpintaxWarmupFallback('namoro carinhoso', [
      { role: 'user', parts: [{ text: 'Oii amor' }] },
    ]);
    expect(loveMsg.trim().length).toBeGreaterThan(0);
    expect(loveMsg).not.toMatch(/\{|\}/);
  });
});
