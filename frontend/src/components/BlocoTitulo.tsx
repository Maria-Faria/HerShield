import type { ReactNode } from 'react';
import { TituloTela } from './TituloTela';

type Props = {
  id: string;
  tituloDocumento: string;
  alinhamento?: 'centro' | 'esquerda';
  /** Classes de tamanho do bloco e do título, quando o layout da tela pede outro tamanho. */
  classeBloco?: string;
  classeTitulo?: string;
  children: ReactNode;
};

/** Bloco lilás com o <h1> da tela (design system 4.3 e 4.7). */
export function BlocoTitulo({
  id,
  tituloDocumento,
  alinhamento = 'centro',
  classeBloco,
  classeTitulo = 'text-titulo-tela',
  children,
}: Props) {
  const esquerda = alinhamento === 'esquerda';
  return (
    <section
      aria-labelledby={id}
      className={`rounded-bloco bg-lilas-100 ${classeBloco ?? (esquerda ? 'px-5 py-5 min-[400px]:px-9' : 'px-4 py-8')}`}
    >
      <TituloTela
        id={id}
        tituloDocumento={tituloDocumento}
        className={`${classeTitulo} break-words text-tinta ${esquerda ? 'text-left' : 'text-center'}`}
      >
        {children}
      </TituloTela>
    </section>
  );
}
