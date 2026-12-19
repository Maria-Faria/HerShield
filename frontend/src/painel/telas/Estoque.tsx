import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { BotaoPrimario } from '../../components/Botoes';
import { invalidarPontos } from '../../dados/pontos';
import { apiPainel, ErroPainel, mensagemComum, type EstoquePonto, type Situacao } from '../api';
import { CartaoKpi, ErroCarga, EsqueletoPainel, GrupoRadio, ResultadoPainel, SeletorPontoAdmin, TituloPainel } from '../componentes';
import { useAdmin } from '../SessaoPainel';

/** Estoque (painel.md §5): reposição e ajuste, com o saldo de GET /api/admin/estoque. */
type Tipo = 'reposicao' | 'ajuste';
type Msg = { ok: boolean; titulo: string; texto: string };
const MAX = 10000;

export function Estoque() {
  const admin = useAdmin();
  const [pontos, setPontos] = useState<EstoquePonto[] | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [pontoId, setPontoId] = useState('');
  const [tipo, setTipo] = useState<Tipo>('reposicao');
  const [sentido, setSentido] = useState<'somar' | 'tirar'>('somar');
  const [qtd, setQtd] = useState('');
  const [erroQtd, setErroQtd] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [msg, setMsg] = useState<Msg | null>(null);
  const campo = useRef<HTMLInputElement>(null);

  const carregar = useCallback(() => {
    setFalhou(false);
    setPontos(null);
    apiPainel
      .estoque()
      .then((r) => {
        setPontos(r.pontos);
        setPontoId((atual) => (r.pontos.some((p) => p.ponto_id === atual) ? atual : ([...r.pontos].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))[0]?.ponto_id ?? '')));
      })
      .catch((e) => {
        if (!(e instanceof ErroPainel && e.status === 401)) setFalhou(true);
      });
  }, []);
  useEffect(carregar, [carregar]);

  const atual = pontos?.find((p) => p.ponto_id === pontoId) ?? null;
  const n = Number(qtd);
  const valido = /^\d+$/.test(qtd) && n >= 1 && n <= MAX;
  const q = tipo === 'ajuste' && sentido === 'tirar' ? -n : n;

  function atualizar(s: Situacao) {
    setPontos((lista) => lista?.map((p) => (p.ponto_id === s.ponto_id ? { ...p, ...s } : p)) ?? null);
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (enviando || !atual) return;
    setMsg(null);
    if (!valido) {
      setErroQtd(true);
      campo.current?.focus();
      return;
    }
    setErroQtd(false);
    setEnviando(true);
    try {
      const s = await apiPainel.movimentar(atual.ponto_id, tipo, q);
      atualizar(s);
      invalidarPontos();
      const resumo = `No ponto agora: ${s.saldo_fisico} · reservados: ${s.reservas_ativas} · disponíveis: ${s.kits_disponiveis}.`;
      setMsg(
        tipo === 'reposicao'
          ? { ok: true, titulo: 'Reposição registrada.', texto: `+${n} kits. ${resumo}` }
          : { ok: true, titulo: 'Contagem corrigida.', texto: `${q > 0 ? '+' : '−'}${n} kits. ${resumo}` },
      );
      setQtd('');
    } catch (falha) {
      if (falha instanceof ErroPainel && falha.status === 401) return;
      const f = falha instanceof ErroPainel ? falha : null;
      if (f?.erro === 'abaixo_das_reservas') {
        const s = typeof f.corpo?.saldo_fisico === 'number' ? f.corpo.saldo_fisico : null;
        const r = typeof f.corpo?.reservas_ativas === 'number' ? f.corpo.reservas_ativas : null;
        if (s !== null && r !== null) atualizar({ ponto_id: atual.ponto_id, saldo_fisico: s, reservas_ativas: r, kits_disponiveis: Math.max(0, s - r) });
        setMsg({
          ok: false,
          titulo: 'Não dá para tirar tantos kits',
          texto:
            s !== null && r !== null
              ? `Há ${r} kits reservados que ainda podem ser retirados. O estoque não pode ficar abaixo disso. Tire no máximo ${Math.max(0, s - r)} kits ou espere as reservas vencerem.`
              : 'O estoque não pode ficar abaixo dos kits já reservados.',
        });
        setErroQtd(true);
        campo.current?.focus();
        return;
      }
      const texto =
        f?.status === 400
          ? 'Não foi possível registrar. Confira os campos.'
          : f?.status === 404
            ? 'Este ponto não existe mais. Atualize a página.'
            : f?.erro === 'outro_ponto'
              ? 'Você só pode mexer no estoque do seu ponto.'
              : mensagemComum(falha, 'Sem conexão. Nada foi registrado. Tente de novo.');
      setMsg({ ok: false, titulo: 'Não foi possível registrar', texto });
    } finally {
      setEnviando(false);
    }
  }

  const passo = (d: number) => setQtd(String(Math.min(MAX, Math.max(1, (valido ? n : 0) + d))));

  return (
    <>
      <TituloPainel texto="Estoque de kits" />
      {falhou ? (
        <ErroCarga aoTentar={carregar} />
      ) : !pontos ? (
        <EsqueletoPainel />
      ) : !atual ? (
        <p className="mt-4 rounded-cartao bg-superficie p-4 text-corpo text-tinta">Nenhum ponto com estoque cadastrado.</p>
      ) : (
        <>
          {admin.geral && (
            <>
              <h2 className="mt-4 text-2xl font-bold text-tinta">Estoque por ponto</h2>
              <div className="mt-2 overflow-x-auto rounded-cartao bg-white">
                <table className="w-full border-collapse text-left text-corpo text-tinta">
                  <caption className="sr-only">Estoque por ponto agora</caption>
                  <thead>
                    <tr className="border-b-2 border-divisor">
                      <th scope="col" className="whitespace-nowrap px-1.5 py-2 text-cabecalho font-bold sm:px-2 sm:text-corpo align-bottom">Ponto</th>
                      <th scope="col" className="whitespace-nowrap px-1.5 py-2 text-cabecalho font-bold sm:px-2 sm:text-corpo text-right align-bottom">Total</th>
                      <th scope="col" className="whitespace-nowrap px-1.5 py-2 text-cabecalho font-bold sm:px-2 sm:text-corpo text-right align-bottom">Reservados</th>
                      <th scope="col" className="whitespace-nowrap px-1.5 py-2 text-cabecalho font-bold sm:px-2 sm:text-corpo text-right align-bottom">Disponíveis</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...pontos].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')).map((p) => (
                      <tr key={p.ponto_id} className="border-b border-divisor last:border-0">
                        <th scope="row" className="min-w-0 break-words px-1.5 py-2 font-normal sm:px-2">{p.nome}</th>
                        <td className="px-1.5 py-2 text-right tabular-nums sm:px-2">{p.saldo_fisico}</td>
                        <td className="px-1.5 py-2 text-right tabular-nums sm:px-2">{p.reservas_ativas}</td>
                        <td className="px-1.5 py-2 text-right tabular-nums sm:px-2">{p.kits_disponiveis}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <h2 className="mt-6 text-2xl font-bold text-tinta">Registrar entrada ou correção</h2>
            </>
          )}
          {admin.geral ? (
            <SeletorPontoAdmin
              pontos={pontos.map((p) => ({ id: p.ponto_id, nome: p.nome }))}
              valor={pontoId}
              aoMudar={(id) => {
                setPontoId(id);
                setMsg(null);
              }}
            />
          ) : (
            <p className="mt-2 text-corpo font-bold text-tinta">{atual.nome}</p>
          )}
          {!admin.geral && (
            <>
              <h2 className="mt-6 text-2xl font-bold text-tinta">Situação agora</h2>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                <CartaoKpi rotulo="Kits neste ponto" valor={atual.saldo_fisico} />
                <CartaoKpi rotulo="Reservados" valor={atual.reservas_ativas} />
                <CartaoKpi rotulo="Disponíveis" valor={atual.kits_disponiveis} />
              </div>
            </>
          )}
          <p className="mt-2 text-corpo text-tinta">
            {atual.kits_disponiveis} de {atual.saldo_fisico} kits estão livres para reserva.
          </p>

          <form noValidate onSubmit={enviar} className="mt-6 flex flex-col gap-4">
            <GrupoRadio
              legenda="O que aconteceu?"
              nome="tipo"
              valor={tipo}
              aoMudar={(v) => {
                setTipo(v);
                setMsg(null);
              }}
              opcoes={[
                { valor: 'reposicao', rotulo: 'Chegaram kits' },
                { valor: 'ajuste', rotulo: 'Corrigir a contagem' },
              ]}
            />
            {tipo === 'ajuste' && (
              <>
                <p className="text-corpo text-tinta-suave">Use quando a contagem física não bate com o sistema.</p>
                <GrupoRadio
                  legenda="Somar ou tirar?"
                  nome="sentido"
                  emLinha
                  valor={sentido}
                  aoMudar={setSentido}
                  opcoes={[
                    { valor: 'somar', rotulo: 'Somar kits' },
                    { valor: 'tirar', rotulo: 'Tirar kits' },
                  ]}
                />
              </>
            )}
            <div>
              <label htmlFor="quantidade" className="text-corpo font-bold text-tinta">
                {tipo === 'reposicao' ? 'Quantos kits chegaram?' : 'Quantos kits?'}
              </label>
              <div className="mt-1 flex items-center gap-2">
                <button type="button" aria-label="Diminuir" onClick={() => passo(-1)} className="foco size-11 rounded-xl border-2 border-borda-campo bg-white text-botao text-tinta">
                  −
                </button>
                <input
                  id="quantidade"
                  ref={campo}
                  value={qtd}
                  onChange={(e) => {
                    setQtd(e.target.value.replace(/\D/g, '').slice(0, 5));
                    setErroQtd(false);
                  }}
                  inputMode="numeric"
                  autoComplete="off"
                  aria-invalid={erroQtd || undefined}
                  aria-describedby={erroQtd && !msg ? 'erro-qtd' : undefined}
                  className="foco min-h-12 w-28 rounded-xl border-2 border-borda-campo bg-white px-3 text-corpo text-tinta tabular-nums aria-[invalid=true]:border-perigo"
                />
                <button type="button" aria-label="Aumentar" onClick={() => passo(1)} className="foco size-11 rounded-xl border-2 border-borda-campo bg-white text-botao text-tinta">
                  +
                </button>
              </div>
              {erroQtd && !msg && (
                <p id="erro-qtd" className="mt-1 text-corpo font-bold text-perigo">
                  Digite um número de 1 a 10000.
                </p>
              )}
            </div>
            {valido && (
              <p className="text-corpo text-tinta">Vai ficar: {atual.saldo_fisico + q} kits no ponto.</p>
            )}
            <BotaoPrimario type="submit" grande aria-disabled={enviando || undefined}>
              {enviando ? 'Registrando…' : 'Registrar'}
            </BotaoPrimario>
          </form>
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
