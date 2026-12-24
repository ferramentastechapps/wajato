import { describe, expect, it } from 'vitest';
import {
  inferAlertType,
  sortProtectionAlerts,
  type NamedAlert,
} from '../alert-modal-helpers';

function makeAlert(overrides: Partial<NamedAlert>): NamedAlert {
  return {
    chipName: 'chip',
    instanceName: 'chip',
    message: 'Alerta',
    severity: 'MEDIUM',
    ...overrides,
  };
}

describe('alert-modal-helpers', () => {
  it('infere DAILY_LIMIT_REACHED a partir da mensagem quando type não está definido', () => {
    expect(
      inferAlertType({
        message:
          'Pausado por disparos do dia: atingiu 33/33 disparos de campanha hoje.',
        severity: 'HIGH',
      })
    ).toBe('DAILY_LIMIT_REACHED');
  });

  it('ordena notificações da mais recente para a mais antiga, mantendo alertas sem horário depois', () => {
    const alerts: NamedAlert[] = [
      makeAlert({
        chipName: 'alpha',
        type: 'COLD_CHIP',
        severity: 'LOW',
      }),
      makeAlert({
        chipName: 'diogo',
        type: 'UNREPLIED_BLOCK',
        severity: 'HIGH',
        pausedAt: '2026-12-24T21:10:00.000Z',
        triggeredAt: '2026-12-24T21:10:00.000Z',
      }),
      makeAlert({
        chipName: 'caio',
        type: 'DAILY_LIMIT_REACHED',
        severity: 'HIGH',
        pausedAt: '2026-12-24T22:31:00.000Z',
        triggeredAt: '2026-12-24T22:31:00.000Z',
      }),
      makeAlert({
        chipName: 'bruno',
        type: 'NO_PROXY',
        severity: 'HIGH',
      }),
      makeAlert({
        chipName: 'eva',
        type: 'HOURLY_LIMIT_NEAR',
        severity: 'MEDIUM',
        triggeredAt: '2026-12-24T22:45:00.000Z',
      }),
    ];

    const sorted = sortProtectionAlerts(alerts);
    expect(sorted.map((a) => a.chipName)).toEqual([
      'eva', // 22:45
      'caio', // 22:31
      'diogo', // 21:10
      'bruno', // sem horário, HIGH
      'alpha', // sem horário, LOW
    ]);
  });
});
