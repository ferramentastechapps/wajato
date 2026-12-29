/**
 * Janela de disparo da campanha por dia da semana.
 * Sábado (6) e domingo (0) podem ter horário próprio; quando os campos
 * do fim de semana estão nulos, vale a janela normal (startHour/endHour).
 * Campanhas antigas (sem os campos) seguem exatamente como antes.
 */
export interface CampaignWindowFields {
  startHour?: number | null;
  endHour?: number | null;
  saturdayStartHour?: number | null;
  saturdayEndHour?: number | null;
  sundayStartHour?: number | null;
  sundayEndHour?: number | null;
  allowedDays?: number[] | null;
}

export interface CampaignDayWindow {
  startHour: number;
  endHour: number;
}

export function getCampaignWindowForDay(
  campaign: CampaignWindowFields,
  day: number
): CampaignDayWindow {
  if (
    day === 6 &&
    campaign.saturdayStartHour != null &&
    campaign.saturdayEndHour != null
  ) {
    return {
      startHour: campaign.saturdayStartHour,
      endHour: campaign.saturdayEndHour,
    };
  }
  if (
    day === 0 &&
    campaign.sundayStartHour != null &&
    campaign.sundayEndHour != null
  ) {
    return {
      startHour: campaign.sundayStartHour,
      endHour: campaign.sundayEndHour,
    };
  }
  return {
    startHour: campaign.startHour ?? 8,
    endHour: campaign.endHour ?? 20,
  };
}

export function campaignAllowedDays(campaign: CampaignWindowFields): number[] {
  return campaign.allowedDays?.length
    ? campaign.allowedDays
    : [1, 2, 3, 4, 5, 6];
}

/** `dateBRT` já deve estar no relógio de America/Sao_Paulo. */
export function isWithinCampaignWindow(
  campaign: CampaignWindowFields,
  dateBRT: Date
): boolean {
  if (!campaignAllowedDays(campaign).includes(dateBRT.getDay())) return false;
  const { startHour, endHour } = getCampaignWindowForDay(
    campaign,
    dateBRT.getDay()
  );
  const hour = dateBRT.getHours();
  return hour >= startHour && hour < endHour;
}

/**
 * Próximo instante em que a janela abre (dia permitido + horário daquele dia).
 * Assume que agora está fora da janela.
 */
export function nextCampaignWindowStart(
  campaign: CampaignWindowFields,
  nowBRT: Date
): Date {
  const allowedDays = campaignAllowedDays(campaign);
  for (let offset = 0; offset <= 8; offset++) {
    const candidate = new Date(nowBRT);
    candidate.setDate(candidate.getDate() + offset);
    if (!allowedDays.includes(candidate.getDay())) continue;
    const { startHour, endHour } = getCampaignWindowForDay(
      campaign,
      candidate.getDay()
    );
    if (offset === 0 && nowBRT.getHours() >= endHour) continue;
    candidate.setHours(startHour, 0, 0, 0);
    if (candidate.getTime() > nowBRT.getTime()) return candidate;
  }
  const fallback = new Date(nowBRT);
  fallback.setDate(fallback.getDate() + 1);
  fallback.setHours(campaign.startHour ?? 8, 0, 0, 0);
  return fallback;
}
