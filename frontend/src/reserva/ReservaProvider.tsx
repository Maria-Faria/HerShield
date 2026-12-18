import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useModoDiscreto } from '../discreto/useModoDiscreto';
import { ReservaContexto, type EstadoReserva, type ReservaValor } from './contexto';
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
    const expirar = () =>
      setEstado((e) => (e && e.reserva === ativa && e.situacao === 'ativa' ? { ...e, situacao: 'expirada' } : e));
    const falta = ativa.expiraEm - Date.now();
    if (falta <= 0) {
      expirar();
      return;
    }
    const id = window.setTimeout(expirar, falta);
    return () => window.clearTimeout(id);
  }, [ativa]);

  const reservar = useCallback<ReservaValor['reservar']>(async (ponto, agora) => {
    const atual = estadoRef.current;
    if (atual?.situacao === 'ativa' && atual.reserva.expiraEm > agora.getTime()) return { tipo: 'ja-existia' };
    // Toque duplo: só um pedido por vez (o segundo vê a reserva já criada).
    if (emAndamento.current) return { tipo: 'ja-existia' };
    emAndamento.current = true;
    try {
      const reserva = await servicoReserva().criar({ pontoId: ponto.id, disponivel: ponto.kitsDisponiveis }, agora);
      setEstado({ reserva, situacao: 'ativa' });
      setCodigoVisivel(!discretoRef.current);
      return { tipo: 'criada' };
    } catch (e) {
      return { tipo: 'recusada', motivo: e instanceof ErroReserva ? e.motivo : 'erro' };
    } finally {
      emAndamento.current = false;
    }
  }, []);

  const cancelar = useCallback(async () => {
    const atual = estadoRef.current;
    if (atual?.situacao !== 'ativa') return;
    await servicoReserva().cancelar(atual.reserva);
    setEstado((e) => (e?.reserva === atual.reserva ? { ...e, situacao: 'cancelada' } : e));
  }, []);

  const valor = useMemo<ReservaValor>(
    () => ({
      estado,
      ativas: ativa ? { [ativa.pontoId]: 1 } : {},
      reservar,
      cancelar,
      codigoVisivel,
      definirCodigoVisivel: setCodigoVisivel,
    }),
    [estado, ativa, reservar, cancelar, codigoVisivel],
  );
  return <ReservaContexto.Provider value={valor}>{children}</ReservaContexto.Provider>;
}
