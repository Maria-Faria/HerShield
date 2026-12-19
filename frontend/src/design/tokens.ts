/**
 * Tokens do HerShield. Fonte: docs/design-system.md (seção 5) e
 * docs/design-tokens.json.
 *
 * Com o Tailwind v4, as classes vêm do bloco @theme de src/index.css, que
 * repete estes valores. src/design/tokens.test.ts confere que os dois batem.
 *
 * As decisões de design D1–D9 foram fechadas pela usuária em 17/12 e seguem
 * isoladas em constantes próprias, marcadas com o código: as visuais (D1, D2,
 * D3, D7, D8) aqui, D5 em src/discreto/decisoes.ts e as de ícone (D4, D9) em
 * src/discreto/icones.ts. Para mudar uma decisão visual, mude o valor aqui e
 * no @theme.
 */

/** D1 (decidido pela usuária em 17/12): roxo do mock no estado interativo do item do menu (D6). */
export const D1_ROXO_DESTAQUE = '#7B209C';

/** D2 (decidido pela usuária em 17/12): Nunito. Os pesos carregados estão em src/main.tsx. */
export const D2_FONTE = ['Nunito', 'ui-sans-serif', 'system-ui', 'sans-serif'];

/** D3 (decidido pela usuária em 17/12): margem lateral única de 16 px em todas as telas. */
export const D3_MARGEM_PAGINA = '1rem';

/**
 * D7 (decidido pela usuária em 17/12): borda do botão secundário mantida como no
 * mock por escolha da usuária, mesmo com 2.09:1 contra o fundo (abaixo dos 3:1 da WCAG 1.4.11). O texto
 * do botão (tinta) é que identifica o controle.
 */
export const D7_BORDA_SECUNDARIO = '#C58AD9';

/** D8 (decidido pela usuária em 17/12): pino no rosa framboesa da marca (5.89:1 sobre branco), no lugar do coral. */
export const D8_PINO = '#B92C59';

export const cores = {
  marca: {
    berinjela: '#411942',
    ameixa: '#57134F',
    framboesa: '#B92C59',
    rosa: '#CA3C6D',
  },
  fundo: '#F2E2E0',
  superficie: '#F9F2F9',
  lilas: { 100: '#EEDBFB', 200: '#EED7FA' },
  roxo: { 300: '#C58AD9', 400: '#A65BC0', 700: '#7B209C' },
  tinta: '#21021E',
  icone: { DEFAULT: '#35092F', suave: '#3D3145' },
  divisor: '#D3C2D4',
  coral: '#FF7063',

  // Tela "Encontrar kit" (design system 1.3, v0.2)
  'lilas-50': '#F4E8F8',
  /** Correção 1: 4.30:1 sobre branco, 3.43:1 sobre o fundo (o layout usa #C6A3DF, 2.16:1). */
  'borda-campo': '#A65BC0',
  'borda-cartao': '#D4B3E5',
  'tinta-suave': '#5C4A60',
  placeholder: '#786A7D',
  disponivel: { fundo: '#CDF9DA', texto: '#004300' },
  indisponivel: { fundo: '#FDE4E4', texto: '#8A1C1C' },
  'nao-informado': { fundo: '#EDE6EE', texto: '#4A3F4D' },
  /**
   * Texto vermelho de "0 kits disponíveis" no cartão de kits (pedido da usuária
   * em 17/12): 5.94:1 sobre a superfície do cartão (#F9F2F9), 6.54:1 sobre
   * branco, 5.21:1 sobre o fundo. Sempre junto de texto + ícone, nunca só cor.
   */
  perigo: '#B3261E',
  /** Selo "Dados simulados" do painel (design system 4.29): 7.06:1. */
  aviso: { fundo: '#FFF4D6', texto: '#6B4E00' },

  // Papéis semânticos (apontam para as decisões acima)
  destaque: {
    DEFAULT: D1_ROXO_DESTAQUE,
    quadro: '#A65BC0', // ícone branco: 4.30:1
  },
  'borda-secundario': D7_BORDA_SECUNDARIO,
  pino: D8_PINO,
  /** Anel de foco: 11.60:1 sobre o fundo, 14.56:1 sobre branco. */
  foco: '#411942',
} as const;
