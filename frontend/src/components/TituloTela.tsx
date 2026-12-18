import { useEffect, useRef, type ReactNode } from 'react';
import { useLocation } from 'react-router';

type Props = {
  id?: string;
  /** Texto de document.title, neutro nos dois modos (ex.: "Início"). */
  tituloDocumento: string;
  className?: string;
  children: ReactNode;
};

/**
 * <h1> da tela. Atualiza document.title e, quando a usuária chega pela
 * navegação da SPA (não no primeiro carregamento), leva o foco ao título.
 * tabIndex -1: recebe foco por código, mas não entra na ordem do Tab.
 */
export function TituloTela({ id, tituloDocumento, className, children }: Props) {
  const ref = useRef<HTMLHeadingElement>(null);
  const { key } = useLocation();

  useEffect(() => {
    document.title = `${tituloDocumento} · HerShield`;
  }, [tituloDocumento]);

  useEffect(() => {
    if (key !== 'default') ref.current?.focus();
  }, [key]);

  return (
    <h1 ref={ref} id={id} tabIndex={-1} className={`focus:outline-hidden ${className ?? ''}`}>
      {children}
    </h1>
  );
}
