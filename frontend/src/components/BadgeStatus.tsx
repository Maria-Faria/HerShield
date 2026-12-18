import { IconeStatusDisponivel, IconeStatusIndisponivel, IconeStatusNaoInformado } from './IconesTela';

export type VarianteStatus = 'disponivel' | 'indisponivel' | 'nao_informado';

const VARIANTES = {
  disponivel: { classe: 'bg-disponivel-fundo text-disponivel-texto', Icone: IconeStatusDisponivel },
  indisponivel: { classe: 'bg-indisponivel-fundo text-indisponivel-texto', Icone: IconeStatusIndisponivel },
  // Propositalmente cinza e com "?": "não informado" nunca parece "disponível".
  nao_informado: { classe: 'bg-nao-informado-fundo text-nao-informado-texto', Icone: IconeStatusNaoInformado },
} as const;

/** Pílula de status com ícone + texto, nunca só cor (design system 4.11). Não é interativa. */
export function BadgeStatus({ variante, children }: { variante: VarianteStatus; children: string }) {
  const { classe, Icone } = VARIANTES[variante];
  return (
    <span
      data-status={variante}
      className={`inline-flex min-h-8 items-center gap-1.5 self-start rounded-full px-3 text-corpo font-bold ${classe}`}
    >
      <Icone tamanho={20} className="shrink-0" />
      <span>{children}</span>
    </span>
  );
}
