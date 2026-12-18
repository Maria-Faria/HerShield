import type { ReactNode } from 'react';

/** Caixa de informação (design system 4.17): ícone decorativo + texto, centralizados. Não é interativa. */
export function CaixaInfo({ icone, children }: { icone: ReactNode; children: ReactNode }) {
  return (
    <p className="flex min-h-[3.125rem] items-center justify-center gap-4 rounded-xl bg-superficie px-4 py-2 text-center text-lg text-tinta">
      {icone}
      <span>{children}</span>
    </p>
  );
}
