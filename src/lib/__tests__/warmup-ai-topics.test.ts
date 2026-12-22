import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  buildSpintaxWarmupFallback,
  detectPersonaKind,
  selectConversationTopic,
} from '../warmup-ai/warmup-spintax-and-fallback';
import {
  CONVERSATION_TOPICS,
  PERSONA_TOPICS,
} from '../warmup-ai/warmup-media-catalog';
import { CONTEXT_PRESETS } from '../../components/warmup/warmup-presets';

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

  it('detects each built-in context preset and selects matching persona topics', () => {
    const presetExpectations = [
      ['friend', 'friend'],
      ['gossip_girls', 'gossip_girls'],
      ['single_girls', 'single_girls'],
      ['bros', 'bros'],
      ['wealth_hustle', 'wealth_hustle'],
      ['politics', 'politics'],
      ['br_trending', 'br_trending'],
      ['sales', 'sales'],
      ['support', 'support'],
      ['love', 'love'],
    ] as const;

    for (const [presetKey, expectedKind] of presetExpectations) {
      const prompt = CONTEXT_PRESETS[presetKey].prompt;
      expect(detectPersonaKind(prompt)).toBe(expectedKind);

      const topic = selectConversationTopic(
        [],
        `persona-${presetKey}-${Date.now()}`,
        prompt
      );
      if (expectedKind === 'friend') {
        expect(CONVERSATION_TOPICS).toContain(topic);
      } else {
        expect(PERSONA_TOPICS[expectedKind]).toContain(topic);
      }
    }
  });

  it('builds non-empty spintax fallback without unresolved braces across personas', () => {
    const contexts = [
      CONTEXT_PRESETS.friend.prompt,
      CONTEXT_PRESETS.gossip_girls.prompt,
      CONTEXT_PRESETS.single_girls.prompt,
      CONTEXT_PRESETS.bros.prompt,
      CONTEXT_PRESETS.wealth_hustle.prompt,
      CONTEXT_PRESETS.politics.prompt,
      CONTEXT_PRESETS.br_trending.prompt,
      CONTEXT_PRESETS.love.prompt,
    ];

    for (const context of contexts) {
      const initial = buildSpintaxWarmupFallback(context, []);
      expect(initial.trim().length).toBeGreaterThan(0);
      expect(initial).not.toMatch(/\{|\}/);

      const reply = buildSpintaxWarmupFallback(context, [
        { role: 'user', parts: [{ text: 'Oi!' }] },
      ]);
      expect(reply.trim().length).toBeGreaterThan(0);
      expect(reply).not.toMatch(/\{|\}/);
    }
  });
});
