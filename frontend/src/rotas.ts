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
  detalhesBanheiro: '/banheiros/:id',
  artigo: '/cuidados/:id',
  sintoma: '/saude/:id',
} as const;

/**
 * Detalhe de um ponto de apoio (definitiva, P1 em docs/telas/detalhe-ponto.md 1.1).
 * O id do catálogo é neutro.
 */
export const rotaPonto = (id: string) => `${ROTAS.pontos}/${encodeURIComponent(id)}`;
export function rotaBanheiro(id: string) {
  return `/banheiros/${encodeURIComponent(id)}`;
}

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

export function rotaArtigo(id: string): string {
  return `/cuidados/${encodeURIComponent(id)}`;
}

export function rotaSintoma(id: string): string {
  return `/saude/${encodeURIComponent(id)}`;
}
