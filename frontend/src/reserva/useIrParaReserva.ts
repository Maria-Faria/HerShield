import { useCallback } from 'react';
import { useNavigate } from 'react-router';
import { usePontos } from '../dados/usePontos';
import { ROTAS, rotaPonto, type OrigemPonto } from '../rotas';
import { podeReservar } from './podeReservar';
import type { MotivoRecusa } from './servicoReserva';
import { useReserva } from './useReserva';

/** De onde a pessoa chegou à tela de reserva (vai no state do roteador, nunca na URL). */
export type OrigemReserva = 'inicio' | 'ponto';
export type EstadoNavegacaoReserva = { origem: OrigemReserva; origemPonto?: OrigemPonto };

/** Aviso que o detalhe lê ao abrir quando a reserva não pôde ser feita. */
export const AVISO_NAO_RESERVOU = 'nao-reservou';

/**
 * Ação de "Reservar 1 kit" no detalhe do ponto
 * (reserva.md, seção 1). Recalcula tudo no momento do toque:
 * - reserva ativa: mostra a mesma, sem criar outra;
 * - podeReservar falso (fechado, sem kits ou não informado): não reserva e
 *   abre o detalhe, onde o AvisoReserva explica o motivo;
 * - senão: cria a reserva e abre /reserva. Reservar não guarda o ponto
 *   (decisão da usuária, 18/12: hershield.ponto saiu).
 */
export function useIrParaReserva() {
  const navigate = useNavigate();
  const { pontos } = usePontos();
  const { estado, reservar } = useReserva();

  return useCallback(
    async (pontoId: string, origem: EstadoNavegacaoReserva) => {
      const agora = new Date();
      const paraReserva = (jaExistia = false) =>
        navigate(ROTAS.reserva, { state: jaExistia ? { ...origem, jaExistia } : origem });
      if (estado?.situacao === 'ativa' && estado.reserva.expiraEm > agora.getTime()) return paraReserva(true);

      const ponto = pontos?.find((p) => p.id === pontoId);
      // `recusa`: o motivo dado pela API (vai no state do roteador, nunca na URL).
      const paraDetalhe = (recusa?: MotivoRecusa | 'erro') =>
        navigate(rotaPonto(pontoId), {
          state: {
            origem: origem.origem === 'inicio' ? 'inicio' : (origem.origemPonto ?? 'kits'),
            aviso: AVISO_NAO_RESERVOU,
            ...(recusa ? { recusa } : {}),
          },
        });
      if (!ponto || !podeReservar(ponto, agora)) return paraDetalhe();

      const r = await reservar(ponto, agora);
      if (r.tipo === 'recusada') return paraDetalhe(r.motivo);
      return paraReserva(r.tipo === 'ja-existia');
    },
    [navigate, pontos, estado, reservar],
  );
}
