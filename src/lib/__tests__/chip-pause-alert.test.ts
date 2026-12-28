import { describe, expect, it } from 'vitest';
import { buildChipPauseAlertMessage } from '../chip-pause-alert';

describe('buildChipPauseAlertMessage', () => {
  it('alerta pausa por segurança (ex.: marcela 10 sem resposta)', () => {
    const msg = buildChipPauseAlertMessage({
      instanceName: 'marcela',
      unreplied: { count: 10, limit: 10 },
    });
    expect(msg).toContain('Chip pausado: marcela');
    expect(msg).toContain('Pausado por segurança');
    expect(msg).toContain('10 mensagens consecutivas sem nenhuma resposta');
  });

  it('alerta limite de disparos do dia', () => {
    const msg = buildChipPauseAlertMessage({
      instanceName: 'marcela',
      dailyLimit: { count: 35, limit: 35, campaign: true },
    });
    expect(msg).toContain('35/35 disparos de campanha hoje');
  });

  it('junta os dois motivos numa mensagem só (sem spam duplicado)', () => {
    const msg = buildChipPauseAlertMessage({
      instanceName: 'marcela',
      unreplied: { count: 10, limit: 10 },
      dailyLimit: { count: 35, limit: 35, campaign: true },
    });
    expect(msg?.match(/Chip pausado/g)).toHaveLength(1);
    expect(msg).toContain('Pausado por segurança');
    expect(msg).toContain('disparos de campanha');
  });

  it('sem motivo, não alerta', () => {
    expect(buildChipPauseAlertMessage({ instanceName: 'marcela' })).toBeNull();
  });
});
