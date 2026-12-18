import { useContext } from 'react';
import { PontoEscolhidoContext, type PontoEscolhidoValor } from './contexto';

export function usePontoEscolhido(): PontoEscolhidoValor {
  const contexto = useContext(PontoEscolhidoContext);
  if (!contexto) throw new Error('usePontoEscolhido usado fora do PontoEscolhidoProvider');
  return contexto;
}
