import { describe, it, expect } from 'vitest';
import {
  decideOwnerAlert,
  resolveOwnerAlertPhone,
  resolveOwnerAlertPhoneChain,
  buildOwnerAlertMessage,
  OWNER_ALERT_REPLY_PREVIEW_LIMIT,
} from '../owner-alert';

const baseInput = {
  hasPriorReply: false,
  contactPhone: '5516987654321',
  ownerPhone: '5516994201706',
  receivingInstanceName: 'chip-diogo',
  instances: [
    { name: 'chip-diogo', isOfficial: false },
    { name: 'chip-oficial', isOfficial: true },
  ],
};

describe('decideOwnerAlert', () => {
  it('primeira resposta com telefone configurado alerta pela instância oficial', () => {
    const decision = decideOwnerAlert(baseInput);
    expect(decision).toEqual({
      shouldAlert: true,
      ownerPhone: '5516994201706',
      senderInstanceName: 'chip-oficial',
    });
  });

  it('sem instância oficial marcada, envia pela instância que recebeu a resposta', () => {
    const decision = decideOwnerAlert({
      ...baseInput,
      instances: [
        { name: 'chip-diogo', isOfficial: false },
        { name: 'chip-alan', isOfficial: false },
      ],
    });
    expect(decision).toEqual({
      shouldAlert: true,
      ownerPhone: '5516994201706',
      senderInstanceName: 'chip-diogo',
    });
  });

  it('sem nenhuma instância listada, cai para a receptora', () => {
    const decision = decideOwnerAlert({ ...baseInput, instances: [] });
    expect(decision.shouldAlert).toBe(true);
    if (decision.shouldAlert) {
      expect(decision.senderInstanceName).toBe('chip-diogo');
    }
  });

  it('segunda resposta do mesmo contato na mesma campanha NÃO alerta de novo', () => {
    const decision = decideOwnerAlert({ ...baseInput, hasPriorReply: true });
    expect(decision).toEqual({ shouldAlert: false, reason: 'not-first-reply' });
  });

  it('sem telefone do dono configurado, não alerta', () => {
    const decision = decideOwnerAlert({ ...baseInput, ownerPhone: null });
    expect(decision).toEqual({ shouldAlert: false, reason: 'no-owner-phone' });
  });

  it('quem respondeu é o próprio dono: não alerta', () => {
    const decision = decideOwnerAlert({ ...baseInput, contactPhone: '5516994201706' });
    expect(decision).toEqual({ shouldAlert: false, reason: 'owner-is-sender' });
  });

  it('dono sem o 9º dígito também é reconhecido como remetente', () => {
    const decision = decideOwnerAlert({ ...baseInput, contactPhone: '551694201706' });
    expect(decision).toEqual({ shouldAlert: false, reason: 'owner-is-sender' });
  });
});

describe('resolveOwnerAlertPhone', () => {
  it('usa o telefone da config da empresa quando preenchido', () => {
    expect(resolveOwnerAlertPhone('+55 (16) 99420-1706', '5516000000000')).toBe('5516994201706');
  });

  it('cai para a variável de ambiente quando a config está vazia', () => {
    expect(resolveOwnerAlertPhone('', '5516994201706')).toBe('5516994201706');
    expect(resolveOwnerAlertPhone(null, '5516994201706')).toBe('5516994201706');
    expect(resolveOwnerAlertPhone(undefined, '5516994201706')).toBe('5516994201706');
  });

  it('sem config e sem env, retorna null', () => {
    expect(resolveOwnerAlertPhone(null, null)).toBeNull();
    expect(resolveOwnerAlertPhone('', '')).toBeNull();
    expect(resolveOwnerAlertPhone('abc', undefined)).toBeNull();
  });
});

describe('resolveOwnerAlertPhoneChain', () => {
  it('o cadastro da empresa vence a config do chatbot e a env', () => {
    expect(
      resolveOwnerAlertPhoneChain(['+55 (16) 99420-1706', '5516111111111'], '5516222222222')
    ).toBe('5516994201706');
  });

  it('sem número no cadastro da empresa, usa a config do chatbot', () => {
    expect(resolveOwnerAlertPhoneChain([null, '5516994201706'], '5516000000000')).toBe(
      '5516994201706'
    );
    expect(resolveOwnerAlertPhoneChain(['', '5516994201706'], null)).toBe('5516994201706');
  });

  it('candidato inválido (curto demais) é pulado para o próximo da cadeia', () => {
    expect(resolveOwnerAlertPhoneChain(['123', '5516994201706'], null)).toBe('5516994201706');
  });

  it('sem nenhum candidato válido, cai para a variável de ambiente', () => {
    expect(resolveOwnerAlertPhoneChain([null, undefined], '5516994201706')).toBe('5516994201706');
    expect(resolveOwnerAlertPhoneChain([], '5516994201706')).toBe('5516994201706');
  });

  it('sem candidatos e sem env, retorna null', () => {
    expect(resolveOwnerAlertPhoneChain([null, ''], null)).toBeNull();
    expect(resolveOwnerAlertPhoneChain([], undefined)).toBeNull();
  });
});

describe('buildOwnerAlertMessage', () => {
  it('monta o texto com contato, campanha, resposta e chip receptor', () => {
    const text = buildOwnerAlertMessage({
      contactName: 'Helo',
      contactPhone: '5513991215698',
      campaignName: 'CineON Dezembro',
      replyText: 'Quero saber mais',
      receivingInstanceName: 'chip-diogo',
    });
    expect(text).toContain('🔔 *Nova resposta de campanha*');
    expect(text).toContain('👤 Helo (5513991215698)');
    expect(text).toContain('📣 Campanha: CineON Dezembro');
    expect(text).toContain('💬 "Quero saber mais"');
    expect(text).toContain('Recebida no chip: chip-diogo');
    expect(text).toContain('Quer assumir essa conversa ou deixo o agente seguir?');
  });

  it('sem nome do contato, mostra só o telefone', () => {
    const text = buildOwnerAlertMessage({
      contactName: null,
      contactPhone: '5513991215698',
      campaignName: 'Campanha X',
      replyText: 'oi',
      receivingInstanceName: 'chip-1',
    });
    expect(text).toContain('👤 5513991215698');
  });

  it('trunca a resposta em ~300 caracteres', () => {
    const longReply = 'a'.repeat(OWNER_ALERT_REPLY_PREVIEW_LIMIT + 100);
    const text = buildOwnerAlertMessage({
      contactName: 'Cliente',
      contactPhone: '5513000000000',
      campaignName: 'Campanha X',
      replyText: longReply,
      receivingInstanceName: 'chip-1',
    });
    expect(text).toContain(`${'a'.repeat(OWNER_ALERT_REPLY_PREVIEW_LIMIT)}…`);
    expect(text).not.toContain('a'.repeat(OWNER_ALERT_REPLY_PREVIEW_LIMIT + 1));
  });
});
