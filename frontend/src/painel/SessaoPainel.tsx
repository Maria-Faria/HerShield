import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { apiPainel, definirAoExpirar, ErroPainel, type Sessao } from './api';

/**
 * Sessão do painel (painel.md §1): UMA chamada a GET /api/admin/sessao ao
 * entrar em /equipe/*, sem polling. Tudo em memória (nada no storage).
 * Qualquer 401 volta ao login com o aviso de sessão encerrada.
 */
export type EstadoSessao =
  | { tipo: 'carregando' }
  | { tipo: 'anonimo'; aviso: 'expirou' | 'saiu' | null }
  | { tipo: 'logado'; sessao: Sessao };

type Valor = {
  estado: EstadoSessao;
  entrar: (s: Sessao) => void;
  sair: () => Promise<void>;
};

const Contexto = createContext<Valor | null>(null);

export function SessaoPainelProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<EstadoSessao>({ tipo: 'carregando' });

  useEffect(() => {
    let vivo = true;
    definirAoExpirar(() => setEstado({ tipo: 'anonimo', aviso: 'expirou' }));
    apiPainel
      .sessao()
      .then((s) => vivo && setEstado({ tipo: 'logado', sessao: s }))
      .catch((e) => {
        // 401 na primeira chamada = ainda não entrou (sem aviso).
        if (vivo) setEstado({ tipo: 'anonimo', aviso: null });
        void e;
      });
    return () => {
      vivo = false;
      definirAoExpirar(null);
    };
  }, []);

  const entrar = useCallback((s: Sessao) => setEstado({ tipo: 'logado', sessao: s }), []);
  const sair = useCallback(async () => {
    try {
      await apiPainel.logout();
    } catch (e) {
      // Sem conexão ou sessão já vencida: no front, sai do mesmo jeito.
      if (!(e instanceof ErroPainel)) throw e;
    }
    setEstado({ tipo: 'anonimo', aviso: 'saiu' });
  }, []);

  const valor = useMemo(() => ({ estado, entrar, sair }), [estado, entrar, sair]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSessaoPainel(): Valor {
  const c = useContext(Contexto);
  if (!c) throw new Error('useSessaoPainel fora do SessaoPainelProvider');
  return c;
}

/** Sessão já autenticada (as telas internas só montam com ela). */
// eslint-disable-next-line react-refresh/only-export-components
export function useAdmin(): Sessao & { geral: boolean } {
  const { estado } = useSessaoPainel();
  if (estado.tipo !== 'logado') throw new Error('useAdmin sem sessão');
  return { ...estado.sessao, geral: estado.sessao.ponto_id === null };
}
