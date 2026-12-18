import { createContext, type Dispatch, type SetStateAction } from 'react';

/* Fora de BuscaKitsContext.tsx para o Fast Refresh do Vite (ver src/discreto/contexto.ts). */
export type BuscaKitsValor = {
  /** O que está no campo agora. */
  texto: string;
  setTexto: Dispatch<SetStateAction<string>>;
  /** Texto aplicado à lista (depois do debounce ou do Enter). */
  termo: string;
  setTermo: Dispatch<SetStateAction<string>>;
  apenasComEstoque: boolean;
  setApenasComEstoque: Dispatch<SetStateAction<boolean>>;
};

export const BuscaKitsContext = createContext<BuscaKitsValor | null>(null);
