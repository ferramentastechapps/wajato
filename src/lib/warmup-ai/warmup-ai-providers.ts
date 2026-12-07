import { GoogleGenerativeAI } from '@google/generative-ai';
import { isLunaProvider, callLunaChatCompletions } from '../luna-ai';
import { prisma } from '../prisma';
import { ChatMessage, sanitizeAIMessage } from './warmup-spintax-and-fallback';

let cachedGenAI: GoogleGenerativeAI | null = null;
let cachedApiKey: string | null = null;

export async function resolveWarmupApiKey(): Promise<string> {
  let apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    try {
      const config = await prisma.chatbotConfig.findUnique({
        where: { id: 'global' },
      });
      if (config?.geminiApiKey) apiKey = config.geminiApiKey;
    } catch (err) {
      console.error(
        '[Warmup AI] Erro ao buscar API Key no banco de dados:',
        err
      );
    }
  }
  return apiKey || '';
}

export async function getGenAIInstance(): Promise<GoogleGenerativeAI> {
  if (isLunaProvider()) {
    throw new Error(
      'AI_PROVIDER=luna: a Luna não usa o SDK do Gemini — use callLunaChatCompletions.'
    );
  }

  const apiKey = await resolveWarmupApiKey();
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY não configurada no ambiente nem no banco de dados.'
    );
  }

  if (!cachedGenAI || cachedApiKey !== apiKey) {
    cachedGenAI = new GoogleGenerativeAI(apiKey);
    cachedApiKey = apiKey;
  }
  return cachedGenAI;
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

    const isGroq = apiKey.startsWith('gsk_');
    const isOpenRouter = apiKey.startsWith('sk-or-');

    if (isLunaProvider()) {
      const raw = await callLunaChatCompletions(
        apiKey,
        [{ role: 'user', content: prompt }],
        {
          temperature: 0.7,
          maxTokens: 10,
        }
      );
      if (raw && raw.length <= 8 && !/[a-zA-Z0-9]/.test(raw)) return raw;
    } else if (isGroq || isOpenRouter) {
      const url = isGroq
        ? 'https://api.groq.com/openai/v1/chat/completions'
        : 'https://openrouter.ai/api/v1/chat/completions';
      const WARMUP_PRIMARY_MODEL = 'nex-agi/nex-n2.5-pro:free';
      const WARMUP_FALLBACK_MODEL = 'google/gemma-4-31b-it:free';
      const model = isGroq ? 'llama-3.1-8b-instant' : WARMUP_PRIMARY_MODEL;
      const headers: Record<string, string> = {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      };
      if (isOpenRouter) {
        headers['HTTP-Referer'] = 'https://wajato.ftech-apps.com.br';
        headers['X-Title'] = 'WaJato';
      }
      let res = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model,
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.7,
          max_tokens: 10,
        }),
      });
      if (!res.ok && isOpenRouter) {
        res = await fetch(url, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            model: WARMUP_FALLBACK_MODEL,
            messages: [{ role: 'user', content: prompt }],
            temperature: 0.7,
            max_tokens: 10,
          }),
        });
      }
      const data = await res.json();
      const raw = String(data.choices?.[0]?.message?.content || '').trim();
      if (raw && raw.length <= 8 && !/[a-zA-Z0-9]/.test(raw)) return raw;
    } else {
      const { GoogleGenerativeAI: GenAI } =
        await import('@google/generative-ai');
      const ai = new GenAI(apiKey);
      const model = ai.getGenerativeModel({ model: 'gemini-2.0-flash' });
      const result = await model.generateContent(prompt);
      const raw = String(result.response.text() || '').trim();
      if (raw && raw.length <= 8 && !/[a-zA-Z0-9]/.test(raw)) return raw;
    }
  } catch {}

  const namoroEmojis = ['❤️', '😍', '🥰', '😘', '😂', '💕', '😊', '🔥'];
  const friendEmojis = ['😂', '👍', '🔥', '💯', '😮', '🤣', '😅', '👏'];
  const pool = isNamoroContext ? namoroEmojis : friendEmojis;
  return pool[Math.floor(Math.random() * pool.length)];
}

export async function requestWarmupCompletion(params: {
  apiKey: string;
  systemInstruction: string;
  sanitizedHistory: ChatMessage[];
  periodoBRT: string;
  isNamoro: boolean;
  isModelLast: boolean;
  topic?: string;
  historyHasFeriado: boolean;
}): Promise<string> {
  const {
    apiKey,
    systemInstruction,
    sanitizedHistory,
    periodoBRT,
    isNamoro,
    isModelLast,
    topic,
    historyHasFeriado,
  } = params;
  const isGroq = apiKey.startsWith('gsk_');
  const isOpenRouter = apiKey.startsWith('sk-or-');

  const openAiPrompt =
    sanitizedHistory.length === 0
      ? topic
        ? `Inicie uma conversa casual sobre ${topic}. Saudação curta e informal, máximo 1 frase.`
        : `Inicie a conversa com uma saudação muito casual para a ${periodoBRT}. Máximo 1 frase.`
      : isModelLast
        ? `Continue a conversa. Diga algo novo relacionado ao horário atual (${periodoBRT}). Máximo 2 frases.`
        : `Responda à última mensagem de forma casual e curta. Máximo 2 frases.`;

  if (isLunaProvider()) {
    const content = await callLunaChatCompletions(
      apiKey,
      [
        { role: 'system', content: systemInstruction },
        ...sanitizedHistory.map((h) => ({
          role: (h.role === 'model' ? 'assistant' : 'user') as
            'assistant' | 'user',
          content: h.parts[0].text,
        })),
        { role: 'user', content: openAiPrompt },
      ],
      { temperature: 0.9, maxTokens: 120 }
    );
    if (!content) throw new Error('A Luna retornou texto vazio.');
    if (/sou uma ia|como uma ia|modelo de linguagem/i.test(content)) {
      throw new Error('A Luna gerou auto-identificação de IA.');
    }
    const cleaned = sanitizeAIMessage(String(content), historyHasFeriado);
    if (!cleaned) throw new Error('Mensagem vazia após sanitização.');
    return cleaned;
  }

  if (isGroq || isOpenRouter) {
    const url = isGroq
      ? 'https://api.groq.com/openai/v1/chat/completions'
      : 'https://openrouter.ai/api/v1/chat/completions';
    const candidateModels = isGroq
      ? ['llama-3.1-8b-instant', 'llama-3.3-70b-versatile']
      : [
          'nex-agi/nex-n2.5-pro:free',
          'google/gemma-4-31b-it:free',
          'google/gemma-4-26b-a4b-it:free',
          'nvidia/nemotron-3-ultra-550b-a55b:free',
        ];
    const headers: Record<string, string> = {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    };
    if (isOpenRouter) {
      headers['HTTP-Referer'] = 'https://wajato.ftech-apps.com.br';
      headers['X-Title'] = 'WaJato';
    }

    let content: string | null = null;
    let lastApiError = '';

    for (const modelName of candidateModels) {
      try {
        const response = await fetch(url, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            model: modelName,
            messages: [
              { role: 'system', content: systemInstruction },
              ...sanitizedHistory.map((h) => ({
                role: h.role === 'model' ? 'assistant' : 'user',
                content: h.parts[0].text,
              })),
              { role: 'user', content: openAiPrompt },
            ],
            temperature: 0.9,
            max_tokens: 120,
          }),
        });
        const data = await response.json();
        if (!response.ok) {
          console.warn(
            `[Warmup AI] Modelo ${modelName} retornou status ${response.status}:`,
            data?.error?.message || data
          );
          lastApiError = data?.error?.message || `Status ${response.status}`;
          continue;
        }

        const rawContent = data.choices?.[0]?.message?.content;
        if (rawContent && typeof rawContent === 'string' && rawContent.trim()) {
          if (/sou uma ia|como uma ia|modelo de linguagem/i.test(rawContent)) {
            console.warn(
              `[Warmup AI] Modelo ${modelName} gerou auto-identificação de IA. Tentando próximo modelo.`
            );
            continue;
          }
          content = rawContent;
          break;
        }
        const reasoning = data.choices?.[0]?.message?.reasoning;
        if (reasoning && typeof reasoning === 'string') {
          console.warn(
            `[Warmup AI] Modelo ${modelName} retornou reasoning mas content vazio. Tentando próximo modelo.`
          );
        }
      } catch (mErr: any) {
        console.warn(
          `[Warmup AI] Erro ao chamar modelo ${modelName}:`,
          mErr?.message
        );
        lastApiError = mErr?.message || String(mErr);
      }
    }

    if (!content)
      throw new Error(
        lastApiError || 'Nenhum dos modelos candidatos retornou texto válido.'
      );
    const cleaned = sanitizeAIMessage(String(content), historyHasFeriado);
    if (!cleaned) throw new Error('Mensagem vazia após sanitização.');
    return cleaned;
  }

  const ai = new GoogleGenerativeAI(apiKey);
  const model = ai.getGenerativeModel({
    model: 'gemini-2.0-flash',
    systemInstruction,
  });
  const chat = model.startChat({
    history: sanitizedHistory,
    generationConfig: {
      temperature: 0.9,
      maxOutputTokens: 80,
      topP: 0.9,
      topK: 40,
    },
  });

  const geminiPrompt =
    sanitizedHistory.length === 0
      ? topic
        ? `Inicie uma conversa casual sobre ${topic}. Saudação curta, máximo 1 frase.`
        : isNamoro
          ? `Inicie com uma saudação carinhosa de ${periodoBRT}. Máximo 1 frase.`
          : `Inicie com uma saudação casual para a ${periodoBRT}. Máximo 1 frase.`
      : isModelLast
        ? `Continue a conversa. Diga algo relacionado ao horário atual (${periodoBRT}). Máximo 2 frases.`
        : 'Responda de forma casual e curta à última mensagem. Máximo 2 frases.';

  const result = await chat.sendMessage(geminiPrompt);
  const responseObj = await result.response;
  let text = '';
  try {
    text = responseObj ? responseObj.text() : '';
  } catch {
    text = '';
  }
  if (!text) throw new Error('Resposta vazia da API do Gemini.');
  const cleanedText = sanitizeAIMessage(String(text), historyHasFeriado);
  if (!cleanedText) throw new Error('Mensagem vazia após sanitização.');
  return cleanedText;
}
