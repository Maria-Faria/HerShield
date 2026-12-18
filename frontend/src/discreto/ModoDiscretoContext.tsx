import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { ModoDiscretoContext, type ModoDiscretoValor } from './contexto';
import { ANUNCIO_TROCA_MODO, CHAVE_SESSAO_MODO } from './decisoes';
import { icones, type ChaveIcone, type ValorIcone } from './icones';
import { termos } from './termos';

function lerSessao(): boolean {
  try {
    return window.sessionStorage.getItem(CHAVE_SESSAO_MODO) === '1';
  } catch {
    return false; // navegação privada ou armazenamento bloqueado: começa no modo normal
  }
}

function gravarSessao(discreto: boolean) {
  try {
    window.sessionStorage.setItem(CHAVE_SESSAO_MODO, discreto ? '1' : '0');
  } catch {
    // Sem armazenamento, o modo vale só enquanto a página estiver aberta.
  }
}

type Props = { children: ReactNode; inicial?: boolean };

export function ModoDiscretoProvider({ children, inicial }: Props) {
  const [discreto, setDiscreto] = useState<boolean>(() => inicial ?? lerSessao());
  const [anuncio, setAnuncio] = useState('');

  const alternar = useCallback(() => {
    const novo = !discreto;
    setDiscreto(novo);
    setAnuncio(novo ? ANUNCIO_TROCA_MODO.discreto : ANUNCIO_TROCA_MODO.normal);
    gravarSessao(novo);
  }, [discreto]);

  const valor = useMemo<ModoDiscretoValor>(() => {
    const modo = discreto ? 'discreto' : 'normal';
    return {
      discreto,
      alternar,
      t: (chave) => termos[chave][modo],
      icone: <K extends ChaveIcone>(chave: K) => icones[chave][modo] as ValorIcone<K>,
      anuncio,
    };
  }, [discreto, alternar, anuncio]);

  return <ModoDiscretoContext.Provider value={valor}>{children}</ModoDiscretoContext.Provider>;
}
