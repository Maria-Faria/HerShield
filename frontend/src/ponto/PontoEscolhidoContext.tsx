import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { pontosEmCache } from '../dados/pontos';
import { usePontos } from '../dados/usePontos';
import { CHAVE_SESSAO_PONTO, PontoEscolhidoContext } from './contexto';

function removerSessao() {
  try {
    window.sessionStorage.removeItem(CHAVE_SESSAO_PONTO);
  } catch {
    // Armazenamento bloqueado: nada a remover.
  }
}

function lerSessao(): string | null {
  let id: string | null = null;
  try {
    id = window.sessionStorage.getItem(CHAVE_SESSAO_PONTO);
  } catch {
    return null; // navegação privada ou armazenamento bloqueado
  }
  if (id === null) return null;
  // Valor adulterado ou de um catálogo antigo: descarta. Se a lista ainda não
  // carregou (API), a validação acontece no efeito do provider.
  const pontos = pontosEmCache();
  if (pontos && !pontos.some((p) => p.id === id)) {
    removerSessao();
    return null;
  }
  return id;
}

function gravarSessao(id: string) {
  try {
    window.sessionStorage.setItem(CHAVE_SESSAO_PONTO, id);
  } catch {
    // Sem armazenamento, a escolha vale só enquanto a página estiver aberta.
  }
}

export function PontoEscolhidoProvider({ children }: { children: ReactNode }) {
  const [pontoId, setPontoId] = useState<string | null>(lerSessao);
  const { status, pontos } = usePontos();

  const escolher = useCallback((id: string) => {
    setPontoId(id);
    gravarSessao(id);
  }, []);

  const limpar = useCallback(() => {
    setPontoId(null);
    removerSessao();
  }, []);

  // Lista carregada depois (API): descarta um id que não existe mais.
  useEffect(() => {
    if (status === 'pronto' && pontoId !== null && !pontos.some((p) => p.id === pontoId)) limpar();
  }, [status, pontos, pontoId, limpar]);

  const valor = useMemo(() => ({ pontoId, escolher, limpar }), [pontoId, escolher, limpar]);
  return <PontoEscolhidoContext.Provider value={valor}>{children}</PontoEscolhidoContext.Provider>;
}
