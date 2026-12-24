import { describe, expect, it } from 'vitest';
import { shouldScheduleTrialDownloadFollowup } from '../template-followup-intent';

const matchActions = (text: string) => [
  ...text.matchAll(/\[\[SIGMA_ACTION:([A-Z_]+)(?::([^\]]+))?\]\]/gi),
];

describe('shouldScheduleTrialDownloadFollowup', () => {
  it('agenda quando a IA envia abertura com Zuxo Player ou orienta baixar o app', () => {
    expect(
      shouldScheduleTrialDownloadFollowup({
        actions: matchActions('[[SIGMA_ACTION:SEND_MEDIA:welcome]]'),
        clientText: 'Olá! Quero testar os canais da Cine On.',
        replyText:
          '📺 Você já conhece o Zuxo Player? Basta baixar e me avisar!',
      })
    ).toBe(true);

    expect(
      shouldScheduleTrialDownloadFollowup({
        actions: [],
        clientText: 'Se tiver eu vou baixar',
        replyText:
          'Tem sim 😊 Pode baixar o Zuxo Player e me avisar quando terminar, que libero seu teste grátis',
      })
    ).toBe(true);

    expect(
      shouldScheduleTrialDownloadFollowup({
        actions: [],
        clientText: 'Quero teste',
        replyText: 'Em qual aparelho você vai assistir?',
      })
    ).toBe(true);
  });

  it('não agenda quando gerou teste, chamou humano ou foi conversa encerrada/genérica', () => {
    expect(
      shouldScheduleTrialDownloadFollowup({
        actions: matchActions('[[SIGMA_ACTION:CREATE_TRIAL:zuxo]]'),
        clientText: 'Baixei',
        replyText: 'Perfeito! Já vou liberar seu teste grátis pelo Zuxo Player',
      })
    ).toBe(false);

    expect(
      shouldScheduleTrialDownloadFollowup({
        actions: matchActions('[[SIGMA_ACTION:HUMAN_HANDOFF:Roku TV]]'),
        clientText: '👍',
        replyText: 'Combinado 😊 O atendente vai te chamar por aqui!',
      })
    ).toBe(false);

    expect(
      shouldScheduleTrialDownloadFollowup({
        actions: [],
        clientText: 'Obrigado',
        replyText: 'Por nada! Qualquer dúvida é só chamar 😊',
      })
    ).toBe(false);
  });
});
