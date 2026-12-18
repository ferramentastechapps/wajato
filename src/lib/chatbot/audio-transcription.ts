import { GoogleGenerativeAI } from '@google/generative-ai';
import { logger } from '../logger';
import { isLunaProvider } from '../luna-ai';

const AUDIO_EXT_BY_MIME: Record<string, string> = {
  'audio/ogg': 'ogg',
  'audio/opus': 'ogg',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/mp4': 'm4a',
  'audio/aac': 'aac',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/webm': 'webm',
};

const AUDIO_TRANSCRIPTION_PROMPT =
  'Transcreva fielmente em português o que é falado neste áudio do WhatsApp. Retorne apenas a transcrição exata, sem comentários nem prefixos.';

function cleanAudioMime(mimeType: string): { mime: string; ext: string } {
  const mime = mimeType.split(';')[0].trim().toLowerCase() || 'audio/ogg';
  return { mime, ext: AUDIO_EXT_BY_MIME[mime] || 'ogg' };
}

async function transcribeWithWhisperEndpoint(params: {
  url: string;
  apiKey: string;
  model: string;
  base64: string;
  mimeType: string;
}): Promise<string | null> {
  const { mime, ext } = cleanAudioMime(params.mimeType);
  const buffer = Buffer.from(params.base64, 'base64');
  const form = new FormData();
  form.append('file', new Blob([buffer], { type: mime }), `audio.${ext}`);
  form.append('model', params.model);
  form.append('language', 'pt');

  const res = await fetch(params.url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${params.apiKey}` },
    body: form,
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    logger.warn('[ChatbotAudio] Falha na transcrição Whisper', {
      status: res.status,
      detail: errText.slice(0, 200),
    });
    return null;
  }
  const data = (await res.json()) as { text?: string };
  return data.text?.trim() || null;
}

async function transcribeWithGemini(
  apiKey: string,
  base64: string,
  mimeType: string
): Promise<string | null> {
  const { mime } = cleanAudioMime(mimeType);
  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });
  const result = await model.generateContent([
    { text: AUDIO_TRANSCRIPTION_PROMPT },
    { inlineData: { mimeType: mime, data: base64 } },
  ]);
  return result.response.text().trim() || null;
}

async function transcribeWithOpenRouter(
  apiKey: string,
  base64: string,
  mimeType: string
): Promise<string | null> {
  const { ext } = cleanAudioMime(mimeType);
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://wajato.ftech-apps.com.br',
      'X-Title': 'WaJato',
    },
    body: JSON.stringify({
      model: 'google/gemini-2.5-flash',
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: AUDIO_TRANSCRIPTION_PROMPT },
            { type: 'input_audio', input_audio: { data: base64, format: ext } },
          ],
        },
      ],
      max_tokens: 300,
      temperature: 0.1,
    }),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content?.trim() || null;
}

async function tryAudioStrategy(
  label: string,
  fn: () => Promise<string | null>
): Promise<string | null> {
  try {
    return await fn();
  } catch (err: unknown) {
    logger.warn(`[ChatbotAudio] Erro ${label}`, {
      error: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}

function resolveDirectGeminiKey(aiApiKey?: string): string | undefined {
  if (process.env.GOOGLE_AI_API_KEY?.trim()) {
    return process.env.GOOGLE_AI_API_KEY.trim();
  }
  if (
    !isLunaProvider() &&
    aiApiKey &&
    !aiApiKey.startsWith('gsk_') &&
    !aiApiKey.startsWith('sk-or-')
  ) {
    return aiApiKey;
  }
  return undefined;
}

export async function transcribeAudioBase64(params: {
  base64: string;
  mimeType: string;
  aiApiKey?: string;
}): Promise<string | null> {
  const { base64, mimeType, aiApiKey } = params;
  const groqKey =
    process.env.GROQ_API_KEY?.trim() ||
    (aiApiKey?.startsWith('gsk_') ? aiApiKey : undefined);
  if (groqKey) {
    const text = await tryAudioStrategy('Groq Whisper', () =>
      transcribeWithWhisperEndpoint({
        url: 'https://api.groq.com/openai/v1/audio/transcriptions',
        apiKey: groqKey,
        model: 'whisper-large-v3-turbo',
        base64,
        mimeType,
      })
    );
    if (text) return text;
  }

  const customKey =
    process.env.AUDIO_TRANSCRIPTION_API_KEY?.trim() ||
    process.env.OPENAI_API_KEY?.trim();
  if (customKey) {
    const customUrl = process.env.AUDIO_TRANSCRIPTION_URL?.trim();
    const endpoint = customUrl
      ? `${customUrl.replace(/\/+$/, '')}/audio/transcriptions`
      : 'https://api.openai.com/v1/audio/transcriptions';
    const text = await tryAudioStrategy('Whisper custom/OpenAI', () =>
      transcribeWithWhisperEndpoint({
        url: endpoint,
        apiKey: customKey,
        model: process.env.AUDIO_TRANSCRIPTION_MODEL || 'whisper-1',
        base64,
        mimeType,
      })
    );
    if (text) return text;
  }

  const openRouterKey =
    process.env.OPENROUTER_API_KEY?.trim() ||
    (!isLunaProvider() && aiApiKey?.startsWith('sk-or-')
      ? aiApiKey
      : undefined);
  if (openRouterKey) {
    const text = await tryAudioStrategy('OpenRouter audio', () =>
      transcribeWithOpenRouter(openRouterKey, base64, mimeType)
    );
    if (text) return text;
  }

  const geminiKey = resolveDirectGeminiKey(aiApiKey);
  if (geminiKey) {
    return tryAudioStrategy('Gemini audio', () =>
      transcribeWithGemini(geminiKey, base64, mimeType)
    );
  }

  return null;
}
