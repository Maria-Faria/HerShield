import type { ReactNode, Ref } from 'react';
import { Link } from 'react-router';

type Comum = {
  /** Ícone decorativo à esquerda do texto. */
  icone?: ReactNode;
  children: ReactNode;
};

/** Leva a outra tela (link). */
type ComoLink = Comum & { to: string; ref?: Ref<HTMLAnchorElement>; onClick?: never };
/** Age na mesma tela (ex.: "Escolher este ponto", design system 4.19). */
type ComoBotao = Comum & { onClick: () => void; ref?: Ref<HTMLButtonElement>; to?: never };

const CLASSE =
  'foco flex min-h-botao w-full items-center justify-center gap-2 rounded-cartao border-2 border-borda-secundario bg-white px-4 py-2 text-botao text-tinta transition-colors duration-150 hover:bg-superficie active:bg-lilas-100 motion-reduce:transition-none';

/**
 * Botão secundário (design system 4.5): fundo branco, borda #C58AD9 (D7,
 * exceção aceita porque sempre tem texto visível).
 */
export function BotaoSecundario(props: ComoLink | ComoBotao) {
  const conteudo = (
    <>
      {props.icone}
      <span>{props.children}</span>
    </>
  );
  if (props.to !== undefined) {
    return (
      <Link ref={props.ref} to={props.to} className={CLASSE}>
        {conteudo}
      </Link>
    );
  }
  return (
    <button ref={props.ref} type="button" onClick={props.onClick} className={CLASSE}>
      {conteudo}
    </button>
  );
}
