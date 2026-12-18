import { RECURSOS_BANHEIRO, statusRecurso, type Banheiro, type StatusRecurso } from '../../dados/pontos';
import { ROTAS } from '../../rotas';
import { BadgeStatus } from '../BadgeStatus';
import { LinkTexto } from '../Botoes';

const ROTULO_STATUS: Record<StatusRecurso, string> = {
  disponivel: 'Disponível',
  indisponivel: 'Indisponível',
  nao_informado: 'Não informado',
};

/**
 * Seção "Banheiro" (design system 4.20, D21). Mostra só o NOME de cada
 * recurso, nunca a descrição do catálogo (a da Lixeira cita "absorventes").
 * true / false / null → Disponível / Indisponível / Não informado; `null`
 * nunca vira "Disponível". Ordem fixa, sem reordenar por status.
 */
export function ListaRecursos({ id, banheiro }: { id: string; banheiro: Banheiro }) {
  let conteudo;
  if (banheiro.possui === false) {
    conteudo = (
      <div className="flex flex-col items-start gap-2 text-lg text-tinta">
        <BadgeStatus variante="indisponivel">Sem banheiro</BadgeStatus>
        <p>Este ponto não tem banheiro.</p>
        <LinkTexto to={ROTAS.banheiros} className="-ml-2">
          Ver pontos com banheiro
        </LinkTexto>
      </div>
    );
  } else if (banheiro.possui === null) {
    conteudo = <BadgeStatus variante="nao_informado">Banheiro: não informado</BadgeStatus>;
  } else {
    conteudo = (
      <ul className="rounded-cartao bg-superficie">
        {RECURSOS_BANHEIRO.map((r) => {
          const status = statusRecurso(banheiro.recursos?.[r.id]);
          return (
            <li
              key={r.id}
              data-recurso={r.id}
              className="flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-borda-cartao px-4 py-2 text-lg text-tinta first:border-t-0"
            >
              <span>
                {r.nome}
                <span className="sr-only">: </span>
              </span>
              <BadgeStatus variante={status}>{ROTULO_STATUS[status]}</BadgeStatus>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="text-2xl font-bold text-tinta">
        Banheiro
      </h2>
      {conteudo}
    </section>
  );
}
