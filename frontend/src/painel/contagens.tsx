import type { Valor } from './api';

/**
 * Contagens dos Indicadores (painel.md §8, skill dataviz). Uma série só, em
 * #7B209C, com o número sempre em texto ao lado ("N de M"); sem gráfico
 * Recharts, porque a usuária achou as barras com eixo difíceis de ler.
 */
export type ItemContagem = { nome: string; valor: Valor; de: number };

export const protegido = (v: Valor): v is string => typeof v === 'string';

/** "<5" visível, "menos de 5" para leitor de tela. */
export function MenosDe5() {
  return (
    <>
      <span aria-hidden="true">{'<5'}</span>
      <span className="sr-only">menos de 5</span>
    </>
  );
}

const pct = (v: number, de: number) => (de > 0 ? ` (${Math.round((v / de) * 100)}%)` : '');

/** Tabela simples: cada linha com "N de M (x%)"; o denominador fica em cada linha. */
export function TabelaContagem({ titulo, itens, coluna }: { titulo: string; itens: readonly ItemContagem[]; coluna: string }) {
  return (
    <table className="mt-2 w-full border-collapse text-left text-corpo text-tinta">
      <caption className="sr-only">{titulo}</caption>
      <thead>
        <tr className="border-b-2 border-divisor">
          <th scope="col" className="py-2 pr-2">Situação</th>
          <th scope="col" className="py-2">{coluna}</th>
        </tr>
      </thead>
      <tbody>
        {itens.map((i) => (
          <tr key={i.nome} className="border-b border-divisor">
            <th scope="row" className="py-2 pr-2 font-normal">{i.nome}</th>
            <td className="py-2 tabular-nums">
              {protegido(i.valor) ? <MenosDe5 /> : i.valor} de {i.de}
              {!protegido(i.valor) && pct(i.valor, i.de)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Maior primeiro; "<5" (sempre menor que qualquer número ≥ 5) vai para o fim. */
function ordenar(itens: readonly ItemContagem[]): ItemContagem[] {
  const n = (v: Valor) => (protegido(v) ? -1 : v);
  return [...itens].sort((a, b) => n(b.valor) - n(a.valor) || a.nome.localeCompare(b.nome, 'pt-BR'));
}

/**
 * Lista ranqueada: "Nome" + "N de M relatos aprovados" + barra fina com a
 * trilha do denominador. Valor "<5" não desenha barra (trilha tracejada).
 */
export function ListaContagem({ titulo, itens, unidade }: { titulo: string; itens: readonly ItemContagem[]; unidade: string }) {
  const lista = ordenar(itens);
  if (lista.length === 0) return <p className="mt-2 text-corpo text-tinta-suave">Sem dados no período.</p>;
  return (
    <ul aria-label={titulo} className="mt-2 flex flex-col gap-3">
      {lista.map((i) => {
        const oculto = protegido(i.valor);
        const largura = !oculto && i.de > 0 ? `${Math.round(((i.valor as number) / i.de) * 100)}%` : '0%';
        return (
          <li key={i.nome} className="min-w-0">
            <p className="flex flex-col text-corpo text-tinta">
              <span className="min-w-0 break-words font-bold">{i.nome}</span>
              <span className="tabular-nums">
                {oculto ? <MenosDe5 /> : i.valor} de {i.de} {unidade}
                {!oculto && pct(i.valor as number, i.de)}
              </span>
            </p>
            <div
              aria-hidden="true"
              className={`mt-1 h-2.5 w-full overflow-hidden rounded ${oculto ? 'border border-dashed border-roxo-700 bg-transparent' : 'bg-lilas-200'}`}
            >
              {!oculto && <div className="h-full rounded bg-roxo-700" style={{ width: largura }} />}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
