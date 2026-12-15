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
