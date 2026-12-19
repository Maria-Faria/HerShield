import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { BotaoTexto } from '../../components/Botoes';
import { apiPainel, ErroPainel, type Indicadores as Dados } from '../api';
import { CartaoKpi, ErroCarga, EsqueletoPainel, SeloDadosSimulados, TituloPainel } from '../componentes';
import { ListaContagem, TabelaContagem } from '../contagens';
import { useAdmin } from '../SessaoPainel';

/** Indicadores (painel.md §8): agregados com denominador, selo "Dados simulados", sem polling. */
const HORA = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

function Bloco({ titulo, largo, children }: { titulo: string; largo?: boolean; children: ReactNode }) {
  return (
    <section aria-label={titulo} className={`rounded-bloco bg-superficie p-4 ${largo ? 'lg:col-span-2' : ''}`}>
      <h2 className="text-2xl font-bold text-tinta">{titulo}</h2>
      {children}
    </section>
  );
}

export function Indicadores() {
  const admin = useAdmin();
  const [dados, setDados] = useState<Dados | null>(null);
  const [falhou, setFalhou] = useState(false);

  const carregar = useCallback(() => {
    setFalhou(false);
    setDados(null);
    apiPainel
      .indicadores()
      .then(setDados)
      .catch((e) => {
        if (!(e instanceof ErroPainel && e.status === 401)) setFalhou(true);
      });
  }, []);
  useEffect(carregar, [carregar]);

  const e = dados?.estoque;
  const r = dados?.reservas_7_dias;

  return (
    <>
      <TituloPainel texto="Indicadores" />
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <SeloDadosSimulados />
        {dados && <span className="text-corpo text-tinta-suave">Atualizado às {HORA.format(new Date(dados.gerado_em))}</span>}
        <BotaoTexto onClick={carregar}>Atualizar</BotaoTexto>
      </div>
      {falhou ? (
        <ErroCarga aoTentar={carregar} />
      ) : !dados || !e || !r ? (
        <EsqueletoPainel />
      ) : (
        <>
          <p className="mt-2 text-corpo text-tinta">
            {admin.geral ? `Rede: ${e.pontos} pontos` : `Ponto: ${admin.ponto_nome ?? admin.ponto_id}`}
          </p>
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Bloco titulo="Estoque agora">
              <div className="mt-2 grid grid-cols-2 gap-2">
                <CartaoKpi rotulo={admin.geral ? 'Kits na rede' : 'Kits neste ponto'} valor={e.saldo_fisico} />
                <CartaoKpi rotulo="Reservados" valor={e.reservas_ativas.valor} de={e.reservas_ativas.de} />
                <CartaoKpi rotulo="Disponíveis" valor={e.kits_disponiveis.valor} de={e.kits_disponiveis.de} />
                {admin.geral && <CartaoKpi rotulo="Pontos sem kit" valor={e.pontos_sem_kit.valor} de={e.pontos_sem_kit.de} sufixo="pontos" />}
              </div>
            </Bloco>
            <Bloco titulo="Reservas dos últimos 7 dias">
              <TabelaContagem
                titulo="Reservas dos últimos 7 dias"
                coluna="Reservas"
                itens={[
                  { nome: 'Retiradas', ...r.retiradas },
                  { nome: 'Ativas', ...r.ativas },
                  { nome: 'Canceladas', ...r.canceladas },
                  { nome: 'Expiradas', ...r.expiradas },
                ]}
              />
              <div className="mt-2">
                <CartaoKpi rotulo="Recusadas por falta de kit" valor={r.recusadas_sem_estoque.valor} de={r.recusadas_sem_estoque.de} sufixo="pedidos" />
              </div>
            </Bloco>
            <Bloco titulo="Últimos 30 dias">
              <div className="mt-2 grid grid-cols-2 gap-2">
                <CartaoKpi rotulo="Kits retirados" valor={dados.movimentacoes_30_dias.retiradas} />
                <CartaoKpi rotulo="Kits repostos" valor={dados.movimentacoes_30_dias.kits_repostos} />
                {dados.buscas_sem_opcao_30_dias !== null && <CartaoKpi rotulo="Buscas sem opção" valor={dados.buscas_sem_opcao_30_dias} />}
              </div>
            </Bloco>
            {dados.relatos && (
              <Bloco titulo="Relatos" largo>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <CartaoKpi rotulo="Aprovados" valor={dados.relatos.aprovados.valor} de={dados.relatos.aprovados.de} />
                  <CartaoKpi rotulo="Pendentes" valor={dados.relatos.pendentes.valor} de={dados.relatos.pendentes.de} />
                  <CartaoKpi rotulo="Rejeitados" valor={dados.relatos.rejeitados.valor} de={dados.relatos.rejeitados.de} />
                </div>
                <p className="mt-4 text-corpo text-tinta">Só contam os relatos aprovados. Um relato pode citar mais de um problema.</p>
                <p className="mt-1 text-corpo text-tinta-suave">
                  <span aria-hidden="true">{'<5 = '}</span>menos de 5, número oculto para proteger quem relatou.
                </p>
                <div className="mt-2 grid grid-cols-1 gap-6 lg:grid-cols-2">
                  <div>
                    <h3 className="text-corpo font-bold text-tinta">Problemas mais relatados</h3>
                    <ListaContagem titulo="Problemas mais relatados" itens={dados.relatos.por_categoria} unidade="relatos aprovados" />
                  </div>
                  <div>
                    <h3 className="text-corpo font-bold text-tinta">Pontos com mais relatos</h3>
                    <ListaContagem titulo="Pontos com mais relatos" itens={dados.relatos.por_ponto} unidade="relatos aprovados" />
                  </div>
                </div>
              </Bloco>
            )}
            <Bloco titulo="Como ler estes números" largo>
              <ul className="mt-2 list-disc pl-5 text-corpo text-tinta">
                {dados.observacoes.map((o) => (
                  <li key={o}>{o}</li>
                ))}
              </ul>
            </Bloco>
          </div>
          {!dados.relatos && (
            <p className="mt-4 text-corpo text-tinta-suave">Os relatos aparecem só para a coordenação geral, para proteger quem relatou.</p>
          )}
        </>
      )}
    </>
  );
}
