import { describe, expect, it } from 'vitest';
import type { HorarioSemana, PontoApoio } from '../dados/pontos';
import { podeReservar } from './podeReservar';

const DIA_UTIL: HorarioSemana = {
  segunda_a_sexta: { abre: '07:00', fecha: '19:00' },
  sabado: { abre: '08:00', fecha: '12:00' },
  domingo: null,
};
const H24: HorarioSemana = {
  segunda_a_sexta: { abre: '00:00', fecha: '23:59' },
  sabado: { abre: '00:00', fecha: '23:59' },
  domingo: { abre: '00:00', fecha: '23:59' },
};

const ponto = (horario: HorarioSemana, kitsDisponiveis: number | null): PontoApoio => ({
  id: '99',
  nome: 'Ponto de teste',
  bairro: 'Centro',
  cidade: 'Porto Lilás',
  horario,
  kitsDisponiveis,
  banheiro: { possui: null, recursos: null },
});

/** Hora local de São Paulo (−03:00). 17/12/2026 é quinta; 20/12/2026 é domingo. */
const sp = (dataHora: string) => new Date(`${dataHora}:00-03:00`);

describe('podeReservar: ponto fechado não aceita reserva', () => {
  it('aberto agora e com kits: aceita', () => {
    expect(podeReservar(ponto(DIA_UTIL, 3), sp('2026-12-17T10:00'))).toBe(true);
  });

  it('fechado agora (depois do horário), mesmo com kits: recusa', () => {
    expect(podeReservar(ponto(DIA_UTIL, 3), sp('2026-12-17T19:30'))).toBe(false);
  });

  it('fechado o dia todo (domingo sem horário), mesmo com kits: recusa', () => {
    expect(podeReservar(ponto(DIA_UTIL, 3), sp('2026-12-20T12:00'))).toBe(false);
  });

  it('aberto, mas sem kits (0): recusa', () => {
    expect(podeReservar(ponto(DIA_UTIL, 0), sp('2026-12-17T10:00'))).toBe(false);
  });

  it('aberto, mas kits não informados (null): recusa, "não informado" nunca é disponível', () => {
    expect(podeReservar(ponto(DIA_UTIL, null), sp('2026-12-17T10:00'))).toBe(false);
  });

  it('ponto 24 horas com kits: aceita de madrugada e no domingo', () => {
    expect(podeReservar(ponto(H24, 1), sp('2026-12-17T03:00'))).toBe(true);
    expect(podeReservar(ponto(H24, 1), sp('2026-12-20T23:30'))).toBe(true);
  });

  it('usa o fuso de São Paulo: quinta 18h50 em SP (21h50 UTC) ainda aberto; 19h00 já fechado', () => {
    expect(podeReservar(ponto(DIA_UTIL, 2), new Date('2026-12-17T21:50:00Z'))).toBe(true);
    expect(podeReservar(ponto(DIA_UTIL, 2), new Date('2026-12-17T22:00:00Z'))).toBe(false);
  });
});
