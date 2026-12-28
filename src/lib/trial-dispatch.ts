import { evolutionApi, type WhatsAppInteractiveButton } from './evolution';
import { parseAgentMedia, type AgentMedia } from './agent-media';
import { logger } from './logger';
import { sanitizeMsxTutorialText } from './msx-tutorial-text';

export interface TrialCopyCredentials {
  serverCode?: string | null;
  dns?: string | null;
  hideDns?: boolean;
  username?: string | null;
  password?: string | null;
}

const TRIAL_HEADER_LINE_RE =
  /^✅\s*\*Seu [Tt]este [Gg]rátis está liberado!\*\s*\n*/;

/**
 * Monta metadados de credenciais copiáveis (Código/DNS, Usuário e Senha).
 */
export function buildTrialCopyButtons(
  creds: TrialCopyCredentials
): WhatsAppInteractiveButton[] {
  const buttons: WhatsAppInteractiveButton[] = [];
  const code = creds.serverCode?.trim();
  const dns = creds.dns?.trim();
  const username = creds.username?.trim();
  const password = creds.password?.trim();

  if (code) {
    buttons.push({
      type: 'copy',
      displayText: 'Copiar Código',
      copyCode: code,
      id: 'copy_code',
    });
  } else if (dns && !creds.hideDns) {
    buttons.push({
      type: 'copy',
      displayText: 'Copiar URL / DNS',
      copyCode: dns,
      id: 'copy_dns',
    });
  }

  if (username) {
    buttons.push({
      type: 'copy',
      displayText: 'Copiar Usuário',
      copyCode: username,
      id: 'copy_user',
    });
  }

  if (password) {
    buttons.push({
      type: 'copy',
      displayText: 'Copiar Senha',
      copyCode: password,
      id: 'copy_pass',
    });
  }

  return buttons.slice(0, 3);
}

export function extractTrialButtonDescription(fullMessage: string): string {
  const stripped = fullMessage.replace(TRIAL_HEADER_LINE_RE, '').trim();
  return stripped || fullMessage.trim();
}

export function extractTrialCopyButtonsFromData(
  data?: Record<string, unknown>
): WhatsAppInteractiveButton[] {
  if (!data) return [];
  const explicit = data.copyButtons;
  if (Array.isArray(explicit) && explicit.length > 0) {
    return explicit as WhatsAppInteractiveButton[];
  }
  return buildTrialCopyButtons({
    serverCode:
      typeof data.serverCode === 'string' ? data.serverCode : undefined,
    dns: typeof data.serverDns === 'string' ? data.serverDns : undefined,
    hideDns: Boolean(data.hideDns),
    username: typeof data.username === 'string' ? data.username : undefined,
    password: typeof data.password === 'string' ? data.password : undefined,
  });
}

export const ZUXO_TRIAL_FOLLOWUP_MESSAGES = [
  'No *Zuxo Player*, toque em *Adicionar Playlist* ou *Servidor* e preencha com o *Código*, *Usuário* e *Senha* enviados acima. 👆',
  'Qualquer dúvida na hora de configurar, pode me perguntar por aqui! 😊',
] as const;

export function isZuxoTrialPayload(params: {
  appInput?: string;
  message?: string;
  data?: Record<string, unknown>;
}): boolean {
  const { appInput, message, data } = params;
  if (typeof data?.appKey === 'string' && data.appKey.trim()) {
    return data.appKey.trim().toLowerCase() === 'zuxo';
  }
  if (appInput && appInput.trim()) {
    return /zuxo/i.test(appInput);
  }
  return /zuxo\s*player/i.test(message || '');
}

export function isMsxTrialPayload(params: {
  appInput?: string;
  message?: string;
  data?: Record<string, unknown>;
}): boolean {
  const { appInput, message, data } = params;
  if (typeof data?.appKey === 'string' && data.appKey.trim()) {
    return data.appKey.trim().toLowerCase() === 'msx';
  }
  if (appInput && appInput.trim()) {
    return /msx|media\s*station/i.test(appInput);
  }
  return /media\s*station\s*x/i.test(message || '');
}

function pauseBetweenMessages(ms: number): Promise<void> {
  if (ms <= 0 || process.env.NODE_ENV === 'test') {
    return Promise.resolve();
  }
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface SentMsxBundleResult {
  tutorialText: string | null;
  textMessageSent?: Awaited<ReturnType<typeof evolutionApi.sendTextMessage>>;
}

/**
 * Envia o pacote configurado para o Media Station X (texto tutorial, ícone e vídeo).
 * Silencioso quando a empresa não configurou mídias de MSX.
 */
export async function sendMsxAssetBundle(params: {
  media?: AgentMedia | null;
  agentMediaRaw?: string | null;
  instanceName: string;
  target: string;
}): Promise<SentMsxBundleResult> {
  const media =
    params.media !== undefined
      ? params.media
      : parseAgentMedia(params.agentMediaRaw);
  if (!media) return { tutorialText: null };

  const result: SentMsxBundleResult = { tutorialText: null };
  if (media.msxTutorialText) {
    const tutorialText = sanitizeMsxTutorialText(media.msxTutorialText);
    result.textMessageSent = await evolutionApi.sendTextMessage(
      params.instanceName,
      params.target,
      tutorialText
    );
    result.tutorialText = tutorialText;
  }
  if (media.msxIconUrl) {
    await pauseBetweenMessages(800);
    await evolutionApi.sendMediaMessage(
      params.instanceName,
      params.target,
      media.msxIconUrl,
      'image'
    );
  }
  if (media.msxVideoUrl) {
    await pauseBetweenMessages(1000);
    await evolutionApi.sendMediaMessage(
      params.instanceName,
      params.target,
      media.msxVideoUrl,
      'video'
    );
  }
  return result;
}

export async function trySendMsxAssetBundle(params: {
  agentMediaRaw?: string | null;
  instanceName: string;
  target: string;
}): Promise<SentMsxBundleResult> {
  try {
    return await sendMsxAssetBundle({
      agentMediaRaw: params.agentMediaRaw,
      instanceName: params.instanceName,
      target: params.target,
    });
  } catch (err: unknown) {
    logger.error(
      `[TrialDispatch] Falha ao enviar tutorial do Media Station X para ${params.target}`,
      err instanceof Error ? err : { error: String(err) }
    );
    return { tutorialText: null };
  }
}

/**
 * Envia as mensagens complementares logo após liberar o teste do Zuxo Player:
 * 1) onde preencher (Adicionar Playlist ou Servidor);
 * 2) abertura para tirar dúvidas.
 */
export async function sendZuxoTrialFollowUpMessages(params: {
  instanceName: string;
  target: string;
}): Promise<
  Array<{
    text: string;
    sent: Awaited<ReturnType<typeof evolutionApi.sendTextMessage>>;
  }>
> {
  const { instanceName, target } = params;
  const results: Array<{
    text: string;
    sent: Awaited<ReturnType<typeof evolutionApi.sendTextMessage>>;
  }> = [];

  for (const text of ZUXO_TRIAL_FOLLOWUP_MESSAGES) {
    await pauseBetweenMessages(800);
    const typingDelay = Math.min(Math.max(text.length * 25, 900), 2500);
    const sent = await evolutionApi.sendTextMessage(
      instanceName,
      target,
      text,
      typingDelay
    );
    results.push({ text, sent });
  }

  return results;
}

/**
 * Envia a mensagem do teste grátis via texto limpo (sem crases nos números e
 * sem `/send/button`, pois WhatsApp Web/whatsmeow rejeita botões interativos
 * com erro 473; números sem crase ficam clicáveis para copiar no celular).
 */
export async function sendTrialMessageWithCopyButtons(params: {
  instanceName: string;
  target: string;
  message: string;
  data?: Record<string, unknown>;
  delay?: number;
}) {
  const { instanceName, target, message, delay } = params;
  return evolutionApi.sendTextMessage(instanceName, target, message, delay);
}
