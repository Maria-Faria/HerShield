import { useEffect } from 'react';
import { atualizarPontos, pontosEmCache } from './pontos';

/** Intervalo da atualização em segundo plano enquanto a tela está visível. */
export const INTERVALO_PONTOS_MS = 60_000;

/**
 * Mantém o número de kits atualizado sem recarregar (pedido da usuária, 19/12):
 * busca GET /api/pontos ao abrir a tela, quando a aba volta a ficar visível e a
 * cada 60 s com a aba visível. Sem aria-live: a contagem não é anunciada.
 * Usado em /kits, /banheiros e no detalhe do ponto.
 */
export function useAtualizarPontos() {
  useEffect(() => {
    // Sem lista ainda, o usePontos já está buscando: não repete o GET.
    if (pontosEmCache()) void atualizarPontos();
    const seVisivel = () => {
      if (document.visibilityState === 'visible') void atualizarPontos();
    };
    document.addEventListener('visibilitychange', seVisivel);
    const id = window.setInterval(seVisivel, INTERVALO_PONTOS_MS);
    return () => {
      document.removeEventListener('visibilitychange', seVisivel);
      window.clearInterval(id);
    };
  }, []);
}
