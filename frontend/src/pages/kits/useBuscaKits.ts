import { useContext } from 'react';
import { BuscaKitsContext, type BuscaKitsValor } from './contextoBusca';

export function useBuscaKits(): BuscaKitsValor {
  const contexto = useContext(BuscaKitsContext);
  if (!contexto) throw new Error('useBuscaKits usado fora do BuscaKitsProvider');
  return contexto;
}
