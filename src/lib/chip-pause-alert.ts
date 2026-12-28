/**
 * Alerta ao dono quando um chip é pausado pela proteção anti-ban:
 * - segurança: atingiu o limite de mensagens consecutivas sem resposta;
 * - limite do dia: atingiu a cota de disparos de campanha (ou total).
 *
 * Só monta o texto (puro, testável). Quem decide enviar é o
 * chip-router-reporting, uma única vez por pausa (dedupe via telemetria
 * NX no Redis), pelo sendSystemAlert (instância oficial → ownerAlertPhone).
 */
export interface ChipPauseAlertInput {
  instanceName: string;
  unreplied?: { count: number; limit: number } | null;
  dailyLimit?: { count: number; limit: number; campaign: boolean } | null;
}

export function buildChipPauseAlertMessage(
  input: ChipPauseAlertInput
): string | null {
  const reasons: string[] = [];
  if (input.unreplied) {
    reasons.push(
      `🛡️ Pausado por segurança: enviou ${input.unreplied.count} mensagens consecutivas sem nenhuma resposta de clientes (limite ${input.unreplied.limit}).`
    );
  }
  if (input.dailyLimit) {
    reasons.push(
      input.dailyLimit.campaign
        ? `📵 Pausado por disparos do dia: atingiu ${input.dailyLimit.count}/${input.dailyLimit.limit} disparos de campanha hoje.`
        : `📵 Pausado por limite do dia: atingiu ${input.dailyLimit.count}/${input.dailyLimit.limit} mensagens hoje.`
    );
  }
  if (reasons.length === 0) return null;
  return [
    `⚠️ *Chip pausado: ${input.instanceName}*`,
    ...reasons,
    '',
    'Ele fica fora dos disparos até liberar (resposta de cliente, ajuste no painel ou virada do dia). Veja em Conexões no Wajato.',
  ].join('\n');
}
