import { Link } from 'react-router';
import { useModoDiscreto } from '../discreto/useModoDiscreto';
import { BotaoModoDiscreto } from './BotaoModoDiscreto';
import { useCabecalhoFixo } from './useCabecalhoFixo';

/**
 * Cabeçalho de todas as telas públicas: logo, divisor e botão do modo discreto.
 *
 * Fixo no topo (sticky) enquanto a página rola, com o fundo da página. No topo
 * da página fica igual ao mock (90 px, sem linha). Depois de rolar, ganha uma
 * linha inferior de 1 px #A65BC0 (sombra, sem mudar a altura; 3.43:1 sobre o
 * fundo #F2E2E0, WCAG 1.4.11) e fica mais baixo (64 px), para sobrar tela em
 * 320 px. Os alvos continuam com 44 px.
 * O `scroll-padding-top` do `html` (index.css) evita que o foco fique escondido
 * atrás dele (WCAG 2.4.11).
 */
export function Cabecalho() {
  const { icone } = useModoDiscreto();
  const { rolou, compacto } = useCabecalhoFixo();

  return (
    <div
      data-cabecalho-fixo
      className={`sticky top-0 z-20 bg-fundo ${rolou ? 'shadow-[0_1px_0_var(--color-roxo-400)]' : ''}`}
    >
      <header
        className={`mx-auto flex w-full max-w-md items-center justify-between gap-2 px-margem-pagina transition-[min-height] duration-150 motion-reduce:transition-none ${
          compacto ? 'min-h-16' : 'min-h-cabecalho'
        }`}
      >
        <Link to="/" className="foco -mx-1 inline-flex min-h-toque items-center rounded-lg px-1">
          <img
            src={icone('marca.logo')}
            alt="HerShield, página inicial"
            width={144}
            height={48}
            className="h-auto w-32 min-[360px]:w-36"
          />
        </Link>
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="h-6 w-px bg-divisor" />
          <BotaoModoDiscreto />
        </div>
      </header>
    </div>
  );
}
