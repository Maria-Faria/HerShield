import { describe, expect, it } from 'vitest';
import { enderecoCompleto, pontosEmCache } from './pontos';

describe('enderecoCompleto (D19, alterada em 18/12)', () => {
  it('junta rua, número, bairro e cidade numa linha', () => {
    expect(enderecoCompleto({ rua: 'Rua das Violetas', numero: '120', bairro: 'Centro', cidade: 'Porto Lilás' })).toBe(
      'Rua das Violetas, 120, Centro, Porto Lilás',
    );
  });

  it('sem número mostra só a rua; sem rua volta a "{bairro}, {cidade}"', () => {
    expect(enderecoCompleto({ rua: 'Rua A', numero: null, bairro: 'Centro', cidade: 'X' })).toBe('Rua A, Centro, X');
    expect(enderecoCompleto({ rua: null, numero: '10', bairro: 'Centro', cidade: 'X' })).toBe('Centro, X');
  });

  it('todos os pontos do catálogo v1.4 têm rua e número', () => {
    for (const p of pontosEmCache()!) {
      expect(p.rua).toBeTruthy();
      expect(p.numero).toBeTruthy();
    }
  });
});
