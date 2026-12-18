import { evolutionApi, type WhatsAppInteractiveButton } from './evolution';
import { logger } from './logger';

export interface TrialCopyCredentials {
  serverCode?: string | null;
  dns?: string | null;
  hideDns?: boolean;
  username?: string | null;
  password?: string | null;
}

const DEFAULT_TRIAL_TITLE = '✅ Seu teste grátis está liberado!';
const DEFAULT_TRIAL_FOOTER = 'Toque nos botões abaixo para copiar';
const TRIAL_HEADER_LINE_RE =
  /^✅\s*\*Seu [Tt]este [Gg]rátis está liberado!\*\s*\n*/;

/**
 * Monta botões nativos `copy` do WhatsApp apenas para Código/DNS, Usuário e Senha
 * (nunca para a data de vencimento).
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

/**
 * Envia o teste grátis com botões de copiar no WhatsApp (`/send/button`) quando
 * disponível; se falhar, cai automaticamente para `sendTextMessage`.
 */
export async function sendTrialMessageWithCopyButtons(params: {
  instanceName: string;
  target: string;
  message: string;
  data?: Record<string, unknown>;
  delay?: number;
}) {
  const { instanceName, target, message, data, delay } = params;
  const buttons = extractTrialCopyButtonsFromData(data);

  if (
    buttons.length > 0 &&
    typeof evolutionApi.sendButtonMessage === 'function'
  ) {
    try {
      return await evolutionApi.sendButtonMessage(instanceName, target, {
        title: DEFAULT_TRIAL_TITLE,
        description: extractTrialButtonDescription(message),
        footer: DEFAULT_TRIAL_FOOTER,
        buttons,
        delay,
        recordText: message,
      });
    } catch (err: unknown) {
      logger.warn(
        '[TrialDispatch] Falha ao enviar botões de copiar — usando mensagem de texto padrão',
        {
          instanceName,
          target,
          error: err instanceof Error ? err.message : String(err),
        }
      );
    }
  }

  return evolutionApi.sendTextMessage(instanceName, target, message, delay);
}
