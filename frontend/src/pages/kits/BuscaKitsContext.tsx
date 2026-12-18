import { useMemo, useState, type ReactNode } from 'react';
import { BuscaKitsContext } from './contextoBusca';

/**
 * Busca da tela "Encontrar kit" mantida ao ir para "Ver detalhes" e voltar
 * (decidido pela usuária em 17/12).
 *
 * Privacidade: o estado vive SÓ na memória deste provider, montado acima das
 * rotas. Nunca vai para a URL, o sessionStorage, o localStorage, cookie, log
 * ou rede. Recarregar a página ou fechar a aba zera a busca.
 */
export function BuscaKitsProvider({ children }: { children: ReactNode }) {
  const [texto, setTexto] = useState('');
  const [termo, setTermo] = useState('');
  const [apenasComEstoque, setApenasComEstoque] = useState(true);

  const valor = useMemo(
    () => ({ texto, setTexto, termo, setTermo, apenasComEstoque, setApenasComEstoque }),
    [texto, termo, apenasComEstoque],
  );
  return <BuscaKitsContext.Provider value={valor}>{children}</BuscaKitsContext.Provider>;
}
