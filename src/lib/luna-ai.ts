/**
 * luna-ai.ts
 * Cliente da Luna (modelo gpt-5.6-luna) via proxy teamsoclo, compatível com OpenAI.
 *
 * A Luna NÃO é OpenRouter: a chave dela nunca pode ser enviada para openrouter.ai
 * (o ramo antigo detectava `sk-or-` por prefixo). Por isso a seleção da Luna é
 * explícita, por variável de ambiente — `AI_PROVIDER=luna` — e é verificada
 * ANTES de qualquer checagem de prefixo da chave nos 3 arquivos de IA
 * (chatbot-processor, warmup-ai, chatbot-memory).
 *
 * - Modelo: `LUNA_MODEL` no ambiente, ou `gpt-5.6-luna` se a env não existir
 * - Base URL: somente de `LUNA_BASE_URL` (sem URL fixa e sem padrão embutido)
 * - Chave: a mesma resolução já existente em cada arquivo (campo
 *   `config.geminiApiKey` no banco ou env) — o campo guarda só um bearer key
 */
import { stripAiControlAndReasoningTags } from './chatbot/ai-output-sanitizer';

export const LUNA_MODEL = process.env.LUNA_MODEL || 'gpt-5.6-luna';

/** Timeout por tentativa na Luna: sem ele, um proxy travado prende o processamento do número. */
const LUNA_TIMEOUT_MS = 25000;
const LUNA_MAX_ATTEMPTS = 2;
const LUNA_RETRY_DELAY_MS = 1000;

/** Verdadeiro quando o provedor de IA selecionado é a Luna. */
export function isLunaProvider(): boolean {
  return process.env.AI_PROVIDER === 'luna';
}

/**
 * URL base do proxy teamsoclo, só de `LUNA_BASE_URL`.
 * Lança erro se não estiver configurada — nunca aponta para lugar nenhum por padrão.
 */
export function getLunaBaseUrl(): string {
  const baseUrl = (process.env.LUNA_BASE_URL || '').trim().replace(/\/+$/, '');
  if (!baseUrl) {
    throw new Error(
      'LUNA_BASE_URL não configurada — defina a URL do proxy teamsoclo no ambiente.'
    );
  }
  return baseUrl;
}

export type LunaMessageContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } };

export interface LunaChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string | LunaMessageContentPart[];
}

export interface LunaChatOptions {
  temperature?: number;
  maxTokens?: number;
  /** Modelo TeamSocLo desta chamada (config da empresa no painel). Vazio = LUNA_MODEL do ambiente. */
  model?: string;
}

class LunaHttpError extends Error {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message);
    this.name = 'LunaHttpError';
  }
}

function isTransientLunaError(err: unknown): boolean {
  if (err instanceof LunaHttpError) {
    return err.status === 408 || err.status === 429 || err.status >= 500;
  }
  if (err instanceof Error) {
    if (err.name === 'AbortError') return true;
    return /network|fetch|timeout|econnreset|etimedout|cpu overloaded/i.test(
      err.message
    );
  }
  return false;
}

type LunaCompletionPayload = {
  error?: { message?: string };
  choices?: Array<{ message?: { content?: string } }>;
};

function parseLunaResponseBody(
  rawText: string,
  status: number,
  ok: boolean
): LunaCompletionPayload {
  try {
    return rawText ? (JSON.parse(rawText) as LunaCompletionPayload) : {};
  } catch {
    if (!ok) {
      throw new LunaHttpError(
        rawText.slice(0, 200) || `Erro na API Luna (${status})`,
        status
      );
    }
    throw new Error('Resposta inválida da API Luna (JSON malformado)');
  }
}

async function performLunaAttempt(
  url: string,
  apiKey: string,
  messages: LunaChatMessage[],
  options: LunaChatOptions
): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LUNA_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: options.model || LUNA_MODEL,
        messages,
        temperature: options.temperature ?? 0.7,
        max_tokens: options.maxTokens ?? 180,
      }),
      signal: controller.signal,
    });

    const rawText = await res.text();
    const data = parseLunaResponseBody(rawText, res.status, res.ok);
    if (!res.ok) {
      throw new LunaHttpError(
        data.error?.message || `Erro na API Luna (${res.status})`,
        res.status
      );
    }
    return stripAiControlAndReasoningTags(
      String(data.choices?.[0]?.message?.content || '')
    );
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Uma chamada OpenAI-compatível `POST {LUNA_BASE_URL}/chat/completions`
 * com `Authorization: Bearer <key>` e modelo `gpt-5.6-luna`.
 * Retorna o texto da primeira escolha (vazio se não houver).
 * Lança erro quando a resposta HTTP não é 2xx, seguindo o padrão do ramo OpenRouter.
 * Cada tentativa tem timeout de `LUNA_TIMEOUT_MS` e faz até 1 nova tentativa em
 * falhas transitórias (timeout, rede, 429 ou 5xx) antes de propagar o erro.
 */
export async function callLunaChatCompletions(
  apiKey: string,
  messages: LunaChatMessage[],
  options: LunaChatOptions = {}
): Promise<string> {
  const url = `${getLunaBaseUrl()}/chat/completions`;
  let lastError: unknown;

  for (let attempt = 1; attempt <= LUNA_MAX_ATTEMPTS; attempt++) {
    try {
      return await performLunaAttempt(url, apiKey, messages, options);
    } catch (err: unknown) {
      lastError = err;
      const shouldRetry =
        attempt < LUNA_MAX_ATTEMPTS && isTransientLunaError(err);
      if (!shouldRetry) break;
      await new Promise((resolve) => setTimeout(resolve, LUNA_RETRY_DELAY_MS));
    }
  }

  throw lastError;
}
