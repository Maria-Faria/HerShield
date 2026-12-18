import { useContext } from 'react';
import { ModoDiscretoContext, type ModoDiscretoValor } from './contexto';

export function useModoDiscreto(): ModoDiscretoValor {
  const contexto = useContext(ModoDiscretoContext);
  if (!contexto) throw new Error('useModoDiscreto usado fora do ModoDiscretoProvider');
  return contexto;
}
