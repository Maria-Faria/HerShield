import { createContext } from 'react';
import type { PontoApoio } from '../dados/pontos';
import type { ReservasAtivas } from './estoque';
import type { MotivoRecusa, Reserva } from './servicoReserva';

/* Fora de ReservaProvider.tsx para o Fast Refresh do Vite (ver src/discreto/contexto.ts). */

/** 'retirada' e 'invalida' vêm da consulta ao servidor (POST /api/reservas/status). */
export type SituacaoReserva = 'ativa' | 'expirada' | 'cancelada' | 'retirada' | 'invalida';

/** A última reserva deste aparelho, só em memória. `null` = nenhuma (ou a página foi recarregada). */
export type EstadoReserva = { reserva: Reserva; situacao: SituacaoReserva } | null;

export type ResultadoReservar =
  { tipo: 'criada' } | { tipo: 'ja-existia' } | { tipo: 'recusada'; motivo: MotivoRecusa | 'erro' };

export type ReservaValor = {
  estado: EstadoReserva;
  /** Reservas ativas por ponto, para o saldo mostrado (estoque.ts). */
  ativas: ReservasAtivas;
  /** Geração da lista da API quando a reserva ativa foi criada (dados/pontos.ts); listas mais novas já a descontam. */
  geracaoPontosNaReserva: number;
  /** Cria a reserva, ou devolve a ativa (uma por vez). `ponto` já com o disponível descontado. */
  reservar: (ponto: PontoApoio, agora: Date) => Promise<ResultadoReservar>;
  /** Cancela a reserva ativa e devolve o kit ao saldo. `false` = não deu (rede ou servidor); a reserva continua. */
  cancelar: () => Promise<boolean>;
  /**
   * Código de retirada visível na tela (D32, decidida pela usuária em 17/12).
   * Ao criar: visível no modo normal, oculto no discreto. Entrar no modo
   * discreto sempre oculta; voltar ao normal não mostra: só "Mostrar código".
   */
  codigoVisivel: boolean;
  definirCodigoVisivel: (visivel: boolean) => void;
  /**
   * Consulta o servidor e atualiza a situação (retirada no balcão, cancelada,
   * expirada ou código inválido). Com 429 ou rede, não muda nada e espera o
   * Retry-After antes de tentar de novo. Sem reserva ativa, não faz nada.
   */
  verificar: () => Promise<void>;
};

export const ReservaContexto = createContext<ReservaValor | null>(null);
