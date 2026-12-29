import { describe, expect, it } from 'vitest';
import {
  getCampaignWindowForDay,
  isWithinCampaignWindow,
  nextCampaignWindowStart,
} from '../campaign-schedule-window';

// 2026-12-26 = sábado, 2026-12-27 = domingo, 2026-12-28 = segunda
const base = {
  startHour: 8,
  endHour: 20,
  saturdayStartHour: 10,
  saturdayEndHour: 14,
  sundayStartHour: 9,
  sundayEndHour: 12,
  allowedDays: [0, 1, 2, 3, 4, 5, 6],
};

describe('horário de fim de semana da campanha', () => {
  it('sábado e domingo usam a janela própria; dia útil usa a normal', () => {
    expect(getCampaignWindowForDay(base, 6)).toEqual({ startHour: 10, endHour: 14 });
    expect(getCampaignWindowForDay(base, 0)).toEqual({ startHour: 9, endHour: 12 });
    expect(getCampaignWindowForDay(base, 1)).toEqual({ startHour: 8, endHour: 20 });
  });

  it('sem horário de fim de semana, sábado/domingo caem na janela normal', () => {
    const old = { startHour: 8, endHour: 20, allowedDays: [0, 6] };
    expect(getCampaignWindowForDay(old, 6)).toEqual({ startHour: 8, endHour: 20 });
    expect(isWithinCampaignWindow(old, new Date(2026, 11, 26, 9))).toBe(true);
  });

  it('sábado 09h está fora (abre 10h) e 11h está dentro', () => {
    expect(isWithinCampaignWindow(base, new Date(2026, 11, 26, 9))).toBe(false);
    expect(isWithinCampaignWindow(base, new Date(2026, 11, 26, 11))).toBe(true);
    expect(isWithinCampaignWindow(base, new Date(2026, 11, 26, 15))).toBe(false);
  });

  it('domingo 13h está fora mesmo com janela normal até 20h', () => {
    expect(isWithinCampaignWindow(base, new Date(2026, 11, 27, 13))).toBe(false);
    expect(isWithinCampaignWindow(base, new Date(2026, 11, 27, 10))).toBe(true);
  });

  it('próxima abertura: sábado depois do fim vai pra domingo 09h', () => {
    const next = nextCampaignWindowStart(base, new Date(2026, 11, 26, 15, 30));
    expect(next.getDay()).toBe(0);
    expect(next.getHours()).toBe(9);
  });

  it('próxima abertura: domingo depois do fim vai pra segunda 08h', () => {
    const next = nextCampaignWindowStart(base, new Date(2026, 11, 27, 13));
    expect(next.getDay()).toBe(1);
    expect(next.getHours()).toBe(8);
  });

  it('próxima abertura: sábado cedo abre no mesmo sábado 10h', () => {
    const next = nextCampaignWindowStart(base, new Date(2026, 11, 26, 7));
    expect(next.getDay()).toBe(6);
    expect(next.getHours()).toBe(10);
  });

  it('dia desmarcado continua bloqueado mesmo dentro do horário', () => {
    const noSunday = { ...base, allowedDays: [1, 2, 3, 4, 5, 6] };
    expect(isWithinCampaignWindow(noSunday, new Date(2026, 11, 27, 10))).toBe(false);
    const next = nextCampaignWindowStart(noSunday, new Date(2026, 11, 26, 15));
    expect(next.getDay()).toBe(1);
    expect(next.getHours()).toBe(8);
  });
});
