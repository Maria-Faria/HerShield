import { useContext } from 'react';
import { ReservaContexto, type ReservaValor } from './contexto';

export function useReserva(): ReservaValor {
  const contexto = useContext(ReservaContexto);
  if (!contexto) throw new Error('useReserva usado fora do ReservaProvider');
  return contexto;
}
