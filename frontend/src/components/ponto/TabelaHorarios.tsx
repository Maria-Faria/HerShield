import type { LinhaHorario } from '../../pages/kits/horario';

/**
 * Horários da semana (design system 4.21, D22). A linha de hoje leva
 * " (hoje)" e negrito: texto + peso, nunca só cor.
 */
export function TabelaHorarios({ id, linhas }: { id: string; linhas: readonly LinhaHorario[] }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="text-2xl font-bold text-tinta">
        Horários
      </h2>
      <dl className="rounded-cartao bg-superficie">
        {linhas.map((l) => (
          <div
            key={l.dia}
            data-hoje={l.hoje || undefined}
            className={`flex min-h-11 flex-wrap items-center justify-between gap-x-3 border-t border-borda-cartao px-4 py-2 text-lg text-tinta first:border-t-0 ${l.hoje ? 'font-bold' : ''}`}
          >
            <dt>
              {l.dia}
              {l.hoje && ' (hoje)'}
            </dt>
            <dd>{l.valor}</dd>
          </div>
        ))}
      </dl>
      <p className="text-corpo text-tinta-suave">Horário de Brasília.</p>
    </section>
  );
}
