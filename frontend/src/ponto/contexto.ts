import { createContext } from 'react';

/* Fora de PontoEscolhidoContext.tsx para o Fast Refresh do Vite (ver src/discreto/contexto.ts). */

/**
 * Ponto de apoio escolhido (docs/telas/encontrar-kit.md, seção 1.1).
 * Guarda SÓ o id do catálogo (ex.: "04") no sessionStorage do aparelho:
 * some ao fechar a aba, nunca vai para URL, log ou servidor.
 */
export const CHAVE_SESSAO_PONTO = 'hershield.ponto';

export type PontoEscolhidoValor = {
  pontoId: string | null;
  escolher: (id: string) => void;
  limpar: () => void;
};

export const PontoEscolhidoContext = createContext<PontoEscolhidoValor | null>(null);
