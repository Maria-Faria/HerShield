/**
 * Decisões de comportamento da Home (docs/telas/home.md), decididas pela
 * usuária em 17/12. As decisões visuais (D1, D2, D3, D7, D8) estão em
 * src/design/tokens.ts; as de ícone (D4, D9) em src/discreto/icones.ts.
 */

/**
 * D5 (decidido pela usuária em 17/12): o botão do cabeçalho NÃO usa
 * aria-pressed, porque o rótulo visível já muda ("Modo discreto" / "Modo
 * normal"). A troca é anunciada com um aviso curto numa região aria-live.
 * Os avisos são neutros, sem termo explícito, por isso ficam fora do dicionário.
 */
export const ANUNCIO_TROCA_MODO = {
  discreto: 'Textos discretos ativados',
  normal: 'Textos originais ativados',
} as const;

/** Chave do sessionStorage. Fica só no aparelho e some ao fechar a aba. */
export const CHAVE_SESSAO_MODO = 'hershield.discreto';
