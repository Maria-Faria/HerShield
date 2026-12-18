import { Link } from 'react-router';
import { IconeSeta } from './IconesMenu';

/**
 * Volta para uma tela FIXA (não history.back(): a pessoa pode ter chegado por link direto).
 * A seta é decorativa; o texto "Voltar" dá o nome.
 */
export function LinkVoltar({ to, state }: { to: string; state?: unknown }) {
  return (
    <Link
      to={to}
      state={state}
      className="foco -ml-2 inline-flex min-h-toque items-center gap-1 self-start rounded-lg px-2 text-botao font-medium text-tinta transition-colors duration-150 hover:bg-lilas-100 motion-reduce:transition-none"
    >
      <IconeSeta tamanho={24} className="shrink-0 rotate-180 text-icone" />
      <span>Voltar</span>
    </Link>
  );
}
