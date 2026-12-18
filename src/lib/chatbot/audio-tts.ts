import fs from 'fs';
import path from 'path';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { convertAudioBufferToOggOpus } from '../audio-transcode';
import { logger } from '../logger';

export interface SynthesizedAudioResult {
  mediaUrl: string;
  fileName: string;
  mimeType: string;
  provider: 'edge-tts' | 'openai';
}

const DEFAULT_EDGE_VOICE = 'pt-BR-FranciscaNeural';
const DEFAULT_OPENAI_TTS_MODEL = 'gpt-4o-mini-tts';
const DEFAULT_OPENAI_TTS_VOICE = 'nova';
const DEFAULT_OPENAI_TTS_INSTRUCTIONS =
  'Fale em português brasileiro natural, simpático e descontraído, como um atendente humano enviando um áudio rápido no WhatsApp. Ritmo fluido e conversacional, sem soar robótico ou locução formal.';
const URL_REGEX = /https?:\/\/\S+/i;

/**
 * Remove formatação Markdown do WhatsApp e ajusta pontuação para leitura natural em voz.
 */
export function formatTextForSpeech(rawText: string): string {
  return rawText
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/_([^_]+)_/g, '$1')
    .replace(/~([^~]+)~/g, '$1')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/\s*\n+\s*/g, '. ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Indica se o texto contém links ou credenciais copiáveis que precisam ir em texto
 * para o cliente conseguir clicar/copiar facilmente.
 */
export function containsCopyableLinksOrCredentials(text: string): boolean {
  if (URL_REGEX.test(text)) return true;
  if (/`[^`\n]+`/.test(text)) return true;
  return /\b(usu[áa]rio|login|senha|c[óo]digo|pix|chave)\s*:/i.test(text);
}

async function synthesizeWithEdgeTts(
  spokenText: string
): Promise<{ buffer: Buffer; ext: '.mp3' | '.ogg'; mimeType: string }> {
  const voice = process.env.EDGE_TTS_VOICE?.trim() || DEFAULT_EDGE_VOICE;
  const tts = new MsEdgeTTS();
  try {
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(spokenText);
    const chunks: Buffer[] = [];
    for await (const chunk of audioStream) {
      chunks.push(Buffer.from(chunk));
    }
    const mp3Buffer = Buffer.concat(chunks);
    if (mp3Buffer.length === 0) {
      throw new Error('Edge TTS retornou áudio vazio');
    }

    const oggBuffer = await convertAudioBufferToOggOpus(mp3Buffer);
    if (oggBuffer) {
      return { buffer: oggBuffer, ext: '.ogg', mimeType: 'audio/ogg' };
    }
    return { buffer: mp3Buffer, ext: '.mp3', mimeType: 'audio/mpeg' };
  } finally {
    try {
      tts.close();
    } catch {
      // ignore close errors
    }
  }
}

async function synthesizeWithOpenAiTts(
  spokenText: string,
  apiKey: string
): Promise<{ buffer: Buffer; ext: '.ogg' | '.mp3'; mimeType: string }> {
  const model =
    process.env.OPENAI_TTS_MODEL?.trim() || DEFAULT_OPENAI_TTS_MODEL;
  const voice =
    process.env.OPENAI_TTS_VOICE?.trim() || DEFAULT_OPENAI_TTS_VOICE;
  const instructions =
    process.env.OPENAI_TTS_INSTRUCTIONS?.trim() ||
    DEFAULT_OPENAI_TTS_INSTRUCTIONS;

  const payload: Record<string, unknown> = {
    model,
    input: spokenText,
    voice,
    response_format: 'opus',
  };
  if (model.includes('gpt-4o')) {
    payload.instructions = instructions;
  }

  const res = await fetch('https://api.openai.com/v1/audio/speech', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`OpenAI TTS (${res.status}): ${errText.slice(0, 200)}`);
  }

  const rawBuffer = Buffer.from(await res.arrayBuffer());
  const oggBuffer = await convertAudioBufferToOggOpus(rawBuffer);
  if (oggBuffer) {
    return { buffer: oggBuffer, ext: '.ogg', mimeType: 'audio/ogg' };
  }
  return { buffer: rawBuffer, ext: '.ogg', mimeType: 'audio/ogg' };
}

function persistTtsFile(
  buffer: Buffer,
  ext: string
): SynthesizedAudioResult['fileName'] {
  const uploadDir = path.join(process.cwd(), 'public', 'uploads');
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }
  const rand = Math.random().toString(36).slice(2, 9);
  const fileName = `tts_${Date.now()}_${rand}${ext}`;
  fs.writeFileSync(path.join(uploadDir, fileName), buffer);
  return fileName;
}

async function tryEdgeTtsFile(
  spokenText: string
): Promise<SynthesizedAudioResult | null> {
  try {
    const edgeOut = await synthesizeWithEdgeTts(spokenText);
    const fileName = persistTtsFile(edgeOut.buffer, edgeOut.ext);
    return {
      mediaUrl: `/api/uploads/${fileName}`,
      fileName,
      mimeType: edgeOut.mimeType,
      provider: 'edge-tts',
    };
  } catch (err: unknown) {
    logger.warn('[ChatbotTTS] Falha no Edge TTS', {
      error: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}

async function tryOpenAiTtsFile(
  spokenText: string,
  apiKey: string
): Promise<SynthesizedAudioResult | null> {
  try {
    const openAiOut = await synthesizeWithOpenAiTts(spokenText, apiKey);
    const fileName = persistTtsFile(openAiOut.buffer, openAiOut.ext);
    return {
      mediaUrl: `/api/uploads/${fileName}`,
      fileName,
      mimeType: openAiOut.mimeType,
      provider: 'openai',
    };
  } catch (err: unknown) {
    logger.error('[ChatbotTTS] Falha no OpenAI TTS', {
      error: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}

/**
 * Gera áudio em PT-BR priorizando OpenAI TTS quando `OPENAI_API_KEY` estiver
 * configurada (a menos que `TTS_PROVIDER=edge-tts`), com fallback para Edge TTS.
 */
export async function synthesizeReplyAudio(
  rawText: string
): Promise<SynthesizedAudioResult | null> {
  const spokenText = formatTextForSpeech(rawText);
  if (!spokenText) return null;

  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  const forceEdge =
    process.env.TTS_PROVIDER?.trim().toLowerCase() === 'edge-tts';

  if (openAiKey && !forceEdge) {
    const openAiRes = await tryOpenAiTtsFile(spokenText, openAiKey);
    if (openAiRes) return openAiRes;
  }

  const edgeRes = await tryEdgeTtsFile(spokenText);
  if (edgeRes) return edgeRes;

  if (openAiKey && forceEdge) {
    return tryOpenAiTtsFile(spokenText, openAiKey);
  }

  return null;
}
