import { describe, it, expect, vi } from 'vitest';
import {
  parseGoReceiptState,
  extractReceiptMessageIds,
  mapBaileysAckStatus,
  shouldAdvanceStatus,
} from '../message-status';

vi.mock('../redis', () => {
  return {
    redisConnection: {
      get: vi.fn().mockResolvedValue(null),
      set: vi.fn(),
      exists: vi.fn().mockResolvedValue(0),
      del: vi.fn(),
    },
  };
});

describe('parseGoReceiptState (Receipt da Evolution Go)', () => {
  it('Delivered e estado vazio (whatsmeow) viram DELIVERED', () => {
    expect(parseGoReceiptState('Delivered')).toBe('DELIVERED');
    expect(parseGoReceiptState('')).toBe('DELIVERED');
    expect(parseGoReceiptState(undefined)).toBe('DELIVERED');
  });

  it('Read, ReadSelf e Played viram READ', () => {
    expect(parseGoReceiptState('Read')).toBe('READ');
    expect(parseGoReceiptState('ReadSelf')).toBe('READ');
    expect(parseGoReceiptState('read-self')).toBe('READ');
    expect(parseGoReceiptState('Played')).toBe('READ');
  });

  it('estados sem confirmação retornam null', () => {
    expect(parseGoReceiptState('Sent')).toBeNull();
    expect(parseGoReceiptState('Pending')).toBeNull();
  });
});

describe('extractReceiptMessageIds', () => {
  it('lê MessageIDs[] (formato principal da Go)', () => {
    expect(extractReceiptMessageIds({ MessageIDs: ['A1', 'B2'] })).toEqual(['A1', 'B2']);
  });

  it('tolera variações de formato', () => {
    expect(extractReceiptMessageIds({ messageIds: ['X'] })).toEqual(['X']);
    expect(extractReceiptMessageIds({ MessageID: 'Y' })).toEqual(['Y']);
    expect(extractReceiptMessageIds({ messageId: 'Z' })).toEqual(['Z']);
    expect(extractReceiptMessageIds({})).toEqual([]);
    expect(extractReceiptMessageIds(null)).toEqual([]);
  });

  it('descarta IDs vazios ou não-string', () => {
    expect(extractReceiptMessageIds({ MessageIDs: ['A', '', 42, null] })).toEqual(['A']);
  });
});

describe('mapBaileysAckStatus (MESSAGES_UPDATE)', () => {
  it('3/DELIVERY_ACK é entregue — não lido', () => {
    expect(mapBaileysAckStatus(3)).toBe('DELIVERED');
    expect(mapBaileysAckStatus('DELIVERY_ACK')).toBe('DELIVERED');
    expect(mapBaileysAckStatus('DELIVERED')).toBe('DELIVERED');
  });

  it('4/5/READ/PLAYED é lido', () => {
    expect(mapBaileysAckStatus(4)).toBe('READ');
    expect(mapBaileysAckStatus(5)).toBe('READ');
    expect(mapBaileysAckStatus('READ')).toBe('READ');
    expect(mapBaileysAckStatus('PLAYED')).toBe('READ');
  });

  it('2/SERVER_ACK segue SENT (null) e 0/ERROR é falha', () => {
    expect(mapBaileysAckStatus(2)).toBeNull();
    expect(mapBaileysAckStatus('SERVER_ACK')).toBeNull();
    expect(mapBaileysAckStatus(0)).toBe('FAILED');
    expect(mapBaileysAckStatus('ERROR')).toBe('FAILED');
    expect(mapBaileysAckStatus(undefined)).toBeNull();
  });
});

describe('shouldAdvanceStatus (nunca regride)', () => {
  it('avança na ordem PENDING < SENT < DELIVERED < READ', () => {
    expect(shouldAdvanceStatus('SENT', 'DELIVERED')).toBe(true);
    expect(shouldAdvanceStatus('DELIVERED', 'READ')).toBe(true);
    expect(shouldAdvanceStatus('SENT', 'READ')).toBe(true);
  });

  it('não regride status mais avançado', () => {
    expect(shouldAdvanceStatus('READ', 'DELIVERED')).toBe(false);
    expect(shouldAdvanceStatus('DELIVERED', 'DELIVERED')).toBe(false);
  });

  it('FAILED é terminal; falha só sai de PENDING/SENT', () => {
    expect(shouldAdvanceStatus('FAILED', 'READ')).toBe(false);
    expect(shouldAdvanceStatus('SENT', 'FAILED')).toBe(true);
    expect(shouldAdvanceStatus('DELIVERED', 'FAILED')).toBe(false);
    expect(shouldAdvanceStatus('READ', 'FAILED')).toBe(false);
  });
});

describe('extractSentMessageId (messageId salvo no envio)', () => {
  it('extrai o ID da resposta da Evolution Go e do Node', async () => {
    process.env.EVOLUTION_API_KEY = process.env.EVOLUTION_API_KEY || 'test-key';
    const { extractSentMessageId } = await import('../evolution');

    // Evolution Go (whatsmeow): { data: { Info: { ID } } }
    expect(extractSentMessageId({ data: { Info: { ID: 'GO-ID-1' } } })).toBe('GO-ID-1');
    expect(extractSentMessageId({ Info: { ID: 'GO-ID-2' } })).toBe('GO-ID-2');
    expect(extractSentMessageId([{ data: { Info: { ID: 'GO-ID-3' } } }])).toBe('GO-ID-3');

    // Evolution Node (Baileys): { key: { id } }
    expect(extractSentMessageId({ key: { id: 'NODE-ID-1' } })).toBe('NODE-ID-1');

    // Sem ID em lugar nenhum → null (o log fica sem messageId)
    expect(extractSentMessageId({})).toBeNull();
    expect(extractSentMessageId(null)).toBeNull();
  });
});
