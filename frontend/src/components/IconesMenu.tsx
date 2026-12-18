import type { ComponentType, ReactNode } from 'react';

/**
 * Ícones do menu inicial como SVG inline com `currentColor`: a cor vem do CSS
 * do elemento pai (#35092F em repouso, branco em hover, toque e foco).
 * Assim um único desenho serve às duas cores, sem arquivo "-branco" duplicado,
 * e o ícone também acompanha as cores do sistema no modo de alto contraste.
 *
 * Os desenhos são os de Icons/*-36x36.svg, só com a cor trocada por currentColor.
 * São decorativos (o texto do item já diz o que são): aria-hidden, sem título,
 * para o leitor de tela nunca ler "absorvente" no modo discreto.
 * `data-icone` existe só para os testes saberem qual ícone está na tela.
 */
export type PropsIcone = { tamanho?: number; className?: string };
export type ComponenteIcone = ComponentType<PropsIcone>;

type Base = PropsIcone & { nome: string; strokeWidth?: number; children: ReactNode };

export function SvgIcone({ nome, tamanho = 32, className, strokeWidth = 5, children }: Base) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 36 36"
      width={tamanho}
      height={tamanho}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
      data-icone={nome}
      className={className}
    >
      {children}
    </svg>
  );
}

export function IconeAbsorvente(p: PropsIcone) {
  return (
    <SvgIcone nome="absorvente" {...p}>
      <g transform="scale(0.36)">
        <g transform="rotate(42 50 50)">
          <path d="M26 26C26 -6 74 -6 74 26C74 34 69 39 69 50S74 66 74 74C74 106 26 106 26 74C26 66 31 61 31 50S26 34 26 26Z" />
          <path strokeWidth={3} d="M36 25Q37 12 49 13M42 30C42 19 58 19 58 30M41 86Q50 92 59 84M63 80L64 75" />
        </g>
      </g>
    </SvgIcone>
  );
}

/**
 * Desenho do fluxo de reserva (Icons/HerShield-reserva-36x36/absorvente.svg):
 * o mesmo do menu, girado 37° e com traço mais fino. Usado no cartão do
 * produto do detalhe do ponto. Decorativo; troca pela caixa no modo discreto.
 */
export function IconeAbsorventeReserva(p: PropsIcone) {
  return (
    <SvgIcone nome="absorvente" strokeWidth={4.2} {...p}>
      <g transform="scale(0.36)">
        <g transform="rotate(37 50 50)">
          <path d="M26 26C26 -6 74 -6 74 26C74 34 69 39 69 50S74 66 74 74C74 106 26 106 26 74C26 66 31 61 31 50S26 34 26 26Z" />
          <path strokeWidth={3} d="M36 25Q37 12 49 13M42 30C42 19 58 19 58 30M41 86Q50 92 59 84M63 80L64 75" />
        </g>
      </g>
    </SvgIcone>
  );
}

export function IconeCaixa(p: PropsIcone) {
  return (
    <SvgIcone nome="caixa" strokeWidth={1.8} {...p}>
      <path d="M18 2.5 33 10.5V25.5L18 33.5 3 25.5V10.5Z" />
      <path d="M3 10.5 18 18.5 33 10.5M18 18.5V33.5" />
      <path d="M24.4 5.91 9.4 13.91" />
      <path d="M9.4 13.91V19L10.6 18.5 11.8 20.28V15.19" strokeWidth={1.1} />
    </SvgIcone>
  );
}

export function IconeHigiene(p: PropsIcone) {
  return (
    <SvgIcone nome="higiene" {...p}>
      <path transform="scale(0.36)" d="M50 13C44 21 23.5 45 23.5 60A26.5 26.5 0 0 0 76.5 60C76.5 45 56 21 50 13Z" />
    </SvgIcone>
  );
}

export function IconeCuidados(p: PropsIcone) {
  return (
    <SvgIcone nome="cuidados" {...p}>
      <path transform="scale(0.36)" d="M9 75V28C18 16 40 16 50 29C60 16 82 16 91 28V75Q66 66 50 81Q34 66 9 75ZM50 29V81" />
    </SvgIcone>
  );
}

export function IconeSintomas(p: PropsIcone) {
  return (
    <SvgIcone nome="sintomas" strokeWidth={4.6} {...p}>
      <path
        transform="scale(0.36)"
        d="M50 87C40 81 7 57 7 38C7 11 36 5 50 25C64 5 93 11 93 38C93 57 60 81 50 87ZM13 55H35L42 37L50 65L58 45L63 55H87"
      />
    </SvgIcone>
  );
}

export function IconeAtendimento(p: PropsIcone) {
  return (
    <SvgIcone nome="atendimento" {...p}>
      <g transform="scale(0.36)">
        <path d="M16 67C-4 40 18 10 50 10C73 10 91 26 91 47C91 74 60 91 32 79L12 87Z" />
        <g fill="currentColor" stroke="none">
          <circle cx="33" cy="47" r="5.2" />
          <circle cx="50" cy="47" r="5.2" />
          <circle cx="67" cy="47" r="5.2" />
        </g>
      </g>
    </SvgIcone>
  );
}

export function IconeSeta(p: PropsIcone) {
  return (
    <SvgIcone nome="seta" {...p}>
      <path transform="translate(4.5 0) scale(0.9)" d="M7 4L23 20L7 36" />
    </SvgIcone>
  );
}
