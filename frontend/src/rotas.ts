/**
 * Rotas públicas. Ficam visíveis na barra de endereço, então são neutras
 * e iguais nos dois modos. Nunca use termo explícito (ex.: /absorvente).
 */
export const ROTAS = {
  inicio: '/',
  kits: '/kits',
  banheiros: '/banheiros',
  cuidados: '/cuidados',
  saude: '/saude',
  relatar: '/relatar',
  pontos: '/pontos',
  /** Tela de reserva (pendência P3). Nunca leva o código na URL. */
  reserva: '/reserva',
} as const;

/**
 * Detalhe de um ponto de apoio (definitiva, P1 em docs/telas/detalhe-ponto.md 1.1).
 * O id do catálogo é neutro.
 */
export const rotaPonto = (id: string) => `${ROTAS.pontos}/${encodeURIComponent(id)}`;

/**
 * De onde a pessoa chegou ao detalhe do ponto (detalhe-ponto.md 1.2). Vai no
 * `state` da navegação do React Router, que não aparece na URL, e nunca é
 * gravado em armazenamento.
 */
export type OrigemPonto = 'inicio' | 'pontos' | 'kits';
export type EstadoNavegacaoPonto = { origem: OrigemPonto };

export const estadoOrigem = (origem: OrigemPonto): EstadoNavegacaoPonto => ({ origem });

/** Destino do "Voltar" do detalhe: 'inicio' → /, 'pontos' → /pontos, o resto → /kits. */
export function destinoVoltarPonto(state: unknown): string {
  const origem = typeof state === 'object' && state !== null ? (state as { origem?: unknown }).origem : undefined;
  if (origem === 'inicio') return ROTAS.inicio;
  if (origem === 'pontos') return ROTAS.pontos;
  return ROTAS.kits;
}
