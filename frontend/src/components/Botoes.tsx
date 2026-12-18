import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';
import { Link } from 'react-router';

const BASE_PRIMARIO =
  'foco flex w-full items-center justify-center bg-destaque px-4 py-2 text-center text-white transition-colors duration-150 hover:bg-marca-ameixa active:bg-marca-ameixa motion-reduce:transition-none';
/** Tamanho padrão: 44 px no mínimo, raio 12 px, texto de 18 px. */
const CLASSE_PRIMARIO = `${BASE_PRIMARIO} min-h-toque rounded-xl text-botao`;
/**
 * Variante `grande` ("Reservar 1 kit", design system 4.12): 52 px de altura,
 * raio 14 px e texto de 22 px, medidos em Screens/Support Place details.png.
 */
const CLASSE_GRANDE = `${BASE_PRIMARIO} min-h-13 rounded-[0.875rem] text-[1.375rem] leading-7 font-bold`;

/** Botão primário que navega (design system 4.12): roxo, texto branco, 44 px no mínimo. */
export function LinkPrimario({
  to,
  state,
  children,
  onClick,
}: {
  to: string;
  /** State do React Router (não aparece na URL). */
  state?: unknown;
  children: ReactNode;
  onClick?: () => void;
}) {
  return (
    <Link to={to} state={state} onClick={onClick} className={CLASSE_PRIMARIO}>
      {children}
    </Link>
  );
}

/** Botão primário que age na mesma tela. */
export function BotaoPrimario({
  ref,
  className,
  grande = false,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { ref?: Ref<HTMLButtonElement>; grande?: boolean }) {
  return (
    <button
      ref={ref}
      type="button"
      className={`${grande ? CLASSE_GRANDE : CLASSE_PRIMARIO} ${className ?? ''}`}
      {...props}
    />
  );
}

/** Botão com cara de link (ex.: "Limpar escolha"), alvo de 44 px. */
export function BotaoTexto({
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { ref?: Ref<HTMLButtonElement> }) {
  return (
    <button
      type="button"
      className={`foco inline-flex min-h-toque items-center rounded-lg px-2 text-corpo font-medium text-tinta underline underline-offset-4 transition-colors duration-150 hover:bg-lilas-100 motion-reduce:transition-none ${className ?? ''}`}
      {...props}
    />
  );
}

/**
 * Link de texto (design system 4.12). Variante `destaque` ("Escolher outro
 * ponto"): roxo, 20 px, 700, centralizado, como no layout; o alvo de toque tem
 * 44 px (no layout o texto tinha ≈ 24 px de altura, correção 1).
 */
export function LinkTexto({
  to,
  destaque = false,
  className,
  children,
}: {
  to: string;
  destaque?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const visual = destaque
    ? 'px-3 text-xl font-bold text-destaque'
    : 'px-2 text-corpo font-medium text-tinta';
  return (
    <Link
      to={to}
      className={`foco inline-flex min-h-toque items-center justify-center rounded-lg underline underline-offset-4 transition-colors duration-150 hover:bg-lilas-100 motion-reduce:transition-none ${visual} ${className ?? ''}`}
    >
      {children}
    </Link>
  );
}
