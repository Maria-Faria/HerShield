/**
 * Ícones que dependem do modo (docs/design-system.md, seção 8.2).
 * Ícones que nunca mudam (setas, livro, coração, balão, pino) são usados
 * direto pelos componentes.
 *
 * O valor é a URL de um arquivo (usado em <img>) ou um componente SVG inline
 * com currentColor (ícones do menu, que trocam de cor no hover, toque e foco).
 * As duas versões de uma mesma chave têm sempre o mesmo tipo.
 */
import olhoNormal from '../assets/icones/olho-normal.svg';
import olhoRiscado from '../assets/icones/olho-riscado.svg';
import logo from '../assets/marca/HerShield-Logo.svg';
import {
  IconeAbsorvente,
  IconeAbsorventeReserva,
  IconeCaixa,
  IconeHigiene,
  type ComponenteIcone,
} from '../components/IconesMenu';

type Par<T> = { normal: T; discreto: T };

export const icones = {
  // Item 1 do menu: absorvente → caixa.
  'icone.produto': { normal: IconeAbsorvente, discreto: IconeCaixa } as Par<ComponenteIcone>,

  // Cartão do produto no detalhe do ponto (desenho do fluxo de reserva): absorvente → caixa.
  'icone.produto-reserva': { normal: IconeAbsorventeReserva, discreto: IconeCaixa } as Par<ComponenteIcone>,

  // Botão do cabeçalho mostra a ação: olho riscado = "Modo discreto"; olho aberto = "Modo normal".
  'icone.botao-modo': { normal: olhoRiscado, discreto: olhoNormal } as Par<string>,

  // D9 (decidido pela usuária em 17/12): a gota de higiene continua no modo discreto.
  'icone.higiene': { normal: IconeHigiene, discreto: IconeHigiene } as Par<ComponenteIcone>,

  // D4 (decidido pela usuária em 17/12): o mesmo logo nos dois modos.
  'marca.logo': { normal: logo, discreto: logo } as Par<string>,
};

export type ChaveIcone = keyof typeof icones;
/** Tipo do ícone de uma chave: URL (string) ou componente. */
export type ValorIcone<K extends ChaveIcone> = (typeof icones)[K]['normal'];
/** Chaves cujo ícone é componente SVG (as que o menu inicial usa). */
export type ChaveIconeComponente = {
  [K in ChaveIcone]: ValorIcone<K> extends string ? never : K;
}[ChaveIcone];
