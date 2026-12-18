import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ReservaContexto } from '../reserva/contexto';
import { aplicarReservas } from '../reserva/estoque';
import { carregarPontos, pontosEmCache, type PontoApoio } from './pontos';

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

  const ativas = useContext(ReservaContexto)?.ativas;
  const comReservas = useMemo<EstadoPontos>(
    () =>
      estado.status === 'pronto' && ativas
        ? { status: 'pronto', pontos: aplicarReservas(estado.pontos, ativas) }
        : estado,
    [estado, ativas],
  );

  return { ...comReservas, recarregar };
}
