import type React from 'react';
import { Link } from 'react-router';
import { IconeSeta, type ComponenteIcone } from './IconesMenu';

type Props = {
  to: string;
  /** Rótulo já traduzido pelo dicionário. É o nome acessível do link. */
  rotulo: string;
  /** Componente SVG com currentColor (já escolhido pelo modo discreto, se for o caso). */
  icone: ComponenteIcone;
  /** State do React Router (não aparece na URL), ex.: a origem para o "Voltar" do detalhe do ponto. */
  state?: unknown;
  /** Ação no toque (o href continua sendo o destino). */
  onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
};

/**
 * Linha do menu inicial: quadro com ícone, rótulo e seta. O link inteiro é a área de toque.
 *
 * D6 (decidida pela usuária em 17/12): todos os itens são iguais em repouso.
 * O roxo (fundo #7B209C, quadro #A65BC0, texto, ícone e seta brancos) é o
 * estado `interativo` (hover com mouse, toque/clique e foco pelo teclado),
 * definido em src/index.css.
 */
export function ItemMenu({ to, rotulo, icone: Icone, state, onClick }: Props) {
  return (
    <Link
      to={to}
      state={state}
      onClick={onClick}
      className="foco group flex min-h-item-menu items-center gap-3 rounded-cartao bg-superficie py-1.5 pr-4 pl-3 text-tinta transition-colors duration-150 [-webkit-tap-highlight-color:transparent] motion-reduce:transition-none interativo:bg-destaque interativo:text-white"
    >
      <span className="flex size-quadro-icone shrink-0 items-center justify-center rounded-quadro-icone bg-lilas-200 text-icone transition-colors duration-150 motion-reduce:transition-none group-interativo:bg-destaque-quadro group-interativo:text-white">
        <Icone tamanho={32} />
      </span>
      <span className="flex-1 text-rotulo-menu">{rotulo}</span>
      <IconeSeta tamanho={32} className="shrink-0 text-icone group-interativo:text-white" />
    </Link>
  );
}
