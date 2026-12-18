/**
 * Passos de retirada (design system 4.16). `role="list"` devolve a semântica
 * de lista que o Safari tira quando não há marcador. O número é texto
 * visível, lido junto com o passo.
 */
export function PassosRetirada({ passos }: { passos: readonly string[] }) {
  return (
    <ol role="list" className="flex list-none flex-col gap-2">
      {passos.map((passo, i) => (
        <li key={passo} className="flex items-center gap-3 text-lg text-tinta">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-lilas-200 text-xl font-bold text-destaque">
            {i + 1}
          </span>
          <span>{passo}</span>
        </li>
      ))}
    </ol>
  );
}
