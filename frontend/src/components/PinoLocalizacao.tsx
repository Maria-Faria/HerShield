/**
 * Pino de localização (mesmo desenho de Icons/localizacao-36x36.svg), em SVG
 * inline para a cor vir do token `pino` (D8, decidido pela usuária em 17/12: #B92C59, em src/design/tokens.ts) via currentColor.
 * Decorativo: o texto do botão diz a ação. É só ilustração; nada aqui lê a
 * localização do aparelho.
 */
export function PinoLocalizacao({ tamanho = 28 }: { tamanho?: number }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 36 36"
      width={tamanho}
      height={tamanho}
      aria-hidden="true"
      focusable="false"
      className="shrink-0 text-pino"
    >
      <g transform="translate(2.57143 0) scale(0.6428571429)">
        <path
          fill="currentColor"
          fillRule="evenodd"
          d="M24 1A21 21 0 0 0 3 22Q3 32 21 52Q24 56 27 52Q45 32 45 22A21 21 0 0 0 24 1M24 13a8 8 0 1 1 0 16a8 8 0 1 1 0-16"
        />
      </g>
    </svg>
  );
}
