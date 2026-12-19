/**
 * Invariantes de estoque na reserva simulada (skill regras-estoque), testadas
 * direto no ReservaProvider, sem tela: disputa pelo último kit, "não
 * informado" nunca disponível, cancelamento e expiração devolvendo o kit, e
 * recuperação depois de erro do serviço. Escrito pelo qa-testes em 18/12.
 */
import { act, cleanup, render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PontoApoio } from '../dados/pontos';
import { ModoDiscretoProvider } from '../discreto/ModoDiscretoContext';
import { TTL_RESERVA_MIN } from '../config/reserva';
import type { ReservaValor } from './contexto';
import { aplicarReservas } from './estoque';
import { ReservaProvider } from './ReservaProvider';
import {
  ErroReserva,
  servicoReserva,
  usarServicoReserva,
  type PedidoReserva,
  type Reserva,
  type ServicoReserva,
} from './servicoReserva';
import { useReserva } from './useReserva';

const AGORA = new Date('2026-12-17T10:00:00-03:00');

// O provider expira a reserva pelo relógio real (Date.now()): fixa o relógio em AGORA.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(AGORA);
});

const ponto = (id: string, kits: number | null): PontoApoio => ({
  id,
  nome: `Ponto ${id}`,
  bairro: 'Centro',
  cidade: 'Teste',
  rua: null,
  numero: null,
  horario: { segunda_a_sexta: { abre: '00:00', fecha: '23:59' }, sabado: null, domingo: null },
  kitsDisponiveis: kits,
  banheiro: { possui: false, recursos: null },
});

/** Renderiza só o provider e devolve um acesso ao valor atual do contexto. */
function montar() {
  const atual: { v: ReservaValor | null } = { v: null };
  function Sonda() {
    atual.v = useReserva();
    return null;
  }
  render(
    <ModoDiscretoProvider inicial={false}>
      <ReservaProvider>
        <Sonda />
      </ReservaProvider>
    </ModoDiscretoProvider>,
  );
  return () => atual.v!;
}

/** Disponível mostrado para um ponto, com as reservas ativas descontadas. */
const disponivel = (p: PontoApoio, ctx: ReservaValor) => aplicarReservas([p], ctx.ativas)[0]!.kitsDisponiveis;

/** Serviço que segura a criação até `liberar()`: força as chamadas a se sobreporem. */
function servicoLento() {
  const local = servicoReserva();
  const pendentes: Array<() => void> = [];
  const chamadas: PedidoReserva[] = [];
  const s: ServicoReserva = {
    criar: (pedido, agora) => {
      chamadas.push(pedido);
      return new Promise<Reserva>((ok, erro) => {
        pendentes.push(() => local.criar(pedido, agora).then(ok, erro));
      });
    },
    cancelar: local.cancelar,
    consultar: local.consultar,
  };
  return { s, chamadas, liberar: () => pendentes.splice(0).forEach((f) => f()) };
}

describe('Reserva simulada: disputa pelo último kit', () => {
  it('10 toques simultâneos no último kit: 1 reserva, 9 recebem a mesma, disponível 0 (nunca negativo)', async () => {
    const ctx = montar();
    const ultimo = ponto('01', 1);
    const lento = servicoLento();
    usarServicoReserva(lento.s);

    let resultados: Awaited<ReturnType<ReservaValor['reservar']>>[] = [];
    await act(async () => {
      const todas = Array.from({ length: 10 }, () => ctx().reservar(ultimo, AGORA));
      lento.liberar();
      resultados = await Promise.all(todas);
    });

    expect(lento.chamadas).toHaveLength(1); // só um pedido chega ao serviço
    expect(resultados.filter((r) => r.tipo === 'criada')).toHaveLength(1);
    expect(resultados.filter((r) => r.tipo === 'ja-existia')).toHaveLength(9);
    expect(ctx().ativas).toEqual({ '01': 1 });
    expect(disponivel(ultimo, ctx())).toBe(0);
  });

  it('repetido 20 vezes, a disputa sempre termina com exatamente 1 reserva', async () => {
    for (let rodada = 0; rodada < 20; rodada++) {
      const ctx = montar();
      const ultimo = ponto('01', 1);
      let criadas = 0;
      await act(async () => {
        const r = await Promise.all([ctx().reservar(ultimo, AGORA), ctx().reservar(ultimo, AGORA)]);
        criadas = r.filter((x) => x.tipo === 'criada').length;
      });
      expect(criadas).toBe(1);
      expect(disponivel(ultimo, ctx())).toBe(0);
      cleanup();
    }
  });

  it('com o último kit já reservado, outro toque (até em outro ponto) não cria segunda reserva (D30)', async () => {
    const ctx = montar();
    await act(async () => {
      await ctx().reservar(ponto('01', 1), AGORA);
    });
    const codigo = ctx().estado!.reserva.codigo;
    let r: Awaited<ReturnType<ReservaValor['reservar']>> | undefined;
    await act(async () => {
      r = await ctx().reservar(ponto('02', 5), AGORA);
    });
    expect(r).toEqual({ tipo: 'ja-existia' });
    expect(ctx().estado!.reserva.codigo).toBe(codigo);
    expect(ctx().ativas).toEqual({ '01': 1 });
  });
});

describe('Reserva simulada: estoque vazio e "não informado"', () => {
  it.each([
    ['0 kits', 0],
    ['saldo negativo vindo da fonte', -1],
    ['não informado (null)', null],
  ])('o serviço local recusa %s com "sem-kits"', async (_, kits) => {
    await expect(servicoReserva().criar({ pontoId: '01', disponivel: kits }, AGORA)).rejects.toEqual(
      new ErroReserva('sem-kits'),
    );
  });

  it('o provider devolve "recusada" e não cria reserva quando o ponto não informa os kits', async () => {
    const ctx = montar();
    let r: Awaited<ReturnType<ReservaValor['reservar']>> | undefined;
    await act(async () => {
      r = await ctx().reservar(ponto('01', null), AGORA);
    });
    expect(r).toEqual({ tipo: 'recusada', motivo: 'sem-kits' });
    expect(ctx().estado).toBeNull();
    expect(ctx().ativas).toEqual({});
  });

  it('"não informado" continua null no disponível, mesmo com reserva ativa no ponto', () => {
    const p = ponto('01', null);
    expect(aplicarReservas([p], { '01': 3 })[0]!.kitsDisponiveis).toBeNull();
  });
});

describe('Reserva simulada: cancelar e expirar devolvem o kit', () => {
  it('cancelar devolve o kit ao disponível e a reserva deixa de ser ativa', async () => {
    const ctx = montar();
    const p = ponto('01', 1);
    await act(async () => {
      await ctx().reservar(p, AGORA);
    });
    expect(disponivel(p, ctx())).toBe(0);
    await act(async () => {
      await ctx().cancelar();
    });
    expect(ctx().estado?.situacao).toBe('cancelada');
    expect(ctx().ativas).toEqual({});
    expect(disponivel(p, ctx())).toBe(1);
  });

  it('cancelar duas vezes seguidas não devolve dois kits', async () => {
    const ctx = montar();
    const p = ponto('01', 1);
    await act(async () => {
      await ctx().reservar(p, AGORA);
    });
    await act(async () => {
      await Promise.all([ctx().cancelar(), ctx().cancelar()]);
    });
    expect(ctx().estado?.situacao).toBe('cancelada');
    expect(ctx().ativas).toEqual({});
    expect(disponivel(p, ctx())).toBe(1);
  });

  // BUG Q1 (frontend-react, baixa): dois cancelar() no mesmo tique chamam o
  // serviço duas vezes, porque o estadoRef só muda no próximo render. Com a API,
  // isso vira um 2º POST /api/reservas/cancelamento (o servidor devolve 404
  // neutro; o estoque não é afetado). Quando corrigido, troque it.fails por it.
  it.fails('Q1: cancelar duas vezes no mesmo tique chama o serviço só uma vez', async () => {
    const ctx = montar();
    const cancelar = vi.fn(async () => {});
    usarServicoReserva({ criar: servicoReserva().criar, cancelar, consultar: async () => 'ativa' });
    await act(async () => {
      await ctx().reservar(ponto('01', 1), AGORA);
    });
    await act(async () => {
      await Promise.all([ctx().cancelar(), ctx().cancelar()]);
    });
    expect(cancelar).toHaveBeenCalledTimes(1);
  });

  it('a reserva expira sozinha no prazo (TTL) e o kit volta; um código vencido não volta a valer', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    vi.setSystemTime(AGORA);
    const ctx = montar();
    const p = ponto('01', 1);
    await act(async () => {
      await ctx().reservar(p, new Date());
    });
    const vencida = ctx().estado!.reserva;
    expect(vencida.expiraEm - vencida.criadaEm).toBe(TTL_RESERVA_MIN * 60_000);

    await act(async () => vi.advanceTimersByTime(TTL_RESERVA_MIN * 60_000 - 1));
    expect(ctx().estado?.situacao).toBe('ativa');
    await act(async () => vi.advanceTimersByTime(1));
    expect(ctx().estado?.situacao).toBe('expirada');
    expect(disponivel(p, ctx())).toBe(1);

    // Nova reserva: é outra (novo prazo); a vencida não reaparece como ativa.
    await act(async () => {
      await ctx().reservar(p, new Date());
    });
    expect(ctx().estado?.situacao).toBe('ativa');
    expect(ctx().estado!.reserva).not.toBe(vencida);
    expect(ctx().estado!.reserva.expiraEm).toBeGreaterThan(vencida.expiraEm);
  });

  it('uma reserva já vencida no relógio não bloqueia uma nova (expiração na leitura)', async () => {
    const ctx = montar();
    const p = ponto('01', 1);
    await act(async () => {
      await ctx().reservar(p, new Date());
    });
    const depois = new Date(AGORA.getTime() + (TTL_RESERVA_MIN + 1) * 60_000);
    let r: Awaited<ReturnType<ReservaValor['reservar']>> | undefined;
    await act(async () => {
      r = await ctx().reservar(p, depois);
    });
    expect(r).toEqual({ tipo: 'criada' });
  });
});

describe('Reserva simulada: erro do serviço', () => {
  it('erro inesperado vira "recusada/erro", não deixa reserva presa e o próximo toque funciona', async () => {
    const ctx = montar();
    const p = ponto('01', 2);
    usarServicoReserva({
      criar: async () => {
        throw new Error('rede');
      },
      cancelar: async () => {},
      consultar: async () => 'ativa',
    });
    let r: Awaited<ReturnType<ReservaValor['reservar']>> | undefined;
    await act(async () => {
      r = await ctx().reservar(p, AGORA);
    });
    expect(r).toEqual({ tipo: 'recusada', motivo: 'erro' });
    expect(ctx().ativas).toEqual({});

    const { usarServicoLocal } = await import('./servicoReserva');
    usarServicoLocal();
    await act(async () => {
      r = await ctx().reservar(p, AGORA);
    });
    expect(r).toEqual({ tipo: 'criada' });
  });
});
