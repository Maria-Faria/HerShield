import { createContext } from 'react';
import type { ChaveIcone, ValorIcone } from './icones';
import type { ChaveTermo } from './termos';

/*
 * O objeto de contexto fica fora de ModoDiscretoContext.tsx de propósito: um
 * .tsx que exporta só componentes aceita o Fast Refresh do Vite. Com o
 * createContext junto, qualquer edição em termos.ts ou icones.ts recarregava a
 * página inteira no desenvolvimento e apagava o estado em memória (por exemplo,
 * a busca de /kits).
 */
export type ModoDiscretoValor = {
  /** true quando o modo discreto está ativo. */
  discreto: boolean;
  /** Troca o modo na hora: sem recarregar, sem confirmação. */
  alternar: () => void;
  /** Texto do dicionário no modo atual. */
  t: (chave: ChaveTermo) => string;
  /** Ícone no modo atual: URL (para <img>) ou componente SVG, conforme a chave. */
  icone: <K extends ChaveIcone>(chave: K) => ValorIcone<K>;
  /** Último aviso da troca, para a região aria-live (vazio até a primeira troca). */
  anuncio: string;
};

export const ModoDiscretoContext = createContext<ModoDiscretoValor | null>(null);
