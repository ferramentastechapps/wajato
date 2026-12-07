import { callLunaChatCompletions, isLunaProvider } from '../luna-ai';
import {
  OpenAiCompatPayload,
  buildOpenAiCompatHeaders,
  resolveWarmupApiKey,
} from './warmup-ai-providers';

function isValidSingleEmoji(raw: string): boolean {
  return Boolean(raw && raw.length <= 8 && !/[a-zA-Z0-9]/.test(raw));
}

async function fetchEmojiOpenAiCompat(
  apiKey: string,
  prompt: string,
  isOpenRouter: boolean
): Promise<string | null> {
  const url = isOpenRouter
    ? 'https://openrouter.ai/api/v1/chat/completions'
    : 'https://api.groq.com/openai/v1/chat/completions';
  const model = isOpenRouter
    ? 'nex-agi/nex-n2.5-pro:free'
    : 'llama-3.1-8b-instant';
  const headers = buildOpenAiCompatHeaders(apiKey, isOpenRouter);

  const postEmoji = (selectedModel: string) =>
    fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: selectedModel,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.7,
        max_tokens: 10,
      }),
    });

  let res = await postEmoji(model);
  if (!res.ok && isOpenRouter) {
    res = await postEmoji('google/gemma-4-31b-it:free');
  }
  const data = (await res.json()) as OpenAiCompatPayload;
  const raw = String(data.choices?.[0]?.message?.content || '').trim();
  return isValidSingleEmoji(raw) ? raw : null;
}

async function fetchEmojiGemini(
  apiKey: string,
  prompt: string
): Promise<string | null> {
  const { GoogleGenerativeAI: GenAI } = await import('@google/generative-ai');
  const ai = new GenAI(apiKey);
  const model = ai.getGenerativeModel({ model: 'gemini-2.0-flash' });
  const result = await model.generateContent(prompt);
  const raw = String(result.response.text() || '').trim();
  return isValidSingleEmoji(raw) ? raw : null;
}

/**
 * Gera um emoji contextual baseado na última mensagem recebida.
 */
export async function generateContextualEmoji(
  lastMessage: string,
  isNamoroContext: boolean
): Promise<string> {
  try {
    const apiKey = await resolveWarmupApiKey();
    if (!apiKey) throw new Error('Sem chave de API');

    const prompt = isNamoroContext
      ? `Você recebeu esta mensagem do seu namorado(a) no WhatsApp: "${lastMessage}"\nResponda com APENAS UM EMOJI que faz sentido como reação carinhosa a essa mensagem. Sem texto, sem explicação — apenas o emoji.`
      : `Você recebeu esta mensagem de um amigo no WhatsApp: "${lastMessage}"\nResponda com APENAS UM EMOJI que faz sentido como reação rápida a essa mensagem. Sem texto, sem explicação — apenas o emoji.`;

    let candidate: string | null = null;
    if (isLunaProvider()) {
      const raw = await callLunaChatCompletions(
        apiKey,
        [{ role: 'user', content: prompt }],
        { temperature: 0.7, maxTokens: 10 }
      );
      candidate = isValidSingleEmoji(raw) ? raw : null;
    } else if (apiKey.startsWith('gsk_') || apiKey.startsWith('sk-or-')) {
      candidate = await fetchEmojiOpenAiCompat(
        apiKey,
        prompt,
        apiKey.startsWith('sk-or-')
      );
    } else {
      candidate = await fetchEmojiGemini(apiKey, prompt);
    }
    if (candidate) return candidate;
  } catch {
    // Fallback para pool estático abaixo
  }

  const pool = isNamoroContext
    ? ['❤️', '😍', '🥰', '😘', '😂', '💕', '😊', '🔥']
    : ['😂', '👍', '🔥', '💯', '😮', '🤣', '😅', '👏'];
  return pool[Math.floor(Math.random() * pool.length)];
}
