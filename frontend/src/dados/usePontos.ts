import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ReservaContexto } from '../reserva/contexto';
import { aplicarReservas } from '../reserva/estoque';
import { aoAtualizarPontos, aoInvalidarPontos, carregarPontos, geracaoDaLista, pontosEmCache, type PontoApoio } from './pontos';

export type EstadoPontos =
  | { status: 'carregando'; pontos: null }
  | { status: 'erro'; pontos: null }
  | { status: 'pronto'; pontos: readonly PontoApoio[] };

/**
 * Lista de pontos com estados de carregamento e erro (prontos para a API).
 * Dentro do ReservaProvider, `kitsDisponiveis` já desconta as reservas ativas
 * deste aparelho (disponivel = saldo_fisico − reservas_ativas, nunca < 0).
 */
export function usePontos(): EstadoPontos & { recarregar: () => void } {
  const [estado, setEstado] = useState<EstadoPontos>(() => {
    const cache = pontosEmCache();
    return cache ? { status: 'pronto', pontos: cache } : { status: 'carregando', pontos: null };
  });
  const [tentativa, setTentativa] = useState(0);
  const precisaCarregar = estado.status === 'carregando';

  useEffect(() => {
    if (!precisaCarregar) return;
    let ativo = true;
    carregarPontos().then(
      (pontos) => ativo && setEstado({ status: 'pronto', pontos }),
      () => ativo && setEstado({ status: 'erro', pontos: null }),
    );
    return () => {
      ativo = false;
    };
  }, [precisaCarregar, tentativa]);

  const recarregar = useCallback(() => {
    setEstado({ status: 'carregando', pontos: null });
    setTentativa((n) => n + 1);
  }, []);

  // A lista ficou velha (ex.: a API recusou uma reserva por falta de kit): pede de novo.
  useEffect(() => aoInvalidarPontos(recarregar), [recarregar]);

  // Atualização em segundo plano: troca os dados sem voltar a "carregando"
  // (busca, foco e rolagem ficam como estão).
  useEffect(
    () => aoAtualizarPontos((pontos) => setEstado((e) => (e.status === 'carregando' ? e : { status: 'pronto', pontos }))),
    [],
  );

  const reserva = useContext(ReservaContexto);
  const ativas = reserva?.ativas;
  const geracaoNaReserva = reserva?.geracaoPontosNaReserva ?? 0;
  const comReservas = useMemo<EstadoPontos>(() => {
    if (estado.status !== 'pronto' || !ativas) return estado;
    // Lista da API buscada depois da reserva (ex.: "Tentar de novo"): o servidor
    // já descontou o kit; descontar aqui de novo mostraria um kit a menos.
    const geracao = geracaoDaLista(estado.pontos);
    if (geracao !== null && geracao > geracaoNaReserva) return estado;
    return { status: 'pronto', pontos: aplicarReservas(estado.pontos, ativas) };
  }, [estado, ativas, geracaoNaReserva]);

  return { ...comReservas, recarregar };
}
