import { describe, expect, it } from 'vitest';
import {
  filterGlobalSearchDestinations,
  isGlobalSearchShortcut,
  normalizeSearchText,
} from '../global-search';

describe('busca global (Ctrl+K)', () => {
  it('sem texto lista todas as telas do menu', () => {
    expect(filterGlobalSearchDestinations('').length).toBeGreaterThanOrEqual(15);
    expect(filterGlobalSearchDestinations('  ').length).toBe(
      filterGlobalSearchDestinations('').length
    );
  });

  it('acha tela ignorando acento e caixa', () => {
    expect(normalizeSearchText('Conexões')).toBe('conexoes');
    expect(
      filterGlobalSearchDestinations('conexoes').map((d) => d.href)
    ).toContain('/connections');
    expect(
      filterGlobalSearchDestinations('AQUECIMENTO').map((d) => d.href)
    ).toContain('/warmup');
  });

  it('acha por palavra-chave (chip -> Conexões, disparo -> Campanhas)', () => {
    expect(
      filterGlobalSearchDestinations('chips').map((d) => d.href)
    ).toContain('/connections');
    expect(
      filterGlobalSearchDestinations('disparos').map((d) => d.href)
    ).toContain('/campaigns');
  });

  it('texto sem resultado devolve lista vazia (empty state na tela)', () => {
    expect(filterGlobalSearchDestinations('xyzzy-inexistente')).toEqual([]);
  });

  it('atalho é Ctrl+K ou Cmd+K, nunca K sozinho digitando', () => {
    expect(isGlobalSearchShortcut({ key: 'k', ctrlKey: true })).toBe(true);
    expect(isGlobalSearchShortcut({ key: 'K', metaKey: true })).toBe(true);
    expect(isGlobalSearchShortcut({ key: 'k' })).toBe(false);
    expect(isGlobalSearchShortcut({ key: 'j', ctrlKey: true })).toBe(false);
  });
});
