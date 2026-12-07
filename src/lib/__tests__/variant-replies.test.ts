import { describe, it, expect } from 'vitest';
import {
  collectVariantReplies,
  samePhone,
  RepliedLogRow,
  InboundMessageRow,
} from '../variant-replies';
import { aggregateVariantStats, LEGACY_VARIANT_LABEL } from '../variant-stats';

const SENT = new Date('2026-12-05T12:00:00Z');
const REPLIED = new Date('2026-12-05T14:00:00Z');
const sec = (d: Date) => Math.floor(d.getTime() / 1000);

function log(partial: Partial<RepliedLogRow>): RepliedLogRow {
  return {
    variantText: 'Olá {{nome}}!',
    sentAt: SENT,
    repliedAt: REPLIED,
    contactName: 'Maria',
    contactPhone: '5516988887777',
    ...partial,
  };
}

function msg(partial: Partial<InboundMessageRow>): InboundMessageRow {
  return {
    phone: '5516988887777',
    remoteJid: '5516988887777@s.whatsapp.net',
    body: 'Tenho interesse!',
    timestamp: sec(REPLIED) - 5,
    ...partial,
  };
}

describe('collectVariantReplies', () => {
  it('lista o texto certo de cada variação, casando por phone e por remoteJid', () => {
    const groups = collectVariantReplies(
      [
        log({
          variantText: 'A',
          contactName: 'Maria',
          contactPhone: '5516988887777',
        }),
        log({
          variantText: 'B',
          contactName: 'João',
          contactPhone: '5511977776666',
          repliedAt: new Date('2026-12-05T15:00:00Z'),
        }),
      ],
      [
        msg({ body: 'Quero conhecer sim!' }),
        msg({
          phone: null, // casamento só pelo JID
          remoteJid: '5511977776666@s.whatsapp.net',
          body: 'Não tenho interesse, obrigado',
          timestamp: sec(new Date('2026-12-05T15:00:00Z')) - 3,
        }),
      ]
    );

    expect(groups).toHaveLength(2);
    const a = groups.find((g) => g.variantText === 'A');
    expect(a).toBeDefined();
    if (!a) throw new Error('Expected group A');
    expect(a.replies).toHaveLength(1);
    expect(a.replies[0].contactName).toBe('Maria');
    expect(a.replies[0].text).toBe('Quero conhecer sim!');

    const b = groups.find((g) => g.variantText === 'B');
    expect(b).toBeDefined();
    if (!b) throw new Error('Expected group B');
    expect(b.replies).toHaveLength(1);
    expect(b.replies[0].text).toBe('Não tenho interesse, obrigado');
  });

  it('sem logs respondidos, não lista nada', () => {
    expect(collectVariantReplies([], [msg({})])).toEqual([]);
  });

  it('resposta sem texto no histórico local degrada com text null, sem perder o item', () => {
    const groups = collectVariantReplies(
      [log({})],
      // Nenhuma mensagem daquele contato no histórico local
      [
        msg({
          phone: '5511000000000',
          remoteJid: '5511000000000@s.whatsapp.net',
          body: 'de outro contato',
        }),
      ]
    );
    expect(groups).toHaveLength(1);
    expect(groups[0].replies).toHaveLength(1);
    expect(groups[0].replies[0].text).toBeNull();
    expect(groups[0].replies[0].phone).toBe('5516988887777');
  });

  it('ordena as respostas da mais recente para a mais antiga', () => {
    const groups = collectVariantReplies(
      [
        log({
          contactName: 'Antigo',
          contactPhone: '5516111111111',
          repliedAt: new Date('2026-12-05T13:00:00Z'),
        }),
        log({
          contactName: 'Recente',
          contactPhone: '5516222222222',
          repliedAt: new Date('2026-12-05T16:00:00Z'),
        }),
      ],
      []
    );
    expect(groups[0].replies.map((r) => r.contactName)).toEqual([
      'Recente',
      'Antigo',
    ]);
  });

  it('escolhe a mensagem mais próxima do repliedAt e ignora fora da janela', () => {
    const groups = collectVariantReplies(
      [log({})],
      [
        // Mensagem antiga do contato (antes da atribuição): não é a resposta
        msg({ body: 'mensagem antiga', timestamp: sec(REPLIED) - 1800 }),
        // A resposta de fato: segundos antes do repliedAt
        msg({ body: 'resposta certa', timestamp: sec(REPLIED) - 8 }),
        // Depois da janela de tolerância: não conta
        msg({ body: 'tarde demais', timestamp: sec(REPLIED) + 3600 }),
        // Antes do envio: não conta
        msg({ body: 'antes do envio', timestamp: sec(SENT) - 3600 }),
      ]
    );
    expect(groups[0].replies[0].text).toBe('resposta certa');
  });

  it('tolera telefone sem o 9º dígito no casamento', () => {
    const groups = collectVariantReplies(
      [log({ contactPhone: '5516988887777' })],
      [
        msg({
          phone: '551688887777',
          remoteJid: '551688887777@s.whatsapp.net',
          body: 'oi!',
        }),
      ]
    );
    expect(groups[0].replies[0].text).toBe('oi!');
  });

  it('agrupa envios legados (sem variantText) sob o rótulo legado', () => {
    const groups = collectVariantReplies(
      [log({ variantText: null })],
      [msg({})]
    );
    expect(groups).toHaveLength(1);
    expect(groups[0].variantText).toBe(LEGACY_VARIANT_LABEL);
    expect(groups[0].legacy).toBe(true);
    expect(groups[0].replies[0].text).toBe('Tenho interesse!');
  });

  it('a contagem por grupo bate com o contador de respostas do aggregateVariantStats', () => {
    const rows = [
      {
        variantText: 'A',
        status: 'SENT',
        sentAt: SENT,
        deliveredAt: null,
        readAt: null,
        repliedAt: REPLIED,
      },
      {
        variantText: 'A',
        status: 'SENT',
        sentAt: SENT,
        deliveredAt: null,
        readAt: null,
        repliedAt: REPLIED,
      },
      {
        variantText: 'A',
        status: 'SENT',
        sentAt: SENT,
        deliveredAt: null,
        readAt: null,
        repliedAt: null,
      },
      {
        variantText: 'B',
        status: 'SENT',
        sentAt: SENT,
        deliveredAt: null,
        readAt: null,
        repliedAt: REPLIED,
      },
    ];
    const stats = aggregateVariantStats(rows);
    const groups = collectVariantReplies(
      [
        log({ variantText: 'A' }),
        log({ variantText: 'A', contactPhone: '5516333333333' }),
        log({ variantText: 'B', contactPhone: '5516444444444' }),
      ],
      []
    );
    for (const s of stats) {
      const g = groups.find((x) => x.variantText === s.variantText);
      expect(g?.replies.length ?? 0).toBe(s.replies);
    }
  });
});

describe('samePhone', () => {
  it('igualdade simples e com formatação', () => {
    expect(samePhone('5516988887777', '5516988887777')).toBe(true);
    expect(samePhone('+55 16 98888-7777', '5516988887777')).toBe(true);
    expect(samePhone('5516988887777', '5511977776666')).toBe(false);
    expect(samePhone('', '5516988887777')).toBe(false);
  });
});
