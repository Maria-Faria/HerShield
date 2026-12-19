import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { BotaoPrimario } from '../../components/Botoes';
import { IconeStatusDisponivel, IconeStatusIndisponivel, IconeStatusNaoInformado } from '../../components/IconesTela';
import { carregarPontos, invalidarPontos, RECURSOS_BANHEIRO, statusRecurso, type PontoApoio } from '../../dados/pontos';
import { apiPainel, ErroPainel, mensagemComum, type StatusRecursoApi } from '../api';
import { ErroCarga, EsqueletoPainel, ResultadoPainel, SeletorPontoAdmin, TituloPainel } from '../componentes';
import { useAdmin } from '../SessaoPainel';

/** Banheiro (painel.md §6): 3 estados por recurso; o PATCH leva só o que mudou. */
const OPCOES: { valor: StatusRecursoApi; rotulo: string; Icone: typeof IconeStatusDisponivel; marcada: string }[] = [
  { valor: 'disponivel', rotulo: 'Disponível', Icone: IconeStatusDisponivel, marcada: 'has-[:checked]:bg-disponivel-fundo has-[:checked]:text-disponivel-texto has-[:checked]:border-disponivel-texto' },
  { valor: 'indisponivel', rotulo: 'Indisponível', Icone: IconeStatusIndisponivel, marcada: 'has-[:checked]:bg-indisponivel-fundo has-[:checked]:text-indisponivel-texto has-[:checked]:border-indisponivel-texto' },
  { valor: 'nao_informado', rotulo: 'Não informado', Icone: IconeStatusNaoInformado, marcada: 'has-[:checked]:bg-nao-informado-fundo has-[:checked]:text-nao-informado-texto has-[:checked]:border-nao-informado-texto' },
];

type Mapa = Record<string, StatusRecursoApi>;
const doPonto = (p: PontoApoio): Mapa =>
  Object.fromEntries(RECURSOS_BANHEIRO.map((r) => [r.id, statusRecurso(p.banheiro.recursos?.[r.id])]));

export function Banheiro() {
  const admin = useAdmin();
  const [pontos, setPontos] = useState<readonly PontoApoio[] | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [pontoId, setPontoId] = useState(admin.ponto_id ?? '');
  const [salvo, setSalvo] = useState<Mapa>({});
  const [marcado, setMarcado] = useState<Mapa>({});
  const [enviando, setEnviando] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; titulo: string; texto: string } | null>(null);

  const carregar = useCallback(() => {
    setFalhou(false);
    setPontos(null);
    carregarPontos()
      .then((lista) => {
        const visiveis = admin.ponto_id ? lista.filter((p) => p.id === admin.ponto_id) : lista;
        setPontos(visiveis);
        setPontoId((atual) => (visiveis.some((p) => p.id === atual) ? atual : ([...visiveis].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))[0]?.id ?? '')));
      })
      .catch(() => setFalhou(true));
  }, [admin.ponto_id]);
  useEffect(carregar, [carregar]);

  const ponto = pontos?.find((p) => p.id === pontoId) ?? null;
  useEffect(() => {
    if (!ponto) return;
    const m = doPonto(ponto);
    setSalvo(m);
    setMarcado(m);
  }, [ponto]);

  const alterados = Object.keys(marcado).filter((id) => marcado[id] !== salvo[id]);

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (enviando || !ponto) return;
    if (alterados.length === 0) {
      setMsg({ ok: true, titulo: 'Nada para salvar.', texto: 'Nenhum item foi alterado.' });
      return;
    }
    setMsg(null);
    setEnviando(true);
    try {
      const r = await apiPainel.recursos(ponto.id, Object.fromEntries(alterados.map((id) => [id, marcado[id]])));
      const novo = { ...salvo };
      for (const x of r.recursos ?? []) novo[x.id] = x.status;
      setSalvo(novo);
      setMarcado(novo);
      invalidarPontos();
      setMsg({
        ok: true,
        titulo: 'Banheiro atualizado.',
        texto: `${alterados.length} ${alterados.length === 1 ? 'item alterado' : 'itens alterados'}. A página pública já mostra a mudança.`,
      });
    } catch (falha) {
      if (falha instanceof ErroPainel && falha.status === 401) return;
      const f = falha instanceof ErroPainel ? falha : null;
      const texto =
        f?.erro === 'recurso_invalido'
          ? 'Um dos itens não existe mais. Atualize a página e tente de novo.'
          : f?.erro === 'outro_ponto'
            ? 'Você só pode mexer no banheiro do seu ponto.'
            : f?.erro === 'sem_banheiro'
              ? 'Este ponto não tem banheiro cadastrado.'
              : mensagemComum(falha, 'Sem conexão. Nada foi salvo. Tente de novo.');
      setMsg({ ok: false, titulo: 'Não foi possível salvar', texto });
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      <TituloPainel texto="Banheiro" />
      <p className="mt-2 text-corpo text-tinta">Marque o que está funcionando hoje. Na dúvida, use Não informado.</p>
      {falhou ? (
        <ErroCarga aoTentar={carregar} />
      ) : !pontos ? (
        <EsqueletoPainel />
      ) : !ponto ? (
        <p className="mt-4 rounded-cartao bg-superficie p-4 text-corpo text-tinta">Nenhum ponto encontrado.</p>
      ) : (
        <>
          {admin.geral ? (
            <SeletorPontoAdmin
              pontos={pontos}
              valor={pontoId}
              aoMudar={(id) => {
                setPontoId(id);
                setMsg(null);
              }}
            />
          ) : (
            <p className="mt-2 text-corpo font-bold text-tinta">{ponto.nome}</p>
          )}
          {ponto.banheiro.possui !== true ? (
            <p className="mt-4 rounded-cartao bg-superficie p-4 text-corpo text-tinta">
              {ponto.banheiro.possui === false ? 'Este ponto não tem banheiro cadastrado.' : 'Não sabemos se este ponto tem banheiro.'}
            </p>
          ) : (
            <form noValidate onSubmit={salvar} className="mt-4 flex flex-col gap-4">
              {RECURSOS_BANHEIRO.map((r) => (
                <fieldset key={r.id} className="min-w-0 rounded-cartao bg-superficie p-4">
                  <legend className="float-left mb-2 w-full min-w-0 break-words text-lg font-bold text-tinta">
                    {r.nome}
                    {marcado[r.id] !== salvo[r.id] && (
                      <span className="ml-2 inline-block rounded-full bg-lilas-100 px-2 text-cabecalho font-bold text-tinta">Alterado</span>
                    )}
                  </legend>
                  <div className="clear-left flex flex-col gap-2 sm:flex-row">
                    {OPCOES.map(({ valor, rotulo, Icone, marcada }) => (
                      <label
                        key={valor}
                        className={`flex min-h-12 flex-1 cursor-pointer items-center gap-2 rounded-xl border-2 border-borda-campo bg-white px-3 text-corpo text-tinta has-[:checked]:font-bold has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-foco ${marcada}`}
                      >
                        <input
                          type="radio"
                          name={`recurso-${r.id}`}
                          value={valor}
                          checked={marcado[r.id] === valor}
                          onChange={() => {
                            setMarcado((m) => ({ ...m, [r.id]: valor }));
                            setMsg(null);
                          }}
                          className="sr-only"
                        />
                        <Icone tamanho={24} className="shrink-0" />
                        {rotulo}
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
              <BotaoPrimario type="submit" grande aria-disabled={enviando || undefined}>
                {enviando ? 'Salvando…' : 'Salvar alterações'}
              </BotaoPrimario>
              <p className="text-corpo text-tinta-suave">Alterações não salvas se perdem ao trocar de tela.</p>
            </form>
          )}
          {msg && (
            <ResultadoPainel variante={msg.ok ? 'disponivel' : 'indisponivel'} icone={msg.ok ? 'visto' : 'x'} titulo={msg.titulo} alerta={!msg.ok}>
              {msg.texto}
            </ResultadoPainel>
          )}
        </>
      )}
    </>
  );
}
