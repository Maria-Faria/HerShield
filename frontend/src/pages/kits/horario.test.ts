import { describe, expect, it } from 'vitest';
import type { HorarioSemana } from '../../dados/pontos';
import { formatarHora, relogioSP, situacaoHorario } from './horario';

// Horários do catálogo (America/Sao_Paulo, UTC−3 o ano todo).
const UBS_CENTRAL: HorarioSemana = {
  segunda_a_sexta: { abre: '07:00', fecha: '19:00' },
  sabado: { abre: '08:00', fecha: '12:00' },
  domingo: null,
};
const UBS_TINGA: HorarioSemana = { segunda_a_sexta: { abre: '07:00', fecha: '17:00' }, sabado: null, domingo: null };
const FARMACIA_DO_POVO: HorarioSemana = {
  segunda_a_sexta: { abre: '00:00', fecha: '23:59' },
  sabado: { abre: '00:00', fecha: '23:59' },
  domingo: { abre: '00:00', fecha: '23:59' },
};
const INSTITUTO_FEDERAL: HorarioSemana = {
  segunda_a_sexta: { abre: '07:00', fecha: '23:00' },
  sabado: { abre: '08:00', fecha: '12:00' },
  domingo: null,
};
const ESCOLA: HorarioSemana = { segunda_a_sexta: { abre: '07:00', fecha: '22:30' }, sabado: null, domingo: null };

/** Data a partir da hora local de São Paulo (−03:00). 17/12/2026 é quinta-feira. */
const sp = (dataHora: string) => new Date(`${dataHora}:00-03:00`);

describe('relógio de São Paulo', () => {
  it('usa o fuso America/Sao_Paulo, não o do aparelho nem o UTC', () => {
    // 01:30 UTC de sexta = 22:30 de quinta em São Paulo.
    expect(relogioSP(new Date('2026-12-18T01:30:00Z'))).toEqual({ dia: 4, minutos: 22 * 60 + 30, segundos: 0 });
  });
});

describe('Aberto agora / Fechado agora', () => {
  it('aberto em dia útil mostra a hora de fechar', () => {
    expect(situacaoHorario(UBS_CENTRAL, sp('2026-12-17T10:00'))).toEqual({
      aberto: true,
      destaque: 'Aberto agora',
      detalhe: 'fecha às 19h',
    });
  });

  it('formata minutos: fecha às 22h30', () => {
    expect(situacaoHorario(ESCOLA, sp('2026-12-17T20:00')).detalhe).toBe('fecha às 22h30');
    expect(formatarHora('07:30')).toBe('7h30');
    expect(formatarHora('18:00')).toBe('18h');
  });

  it('antes de abrir: abre hoje', () => {
    expect(situacaoHorario(UBS_CENTRAL, sp('2026-12-17T05:00'))).toEqual({
      aberto: false,
      destaque: 'Fechado agora',
      detalhe: 'abre hoje às 7h',
    });
  });

  it('no horário de fechar já está fechado: abre amanhã', () => {
    expect(situacaoHorario(UBS_CENTRAL, sp('2026-12-17T19:00'))).toMatchObject({
      aberto: false,
      detalhe: 'abre amanhã às 7h',
    });
  });

  it('decide pelo dia de São Paulo mesmo quando em UTC já é o dia seguinte', () => {
    // 22:30 de quinta em SP (sexta 01:30 UTC): Instituto Federal fecha às 23h, está aberto.
    expect(situacaoHorario(INSTITUTO_FEDERAL, new Date('2026-12-18T01:30:00Z'))).toMatchObject({ aberto: true, detalhe: 'fecha às 23h' });
    // 23:00 de quinta em SP: fechado, abre sexta (amanhã).
    expect(situacaoHorario(INSTITUTO_FEDERAL, new Date('2026-12-18T02:00:00Z'))).toMatchObject({
      aberto: false,
      detalhe: 'abre amanhã às 7h',
    });
  });

  it('domingo fechado (null): fechado agora, abre amanhã (segunda)', () => {
    expect(situacaoHorario(UBS_CENTRAL, sp('2026-12-20T12:00'))).toEqual({
      aberto: false,
      destaque: 'Fechado agora',
      detalhe: 'abre amanhã às 7h',
    });
  });

  it('fechado no sábado e no domingo: abre segunda', () => {
    expect(situacaoHorario(UBS_TINGA, sp('2026-12-19T10:00'))).toMatchObject({
      aberto: false,
      detalhe: 'abre segunda às 7h',
    });
  });

  it('ponto 24 h (00:00–23:59) está aberto a qualquer hora, inclusive de madrugada no domingo', () => {
    for (const hora of ['2026-12-20T00:00', '2026-12-20T03:00', '2026-12-20T23:59', '2026-12-17T12:00']) {
      expect(situacaoHorario(FARMACIA_DO_POVO, sp(hora))).toEqual({
        aberto: true,
        destaque: 'Aberto agora',
        detalhe: '24 horas',
      });
    }
  });

  it('nunca abre: fechado sem horário previsto', () => {
    expect(
      situacaoHorario({ segunda_a_sexta: null, sabado: null, domingo: null }, sp('2026-12-17T10:00')),
    ).toMatchObject({ aberto: false, destaque: 'Fechado agora' });
  });
});
