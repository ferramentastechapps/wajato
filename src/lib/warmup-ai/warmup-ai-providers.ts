import { GoogleGenerativeAI } from '@google/generative-ai';
import { isLunaProvider, callLunaChatCompletions } from '../luna-ai';
import { prisma } from '../prisma';
import { logger } from '../logger';
import {
  ChatMessage,
  isInvalidOrEnglishWarmupMessage,
  sanitizeAIMessage,
} from './warmup-spintax-and-fallback';

let cachedGenAI: GoogleGenerativeAI | null = null;
let cachedApiKey: string | null = null;

export interface OpenAiCompatPayload {
  error?: { message?: string };
  choices?: Array<{ message?: { content?: string; reasoning?: string } }>;
}

export function buildOpenAiCompatHeaders(
  apiKey: string,
  isOpenRouter: boolean
): Record<string, string> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
  };
  if (isOpenRouter) {
    headers['HTTP-Referer'] = 'https://wajato.ftech-apps.com.br';
    headers['X-Title'] = 'WaJato';
  }
  return headers;
}

export { generateContextualEmoji } from './warmup-emoji';

export async function resolveWarmupApiKey(): Promise<string> {
  let apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    try {
      const config = await prisma.chatbotConfig.findUnique({
        where: { id: 'global' },
      });
      if (config?.geminiApiKey) apiKey = config.geminiApiKey;
    } catch (err: unknown) {
      logger.error(
        '[Warmup AI] Erro ao buscar API Key no banco de dados:',
        err instanceof Error ? err : { error: String(err) }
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

export interface WarmupCompletionParams {
  apiKey: string;
  systemInstruction: string;
  sanitizedHistory: ChatMessage[];
  periodoBRT: string;
  isNamoro: boolean;
  isModelLast: boolean;
  topic?: string;
  historyHasFeriado: boolean;
}

function buildOpenAiPrompt(params: WarmupCompletionParams): string {
  const { sanitizedHistory, topic, periodoBRT, isModelLast } = params;
  if (sanitizedHistory.length === 0) {
    return topic
      ? `Inicie uma conversa casual sobre ${topic}. Saudação curta e informal, máximo 1 frase.`
      : `Inicie a conversa com uma saudação muito casual para a ${periodoBRT}. Máximo 1 frase.`;
  }
  return isModelLast
    ? `Continue a conversa. Diga algo novo relacionado ao horário atual (${periodoBRT}). Máximo 2 frases.`
    : `Responda à última mensagem de forma casual e curta. Máximo 2 frases.`;
}

function buildOpenAiMessages(
  systemInstruction: string,
  sanitizedHistory: ChatMessage[],
  openAiPrompt: string
) {
  return [
    { role: 'system' as const, content: systemInstruction },
    ...sanitizedHistory.map((h) => ({
      role: (h.role === 'model' ? 'assistant' : 'user') as 'assistant' | 'user',
      content: h.parts[0].text,
    })),
    { role: 'user' as const, content: openAiPrompt },
  ];
}

async function requestLunaCompletion(
  params: WarmupCompletionParams
): Promise<string> {
  const openAiPrompt = buildOpenAiPrompt(params);
  const content = await callLunaChatCompletions(
    params.apiKey,
    buildOpenAiMessages(
      params.systemInstruction,
      params.sanitizedHistory,
      openAiPrompt
    ),
    { temperature: 0.9, maxTokens: 120 }
  );
  if (!content) throw new Error('A Luna retornou texto vazio.');
  if (isInvalidOrEnglishWarmupMessage(content)) {
    throw new Error('A Luna retornou recusa de política ou texto em inglês.');
  }
  const cleaned = sanitizeAIMessage(String(content), params.historyHasFeriado);
  if (!cleaned || isInvalidOrEnglishWarmupMessage(cleaned)) {
    throw new Error('Mensagem inválida ou vazia após sanitização.');
  }
  return cleaned;
}

function inspectCandidateResponse(
  modelName: string,
  data: OpenAiCompatPayload
): { content?: string } {
  const message = data.choices?.[0]?.message;
  const rawContent = message?.content;
  if (rawContent && typeof rawContent === 'string' && rawContent.trim()) {
    if (isInvalidOrEnglishWarmupMessage(rawContent)) {
      logger.warn(
        `[Warmup AI] Modelo ${modelName} retornou recusa ou texto em inglês. Tentando próximo modelo.`
      );
      return {};
    }
    return { content: rawContent };
  }
  if (typeof message?.reasoning === 'string') {
    logger.warn(
      `[Warmup AI] Modelo ${modelName} retornou reasoning mas content vazio. Tentando próximo modelo.`
    );
  }
  return {};
}

async function tryCandidateModel(opts: {
  url: string;
  headers: Record<string, string>;
  modelName: string;
  messages: ReturnType<typeof buildOpenAiMessages>;
}): Promise<{ content?: string; error?: string }> {
  const { url, headers, modelName, messages } = opts;
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: modelName,
        messages,
        temperature: 0.9,
        max_tokens: 120,
      }),
    });
    const data = (await response.json()) as OpenAiCompatPayload;
    if (!response.ok) {
      logger.warn(
        `[Warmup AI] Modelo ${modelName} retornou status ${response.status}:`,
        { detail: data?.error?.message || data }
      );
      return { error: data?.error?.message || `Status ${response.status}` };
    }
    return inspectCandidateResponse(modelName, data);
  } catch (mErr: unknown) {
    const msg = mErr instanceof Error ? mErr.message : String(mErr);
    logger.warn(`[Warmup AI] Erro ao chamar modelo ${modelName}:`, {
      error: msg,
    });
    return { error: msg };
  }
}

async function requestOpenAiCompatCompletion(
  params: WarmupCompletionParams
): Promise<string> {
  const isGroq = params.apiKey.startsWith('gsk_');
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
  const headers = buildOpenAiCompatHeaders(params.apiKey, !isGroq);
  const messages = buildOpenAiMessages(
    params.systemInstruction,
    params.sanitizedHistory,
    buildOpenAiPrompt(params)
  );

  let content: string | null = null;
  let lastApiError = '';
  for (const modelName of candidateModels) {
    const attempt = await tryCandidateModel({
      url,
      headers,
      modelName,
      messages,
    });
    if (attempt.content) {
      content = attempt.content;
      break;
    }
    if (attempt.error) lastApiError = attempt.error;
  }

  if (!content) {
    throw new Error(
      lastApiError || 'Nenhum dos modelos candidatos retornou texto válido.'
    );
  }
  const cleaned = sanitizeAIMessage(String(content), params.historyHasFeriado);
  if (!cleaned || isInvalidOrEnglishWarmupMessage(cleaned)) {
    throw new Error('Mensagem inválida ou vazia após sanitização.');
  }
  return cleaned;
}

export async function requestWarmupCompletion(
  params: WarmupCompletionParams
): Promise<string> {
  if (isLunaProvider()) {
    try {
      return await requestLunaCompletion(params);
    } catch (lunaErr: unknown) {
      const groqKey = process.env.GROQ_API_KEY?.trim();
      if (!groqKey) throw lunaErr;
      logger.warn(
        '[Warmup AI] Falha/recusa na Luna; usando fallback Groq em PT-BR',
        {
          error: lunaErr instanceof Error ? lunaErr.message : String(lunaErr),
        }
      );
      return requestOpenAiCompatCompletion({ ...params, apiKey: groqKey });
    }
  }
  if (params.apiKey.startsWith('gsk_') || params.apiKey.startsWith('sk-or-')) {
    return requestOpenAiCompatCompletion(params);
  }

  const ai = new GoogleGenerativeAI(params.apiKey);
  const model = ai.getGenerativeModel({
    model: 'gemini-2.0-flash',
    systemInstruction: params.systemInstruction,
  });
  const chat = model.startChat({
    history: params.sanitizedHistory,
    generationConfig: {
      temperature: 0.9,
      maxOutputTokens: 80,
      topP: 0.9,
      topK: 40,
    },
  });

  const geminiPrompt =
    params.sanitizedHistory.length === 0
      ? params.topic
        ? `Inicie uma conversa casual sobre ${params.topic}. Saudação curta, máximo 1 frase.`
        : params.isNamoro
          ? `Inicie com uma saudação carinhosa de ${params.periodoBRT}. Máximo 1 frase.`
          : `Inicie com uma saudação casual para a ${params.periodoBRT}. Máximo 1 frase.`
      : params.isModelLast
        ? `Continue a conversa. Diga algo relacionado ao horário atual (${params.periodoBRT}). Máximo 2 frases.`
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
  const cleanedText = sanitizeAIMessage(String(text), params.historyHasFeriado);
  if (!cleanedText || isInvalidOrEnglishWarmupMessage(cleanedText)) {
    throw new Error('Mensagem inválida ou vazia após sanitização.');
  }
  return cleanedText;
}
