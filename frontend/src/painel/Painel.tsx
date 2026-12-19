import { useEffect, type ReactNode } from 'react';
import { Navigate, NavLink, Route, Routes, useNavigate } from 'react-router';
import { fonteDados } from '../api/cliente';
import logo from '../assets/marca/HerShield-Logo.svg';
import { BotaoTexto } from '../components/Botoes';
import { TituloPainel } from './componentes';
import { SessaoPainelProvider, useAdmin, useSessaoPainel } from './SessaoPainel';
import { EsqueletoPainel } from './componentes';
import { Login } from './telas/Login';
import { Retirada } from './telas/Retirada';
import { Estoque } from './telas/Estoque';
import { Banheiro } from './telas/Banheiro';
import { Relatos } from './telas/Relatos';
import { Indicadores } from './telas/Indicadores';

/**
 * Painel da equipe (/equipe/*): docs/telas/painel.md. Sem link no app público,
 * com <meta name="robots" content="noindex"> enquanto a rota estiver aberta.
 * Sem modo discreto; vocabulário neutro ("kit") por padrão.
 */
function useNoindex() {
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex';
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);
}

const ITENS = [
  { to: '/equipe/retirada', rotulo: 'Retirada' },
  { to: '/equipe/estoque', rotulo: 'Estoque' },
  { to: '/equipe/banheiro', rotulo: 'Banheiro' },
  { to: '/equipe/relatos', rotulo: 'Relatos', soGeral: true },
  { to: '/equipe/indicadores', rotulo: 'Indicadores' },
];

function Moldura({ children, larga }: { children: ReactNode; larga?: boolean }) {
  const admin = useAdmin();
  const { sair } = useSessaoPainel();
  const navegar = useNavigate();
  return (
    <div className="min-h-dvh bg-fundo">
      <a href="#conteudo" className="foco sr-only rounded-lg bg-white px-3 py-2 text-tinta focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-30">
        Pular para o conteúdo
      </a>
      <header className="sticky top-0 z-20 border-b border-divisor bg-fundo">
        <div className="mx-auto flex min-h-16 max-w-[1120px] items-center justify-between gap-3 px-margem-pagina">
          <span className="flex items-center gap-3">
            <img src={logo} alt="HerShield" className="h-9 w-auto" />
            <span className="text-cabecalho text-tinta">Equipe</span>
          </span>
          <BotaoTexto onClick={() => void sair().then(() => navegar('/equipe'))}>Sair</BotaoTexto>
        </div>
        {/* Linha de escopo (§2.2): dentro do header para ficar num landmark. */}
        <p className="mx-auto max-w-[1120px] px-margem-pagina pb-2 text-corpo text-tinta-suave">
          {admin.geral ? 'Acesso: todos os pontos' : `Ponto: ${admin.ponto_nome ?? admin.ponto_id}`}
        </p>
      </header>
      <div className="mx-auto max-w-[1120px] px-margem-pagina lg:flex lg:gap-8">
        <div className="lg:w-60 lg:shrink-0">
          <nav aria-label="Painel" className="mt-3">
            <ul className="flex flex-wrap gap-2 lg:flex-col">
              {ITENS.filter((i) => admin.geral || !i.soGeral).map((i) => (
                <li key={i.to}>
                  <NavLink
                    to={i.to}
                    className={({ isActive }) =>
                      `foco inline-flex min-h-11 items-center rounded-full px-4 text-corpo lg:w-full ${
                        isActive ? 'bg-destaque font-extrabold text-white underline underline-offset-4' : 'bg-superficie text-tinta hover:bg-lilas-100'
                      }`
                    }
                  >
                    {i.rotulo}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <main id="conteudo" tabIndex={-1} className={`w-full pb-10 pt-4 focus:outline-hidden ${larga ? 'max-w-[1120px]' : 'max-w-[720px]'}`}>
          {children}
        </main>
      </div>
    </div>
  );
}

function SemPermissao() {
  return (
    <>
      <TituloPainel texto="Relatos de dificuldade" />
      <p className="mt-2 text-corpo text-tinta">Esta área é só para a coordenação geral.</p>
      <NavLink to="/equipe/retirada" className="foco mt-3 inline-flex min-h-toque items-center text-corpo font-bold text-destaque underline">
        Ir para Validar retirada
      </NavLink>
    </>
  );
}

function Rotas() {
  const { estado } = useSessaoPainel();
  if (estado.tipo === 'carregando') {
    return (
      <main id="conteudo" className="mx-auto max-w-[720px] px-margem-pagina">
        <EsqueletoPainel />
      </main>
    );
  }
  if (estado.tipo === 'anonimo') return <Login aviso={estado.aviso} />;
  const geral = estado.sessao.ponto_id === null;
  return (
    <Routes>
      <Route index element={<Navigate to="retirada" replace />} />
      <Route path="retirada" element={<Moldura><Retirada /></Moldura>} />
      <Route path="estoque" element={<Moldura><Estoque /></Moldura>} />
      <Route path="banheiro" element={<Moldura><Banheiro /></Moldura>} />
      <Route path="relatos" element={<Moldura>{geral ? <Relatos /> : <SemPermissao />}</Moldura>} />
      <Route path="indicadores" element={<Moldura larga><Indicadores /></Moldura>} />
      <Route path="*" element={<Navigate to="/equipe/retirada" replace />} />
    </Routes>
  );
}

export function Painel() {
  useNoindex();
  if (fonteDados() === 'local') {
    return (
      <main id="conteudo" className="mx-auto max-w-[720px] px-margem-pagina py-8">
        <TituloPainel texto="Painel da equipe" />
        <p className="mt-3 text-corpo text-tinta">Disponível só com a API.</p>
      </main>
    );
  }
  return (
    <SessaoPainelProvider>
      <div className="min-h-dvh bg-fundo">
        <Rotas />
      </div>
    </SessaoPainelProvider>
  );
}
