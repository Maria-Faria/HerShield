import { useEffect } from 'react';
import { useReserva } from './useReserva';

/** Intervalo da consulta enquanto /reserva está visível. */
export const INTERVALO_VERIFICAR_MS = 30_000;

/**
 * Consulta a situação da reserva no servidor (retirada no balcão etc.):
 * ao montar a tela, quando a aba volta a ficar visível e, se `periodico`
 * (só na tela /reserva), a cada 30 s com a aba visível. Para sozinho quando
 * a reserva deixa de estar ativa. Nada vai para URL, storage ou console.
 */
export function useVerificarReserva(periodico: boolean) {
  const { estado, verificar } = useReserva();
  const ativa = estado?.situacao === 'ativa';

  useEffect(() => {
    if (!ativa) return;
    void verificar();
    const aoVoltar = () => {
      if (document.visibilityState === 'visible') void verificar();
    };
    document.addEventListener('visibilitychange', aoVoltar);
    const id = periodico ? window.setInterval(aoVoltar, INTERVALO_VERIFICAR_MS) : undefined;
    return () => {
      document.removeEventListener('visibilitychange', aoVoltar);
      if (id !== undefined) window.clearInterval(id);
    };
  }, [ativa, periodico, verificar]);
}
