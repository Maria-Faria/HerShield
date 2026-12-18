import { useCallback, useState } from 'react';

/**
 * Anúncios para leitor de tela de uma tela. Cada anúncio troca o nó interno
 * (key), então o mesmo texto repetido é lido de novo (encontrar-kit.md, 8.3).
 */
export function useAnuncio() {
  const [anuncio, setAnuncio] = useState({ texto: '', n: 0 });
  const anunciar = useCallback((texto: string) => setAnuncio((a) => ({ texto, n: a.n + 1 })), []);
  return { anuncio, anunciar };
}

type Props = {
  anuncio: { texto: string; n: number };
  /**
   * Com `status`, usa role="status". Sem ele, só aria-live (a Home já tem a
   * região role="status" do Layout, que anuncia a troca de modo).
   */
  papel?: 'status';
};

export function RegiaoAnuncio({ anuncio, papel }: Props) {
  return (
    <div role={papel} aria-live="polite" aria-atomic="true" className="sr-only" data-regiao="anuncio-tela">
      <span key={anuncio.n}>{anuncio.texto}</span>
    </div>
  );
}
