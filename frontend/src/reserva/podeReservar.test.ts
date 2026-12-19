import { describe, expect, it } from 'vitest';
import type { HorarioSemana, PontoApoio } from '../dados/pontos';
import { motivoNaoReserva, podeReservar } from './podeReservar';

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
  rua: null,
  numero: null,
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

  it('usa o fuso de São Paulo: quinta 18h20 em SP (21h20 UTC) aceita; 19h00 já fechado', () => {
    expect(podeReservar(ponto(DIA_UTIL, 2), new Date('2026-12-17T21:20:00Z'))).toBe(true);
    expect(podeReservar(ponto(DIA_UTIL, 2), new Date('2026-12-17T22:00:00Z'))).toBe(false);
  });
});

describe('podeReservar: fecha em breve (decisão da usuária, 18/12)', () => {
  it('com 30 min ou mais até fechar aceita; com menos recusa como "fecha-em-breve" (segundos, igual à API)', () => {
    // UBS fecha às 19h (DIA_UTIL).
    expect(motivoNaoReserva(ponto(DIA_UTIL, 3), sp('2026-12-17T18:29'))).toBeNull();
    expect(motivoNaoReserva(ponto(DIA_UTIL, 3), sp('2026-12-17T18:30'))).toBeNull();
    expect(motivoNaoReserva(ponto(DIA_UTIL, 3), new Date('2026-12-17T18:30:01-03:00'))).toBe('fecha-em-breve');
    expect(motivoNaoReserva(ponto(DIA_UTIL, 3), sp('2026-12-17T18:58'))).toBe('fecha-em-breve');
    expect(podeReservar(ponto(DIA_UTIL, 3), sp('2026-12-17T18:45'))).toBe(false);
    expect(motivoNaoReserva(ponto(DIA_UTIL, 3), sp('2026-12-17T19:00'))).toBe('fechado');
  });

  describe('virada do dia (igual a api/src/Horario.php)', () => {
    // 2026-12-18 é sexta; 2026-12-19, sábado; 2026-12-20, domingo.
    const SEX_24H_SAB_FECHADO: HorarioSemana = { segunda_a_sexta: { abre: '00:00', fecha: '23:59' }, sabado: null, domingo: null };
    const SEX_24H_SAB_ABRE_TARDE: HorarioSemana = { segunda_a_sexta: { abre: '00:00', fecha: '23:59' }, sabado: { abre: '08:00', fecha: '12:00' }, domingo: null };
    const SEX_24H_SAB_ATE_0010: HorarioSemana = { segunda_a_sexta: { abre: '00:00', fecha: '23:59' }, sabado: { abre: '00:00', fecha: '00:10' }, domingo: null };
    const NOITE_ATE_MEIA_NOITE: HorarioSemana = { segunda_a_sexta: { abre: '18:00', fecha: '23:59' }, sabado: { abre: '00:00', fecha: '23:59' }, domingo: null };

    it('24 h na sexta com o sábado fechado recusa a partir de 23:30:01', () => {
      expect(motivoNaoReserva(ponto(SEX_24H_SAB_FECHADO, 3), new Date('2026-12-18T23:30:00-03:00'))).toBeNull();
      expect(motivoNaoReserva(ponto(SEX_24H_SAB_FECHADO, 3), new Date('2026-12-18T23:30:01-03:00'))).toBe('fecha-em-breve');
      expect(motivoNaoReserva(ponto(SEX_24H_SAB_FECHADO, 3), new Date('2026-12-18T23:59:59-03:00'))).toBe('fecha-em-breve');
    });

    it('24 h seguido de 24 h nunca recusa', () => {
      for (const hora of ['23:30:01', '23:45:00', '23:59:59']) {
        expect(motivoNaoReserva(ponto(H24, 3), new Date(`2026-12-18T${hora}-03:00`))).toBeNull();
        expect(motivoNaoReserva(ponto(H24, 3), new Date(`2026-12-20T${hora}-03:00`))).toBeNull();
      }
    });

    it('dia seguinte que não abre às 00:00 não emenda', () => {
      expect(motivoNaoReserva(ponto(SEX_24H_SAB_ABRE_TARDE, 3), new Date('2026-12-18T23:45:00-03:00'))).toBe('fecha-em-breve');
    });

    it('soma o fechamento do dia seguinte e para quando ele não é 23:59', () => {
      // 23:45 de sexta: 15 min + 10 min de sábado = 25 min < 30.
      expect(motivoNaoReserva(ponto(SEX_24H_SAB_ATE_0010, 3), new Date('2026-12-18T23:45:00-03:00'))).toBe('fecha-em-breve');
      // 23:40: 20 + 10 = 30, aceita.
      expect(motivoNaoReserva(ponto(SEX_24H_SAB_ATE_0010, 3), new Date('2026-12-18T23:40:00-03:00'))).toBeNull();
    });

    it('vale também para quem não é 24 h mas fecha às 23:59 e o dia seguinte abre às 00:00', () => {
      expect(motivoNaoReserva(ponto(NOITE_ATE_MEIA_NOITE, 3), new Date('2026-12-18T23:50:00-03:00'))).toBeNull();
    });
  });

  it('ponto 24 h não entra na regra (nem perto da meia-noite)', () => {
    expect(motivoNaoReserva(ponto(H24, 1), sp('2026-12-17T23:50'))).toBeNull();
  });

  it('falta de kit vem antes do horário', () => {
    expect(motivoNaoReserva(ponto(DIA_UTIL, 0), sp('2026-12-17T18:45'))).toBe('sem-kits');
    expect(motivoNaoReserva(ponto(DIA_UTIL, null), sp('2026-12-17T18:45'))).toBe('nao-informado');
  });

  it('aceita_reserva: false da API (teto por ponto) recusa mesmo aberto e com kits', () => {
    expect(motivoNaoReserva({ ...ponto(DIA_UTIL, 3), aceitaReserva: false }, sp('2026-12-17T10:00'))).toBe('sem-kits');
    expect(podeReservar({ ...ponto(DIA_UTIL, 3), aceitaReserva: true }, sp('2026-12-17T10:00'))).toBe(true);
  });
});
