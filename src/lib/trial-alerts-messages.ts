const ONE_HOUR_MS = 60 * 60 * 1000;

function formatGreetingName(name?: string | null): string {
  const trimmed = (name || '').trim();
  if (!trimmed || trimmed.startsWith('+') || /^\d+$/.test(trimmed)) {
    return '';
  }
  return ` ${trimmed}`;
}

export function isTrialReadyForEndingAlert(
  createdAt: Date,
  expiresAt: Date,
  now: Date
): boolean {
  const remainingMs = expiresAt.getTime() - now.getTime();
  if (remainingMs <= 0) return false;
  const totalMs = Math.max(0, expiresAt.getTime() - createdAt.getTime());
  const thresholdMs =
    totalMs > 0 ? Math.min(ONE_HOUR_MS, totalMs * 0.5) : ONE_HOUR_MS;
  return remainingMs <= thresholdMs;
}

export function buildTrialEndingSoonMessage(params: {
  contactName?: string | null;
  remainingMs: number;
}): string {
  const greeting = formatGreetingName(params.contactName);
  const mins = Math.max(1, Math.round(params.remainingMs / 60_000));
  const timeText = mins >= 50 ? 'cerca de 1 hora' : `cerca de ${mins} minutos`;
  return (
    `🔔 *Olá${greeting}!*\n\n` +
    `Seu teste grátis está acabando — falta *${timeText}*! 🎬\n\n` +
    `O que está achando até agora? Está gostando do conteúdo? 😊`
  );
}

export function resolveTrialRenewalLink(payUrl?: string | null): string | null {
  const fromSub = payUrl?.trim();
  if (fromSub) return fromSub;
  const fromEnv = process.env.RENEWAL_URL?.trim();
  return fromEnv || null;
}

export const TRIAL_FEEDBACK_MESSAGE =
  'Conseguiu aproveitar nosso período de teste? Queria muito saber sua opinião sincera!\n\n' +
  'Gostou dos conteúdos? Funcionou tudo certinho no seu aparelho ou teve algum problema com travamentos, canais ou filmes que não abriram?\n\n' +
  'Queria entender também o que faltou para você continuar utilizando o aplicativo. Sua opinião é muito importante para melhorarmos nossa experiência!\n\n' +
  'E se gostou do teste, posso te ajudar a continuar aproveitando todos os conteúdos! 😉';

function extractValidFirstName(name?: string | null): string {
  const clean = formatGreetingName(name).trim();
  if (!clean) return '';
  const firstWord = clean.split(/\s+/)[0] || '';
  return /\p{L}/u.test(firstWord) ? firstWord : '';
}

export function buildTrialFeedbackMessage(contactName?: string | null): string {
  const firstName = extractValidFirstName(contactName);
  const greeting = firstName
    ? `Boa noite, ${firstName}! Tudo bem? 😊`
    : 'Boa noite! Tudo bem? 😊';
  return `${greeting}\n\n${TRIAL_FEEDBACK_MESSAGE}`;
}

export function buildTrialExpiredMessage(params: {
  contactName?: string | null;
  renewalLink?: string | null;
}): string {
  const greeting = formatGreetingName(params.contactName);
  const header = `⏰ *Olá${greeting}! Seu teste CineON encerrou!*`;
  if (params.renewalLink) {
    return (
      `${header}\n\n` +
      `Esperamos que tenha gostado! Você pode renovar sua assinatura agora mesmo e continuar assistindo sem interrupção! 🍿\n\n` +
      `👇 *Renove sua assinatura aqui:*\n${params.renewalLink}`
    );
  }
  return (
    `${header}\n\n` +
    `Esperamos que tenha gostado! Para renovar sua assinatura e continuar assistindo sem interrupção, é só responder aqui que já enviamos o link de pagamento! 🍿`
  );
}
