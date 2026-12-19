import { useCallback, useEffect, useRef, useState } from 'react';
import { BadgeStatus } from '../../components/BadgeStatus';
import { BotaoPrimario } from '../../components/Botoes';
import { BotaoSecundario } from '../../components/BotaoSecundario';
import { apiPainel, ErroPainel, mensagemComum, type Relato } from '../api';
import { ErroCarga, EsqueletoPainel, GrupoRadio, TituloPainel } from '../componentes';

/**
 * Relatos (painel.md §7), só para o admin geral. O texto da pessoa entra só
 * como texto do React (nunca HTML) e some do estado assim que a API confirma
 * a moderação.
 */
type Filtro = 'pendentes' | 'moderados' | 'todos';

const PARTES = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo',
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  hourCycle: 'h23',
});
export function dataRelato(iso: string): string {
  const p = Object.fromEntries(PARTES.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.day}/${p.month}, ${p.hour}h`;
}

export function Relatos() {
  const [lista, setLista] = useState<Relato[] | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [filtro, setFiltro] = useState<Filtro>('pendentes');
  const [aviso, setAviso] = useState('');
  const [erros, setErros] = useState<Record<number, string>>({});
  const contador = useRef<HTMLParagraphElement>(null);
  const titulos = useRef(new Map<number, HTMLHeadingElement>());
  const focarDepois = useRef<number | 'contador' | null>(null);

  const carregar = useCallback(() => {
    setFalhou(false);
    setLista(null);
    apiPainel
      .relatos()
      .then((r) => setLista(r.relatos))
      .catch((e) => {
        if (!(e instanceof ErroPainel && e.status === 401)) setFalhou(true);
      });
  }, []);
  useEffect(carregar, [carregar]);

  const visiveis =
    lista?.filter((r) => filtro === 'todos' || (filtro === 'pendentes') === (r.status_moderacao === 'pendente')) ?? [];

  useEffect(() => {
    const alvo = focarDepois.current;
    if (alvo === null) return;
    focarDepois.current = null;
    if (alvo === 'contador') contador.current?.focus();
    else titulos.current.get(alvo)?.focus();
  });

  async function moderar(r: Relato, status: 'aprovado' | 'rejeitado') {
    const idx = visiveis.findIndex((x) => x.id === r.id);
    setErros(({ [r.id]: _, ...resto }) => resto);
    try {
      const resp = await apiPainel.moderar(r.id, status);
      // Próximo cartão (ou o contador) recebe o foco.
      const restantes = filtro === 'pendentes' ? visiveis.filter((x) => x.id !== r.id) : visiveis;
      const prox = filtro === 'pendentes' ? restantes[idx] : visiveis[idx + 1];
      focarDepois.current = prox ? prox.id : 'contador';
      setLista((l) =>
        l?.map((x) =>
          x.id === r.id
            ? { ...x, status_moderacao: resp.status_moderacao, descricao: null, especificar_outros: null, moderado_em: x.moderado_em ?? new Date().toISOString() }
            : x,
        ) ?? null,
      );
      setAviso(status === 'aprovado' ? 'Relato aprovado.' : 'Relato rejeitado.');
    } catch (falha) {
      if (falha instanceof ErroPainel && falha.status === 401) return;
      const f = falha instanceof ErroPainel ? falha : null;
      if (f?.status === 404) {
        setAviso('Este relato não existe mais (pode ter sido apagado pelo prazo de guarda). A lista foi atualizada.');
        carregar();
        return;
      }
      setErros((e) => ({
        ...e,
        [r.id]: f?.status === 400 ? 'Não foi possível moderar. Tente de novo.' : mensagemComum(falha, 'Sem conexão. O relato continua pendente.'),
      }));
    }
  }

  const pendentes = lista?.filter((r) => r.status_moderacao === 'pendente').length ?? 0;

  return (
    <>
      <TituloPainel texto="Relatos de dificuldade" />
      <p className="mt-2 text-corpo text-tinta">
        Leia, aprove ou rejeite. Ao moderar, o texto escrito pela pessoa é apagado. Ficam só o ponto, as categorias e a data, que entram nos números.
      </p>
      <p role="status" className="sr-only">
        {aviso}
      </p>
      {falhou ? (
        <ErroCarga aoTentar={carregar} />
      ) : !lista ? (
        <EsqueletoPainel />
      ) : (
        <>
          <div className="mt-4">
            <GrupoRadio
              legenda="Mostrar"
              nome="filtro"
              emLinha
              valor={filtro}
              aoMudar={setFiltro}
              opcoes={[
                { valor: 'pendentes', rotulo: 'Pendentes' },
                { valor: 'moderados', rotulo: 'Moderados' },
                { valor: 'todos', rotulo: 'Todos' },
              ]}
            />
          </div>
          <p ref={contador} tabIndex={-1} className="mt-4 text-corpo font-bold text-tinta focus:outline-hidden">
            {pendentes} pendentes de {lista.length}
          </p>
          {visiveis.length === 0 ? (
            <p className="mt-3 rounded-cartao bg-superficie p-4 text-corpo text-tinta">
              {filtro === 'pendentes'
                ? 'Nenhum relato para moderar agora.'
                : lista.length === 0
                  ? 'Ainda não chegou nenhum relato.'
                  : 'Nenhum relato moderado ainda.'}
            </p>
          ) : (
            <ul className="mt-3 flex flex-col gap-3">
              {visiveis.map((r) => (
                <li key={r.id}>
                  <CartaoRelato
                    relato={r}
                    erro={erros[r.id]}
                    refTitulo={(el) => {
                      if (el) titulos.current.set(r.id, el);
                      else titulos.current.delete(r.id);
                    }}
                    aoModerar={(s) => void moderar(r, s)}
                  />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}

function CartaoRelato({
  relato: r,
  erro,
  refTitulo,
  aoModerar,
}: {
  relato: Relato;
  erro?: string;
  refTitulo: (el: HTMLHeadingElement | null) => void;
  aoModerar: (s: 'aprovado' | 'rejeitado') => void;
}) {
  const data = dataRelato(r.criado_em);
  const contexto = `relato de ${r.ponto_nome}, ${data}`;
  const pendente = r.status_moderacao === 'pendente';
  return (
    <article className="flex flex-col gap-3 rounded-cartao bg-superficie p-4">
      <div>
        <h2 ref={refTitulo} tabIndex={-1} className="text-2xl font-bold text-tinta focus:outline-hidden">
          {r.ponto_nome}
        </h2>
        <p className="text-corpo text-tinta-suave">Recebido em {data}</p>
      </div>
      {!pendente && (
        <BadgeStatus variante={r.status_moderacao === 'aprovado' ? 'disponivel' : 'indisponivel'}>
          {r.status_moderacao === 'aprovado' ? 'Aprovado' : 'Rejeitado'}
        </BadgeStatus>
      )}
      <ul aria-label="Categorias" className="flex flex-wrap gap-2">
        {r.categorias.map((c) => (
          <li key={c.id} className="rounded-full bg-lilas-100 px-3 py-1 text-corpo text-tinta">
            {c.nome}
          </li>
        ))}
      </ul>
      {pendente ? (
        <>
          {r.especificar_outros && <Texto rotulo="Especificação (Outros)" texto={r.especificar_outros} />}
          {r.descricao ? <Texto rotulo="Descrição" texto={r.descricao} /> : <p className="text-corpo text-tinta-suave">Sem descrição.</p>}
        </>
      ) : (
        <p className="text-corpo text-tinta-suave">Texto apagado após a moderação.</p>
      )}
      <div className="flex flex-col gap-2 min-[360px]:flex-row">
        {(pendente || r.status_moderacao === 'rejeitado') && (
          <BotaoPrimario onClick={() => aoModerar('aprovado')} className="flex-1">
            {pendente ? 'Aprovar' : 'Mudar para aprovado'}
            {' '}<span className="sr-only">{contexto}</span>
          </BotaoPrimario>
        )}
        {(pendente || r.status_moderacao === 'aprovado') && (
          <div className="flex-1">
            <BotaoSecundario onClick={() => aoModerar('rejeitado')}>
              {pendente ? 'Rejeitar' : 'Mudar para rejeitado'}
              {' '}<span className="sr-only">{contexto}</span>
            </BotaoSecundario>
          </div>
        )}
      </div>
      {erro && (
        <p role="alert" className="text-corpo font-bold text-perigo">
          {erro}
        </p>
      )}
    </article>
  );
}

function Texto({ rotulo, texto }: { rotulo: string; texto: string }) {
  return (
    <div>
      <p className="text-corpo font-bold text-tinta">{rotulo}</p>
      <blockquote className="mt-1 rounded-xl border border-borda-cartao bg-white p-3 text-corpo whitespace-pre-wrap text-tinta [overflow-wrap:anywhere]">
        {texto}
      </blockquote>
    </div>
  );
}
