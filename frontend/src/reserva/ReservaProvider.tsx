import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { atualizarPontos, geracaoPontosAtual, invalidarPontos } from '../dados/pontos';
import { useModoDiscreto } from '../discreto/useModoDiscreto';
import { ReservaContexto, type EstadoReserva, type ReservaValor } from './contexto';
import { ErroApi } from '../api/cliente';
import { ErroReserva, servicoReserva } from './servicoReserva';

/**
 * Reserva simulada (docs/telas/reserva.md). Uma reserva ativa por vez, só em
 * memória: nada vai para URL, armazenamento, cookie, log ou rede. Montado acima
 * das rotas, então sobrevive à navegação, mas não ao recarregar.
 *
 * Expiração (invariante 5): um timer marca a reserva como expirada no
 * `expiraEm`; a partir daí ela deixa de contar em `ativas` e o kit volta.
 */
export function ReservaProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<EstadoReserva>(null);
  const estadoRef = useRef(estado);
  estadoRef.current = estado;
  const emAndamento = useRef(false);
  const [geracaoPontosNaReserva, setGeracao] = useState(0);
  /**
   * Reserva encerrada (cancelada, expirada, retirada ou inválida): busca a lista
   * de novo em segundo plano, sem piscar. Listas buscadas com a reserva ativa
   * tinham um kit a menos; a nova traz o saldo do servidor.
   */
  const liberarNaLista = useCallback(() => {
    void atualizarPontos();
  }, []);

  // D32: a visibilidade do código fica aqui, e não na tela, para valer mesmo
  // quando o modo muda com a tela de reserva fechada.
  const { discreto } = useModoDiscreto();
  const discretoRef = useRef(discreto);
  discretoRef.current = discreto;
  const [codigoVisivel, setCodigoVisivel] = useState(false);
  useEffect(() => {
    if (discreto) setCodigoVisivel(false);
  }, [discreto]);

  const ativa = estado?.situacao === 'ativa' ? estado.reserva : null;

  useEffect(() => {
    if (!ativa) return;
    const expirar = () => {
      setEstado((e) => (e && e.reserva === ativa && e.situacao === 'ativa' ? { ...e, situacao: 'expirada' } : e));
      liberarNaLista();
    };
    const falta = ativa.expiraEm - Date.now();
    if (falta <= 0) {
      expirar();
      return;
    }
    const id = window.setTimeout(expirar, falta);
    return () => window.clearTimeout(id);
  }, [ativa, liberarNaLista]);

  const reservar = useCallback<ReservaValor['reservar']>(async (ponto, agora) => {
    const atual = estadoRef.current;
    if (atual?.situacao === 'ativa' && atual.reserva.expiraEm > agora.getTime()) return { tipo: 'ja-existia' };
    // Toque duplo: só um pedido por vez (o segundo vê a reserva já criada).
    if (emAndamento.current) return { tipo: 'ja-existia' };
    emAndamento.current = true;
    try {
      const reserva = await servicoReserva().criar({ pontoId: ponto.id, disponivel: ponto.kitsDisponiveis }, agora);
      setGeracao(geracaoPontosAtual());
      setEstado({ reserva, situacao: 'ativa' });
      setCodigoVisivel(!discretoRef.current);
      // Lista nova (geração maior que a da reserva): o servidor já descontou o kit.
      void atualizarPontos();
      return { tipo: 'criada' };
    } catch (e) {
      const motivo = e instanceof ErroReserva ? e.motivo : 'erro';
      // A API viu outro saldo ou outro horário: a lista na tela está velha.
      if (motivo === 'sem-kits' || motivo === 'fechado' || motivo === 'fecha-em-breve') invalidarPontos();
      return { tipo: 'recusada', motivo };
    } finally {
      emAndamento.current = false;
    }
  }, []);

  const cancelar = useCallback(async () => {
    const atual = estadoRef.current;
    if (atual?.situacao !== 'ativa') return true;
    try {
      await servicoReserva().cancelar(atual.reserva);
    } catch {
      // Rede ou erro do servidor: a reserva continua ativa; a tela avisa.
      return false;
    }
    setEstado((e) => (e?.reserva === atual.reserva ? { ...e, situacao: 'cancelada' } : e));
    liberarNaLista();
    return true;
  }, [liberarNaLista]);

  // Consulta ao servidor (retirada no balcão). Uma por vez; depois de 429 ou
  // erro de rede, espera o Retry-After (ou 30 s) antes de tentar de novo.
  const consultando = useRef(false);
  const esperarAte = useRef(0);
  const verificar = useCallback(async () => {
    const atual = estadoRef.current;
    if (atual?.situacao !== 'ativa' || consultando.current || Date.now() < esperarAte.current) return;
    consultando.current = true;
    try {
      const st = await servicoReserva().consultar(atual.reserva);
      if (st === 'ativa') return;
      setEstado((e) => (e?.reserva === atual.reserva && e.situacao === 'ativa' ? { ...e, situacao: st } : e));
      liberarNaLista();
    } catch (e) {
      esperarAte.current = Date.now() + (e instanceof ErroApi && e.esperaSeg ? e.esperaSeg : 30) * 1000;
    } finally {
      consultando.current = false;
    }
  }, [liberarNaLista]);

  const valor = useMemo<ReservaValor>(
    () => ({
      estado,
      ativas: ativa ? { [ativa.pontoId]: 1 } : {},
      geracaoPontosNaReserva,
      reservar,
      cancelar,
      codigoVisivel,
      definirCodigoVisivel: setCodigoVisivel,
      verificar,
    }),
    [estado, ativa, reservar, cancelar, codigoVisivel, geracaoPontosNaReserva, verificar],
  );
  return <ReservaContexto.Provider value={valor}>{children}</ReservaContexto.Provider>;
}
