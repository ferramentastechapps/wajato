import { describe, expect, it } from 'vitest';
import { extractReferralCode } from '../referral-code';

describe('extractReferralCode', () => {
  it('extrai código após "link de indicação"', () => {
    expect(extractReferralCode('Vim pelo link de indicação ABC123')).toBe(
      'ABC123'
    );
    expect(extractReferralCode('vim pelo link de indicacao abc-99.')).toBe(
      'abc-99'
    );
    expect(extractReferralCode('Link de indicação: XYZ_789!')).toBe('XYZ_789');
  });

  it('retorna null quando não há código válido', () => {
    expect(extractReferralCode('Olá, tudo bem?')).toBeNull();
    expect(extractReferralCode('Vim pelo link de indicação ')).toBeNull();
    expect(extractReferralCode('')).toBeNull();
    expect(extractReferralCode(null)).toBeNull();
  });
});
