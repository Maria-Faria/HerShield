import { SvgIcone, type PropsIcone } from './IconesMenu';

/**
 * Ícones das telas internas como SVG inline com `currentColor` (mesmos
 * desenhos de Icons/HerShield-reserva-36x36/ e Icons/status-*-36x36.svg).
 * Todos decorativos: o texto ao lado diz o que significam. Nenhum é explícito,
 * por isso nenhum troca no modo discreto.
 */

export function IconeBuscar(p: PropsIcone) {
  return (
    <SvgIcone nome="buscar" strokeWidth={3} {...p}>
      <circle cx="15" cy="15" r="11.5" />
      <path d="M23.2 23.2 32 32" />
    </SvgIcone>
  );
}

export function IconeLimpar(p: PropsIcone) {
  return (
    <SvgIcone nome="limpar" strokeWidth={3} {...p}>
      <path d="M7 7 29 29M29 7 7 29" />
    </SvgIcone>
  );
}

export function IconeRelogio(p: PropsIcone) {
  return (
    <SvgIcone nome="relogio" strokeWidth={2.5} {...p}>
      <circle cx="18" cy="18" r="15" />
      <path d="M18 10V18L25 23" />
    </SvgIcone>
  );
}

/** Visto branco da caixa do filtro marcada (filtro-marcado.svg, sem o quadrado). */
export function IconeVisto(p: PropsIcone) {
  return (
    <SvgIcone nome="visto" strokeWidth={3.5} {...p}>
      <path d="M10 18 16 24 26 12" />
    </SvgIcone>
  );
}

export function IconeStatusDisponivel(p: PropsIcone) {
  return (
    <SvgIcone nome="status-disponivel" strokeWidth={3} {...p}>
      <circle cx="18" cy="18" r="15" />
      <path d="M11 18.5 16 23.5 25.5 13" />
    </SvgIcone>
  );
}

export function IconeStatusIndisponivel(p: PropsIcone) {
  return (
    <SvgIcone nome="status-indisponivel" strokeWidth={3} {...p}>
      <circle cx="18" cy="18" r="15" />
      <path d="M12.5 12.5 23.5 23.5M23.5 12.5 12.5 23.5" />
    </SvgIcone>
  );
}

export function IconeStatusNaoInformado(p: PropsIcone) {
  return (
    <SvgIcone nome="status-nao-informado" strokeWidth={3} {...p}>
      <circle cx="18" cy="18" r="15" />
      <path d="M13.5 14A4.5 4.5 0 1 1 20.2 18C18.8 18.8 18 19.6 18 21.2V21.6" />
      <path d="M18 26.2V26.3" strokeWidth={3.6} />
    </SvgIcone>
  );
}

/** Olho aberto (Icons/HerShield-reserva-36x36/mostrar-codigo.svg): ação "Mostrar código". */
export function IconeMostrarCodigo(p: PropsIcone) {
  return (
    <SvgIcone nome="mostrar-codigo" strokeWidth={2.2} {...p}>
      <path d="M1.8 18Q18 -3 34.2 18Q18 39 1.8 18Z" />
      <circle cx="18" cy="18" r="4.9" />
    </SvgIcone>
  );
}

/** Olho riscado (Icons/HerShield-reserva-36x36/ocultar-codigo.svg): ação "Ocultar código". */
export function IconeOcultarCodigo(p: PropsIcone) {
  return (
    <SvgIcone nome="ocultar-codigo" strokeWidth={2.2} {...p}>
      <path d="M4 5 32 31M12 8.7Q24 4 34 18L29.7 22.8M7 12.2 2 18Q11 31 24 27.3M13.2 18.5Q14 23 18.5 23M18 13Q22.5 13 23 17" />
    </SvgIcone>
  );
}
