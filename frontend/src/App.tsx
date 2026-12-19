import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router';
import { Layout } from './components/Layout';
import { DetalhePonto } from './pages/DetalhePonto';
import { EmConstrucao } from './pages/EmConstrucao';
import { BuscaKitsProvider } from './pages/kits/BuscaKitsContext';
import { EncontrarKit } from './pages/kits/EncontrarKit';
import { Inicio } from './pages/Inicio';
import { Reserva } from './pages/Reserva';
import { ReservaProvider } from './reserva/ReservaProvider';
import { ROTAS } from './rotas';
import { EncontrarBanheiros } from './pages/banheiros/EncontrarBanheiros';
import { DetalhesBanheiro } from './pages/DetalhesBanheiro';
import { Cuidados } from './pages/Cuidados';
import { Sintomas } from './pages/saude/Sintomas';
import { Relatar } from './pages/relato/Relatar';

// Página do artigo em chunk à parte: o corpo dos cartões (com termos explícitos) só baixa ao abrir um artigo.
const Sintoma = lazy(() => import('./pages/saude/Sintoma').then((m) => ({ default: m.Sintoma })));
const Artigo = lazy(() => import('./pages/cuidados/Artigo').then((m) => ({ default: m.Artigo })));
const Painel = lazy(() => import('./painel/Painel').then((m) => ({ default: m.Painel })));

/**
 * Rotas públicas. Recebe o roteador de fora (BrowserRouter no app, MemoryRouter nos testes).
 * BuscaKitsProvider fica acima das rotas para a busca de /kits sobreviver à ida
 * a /pontos/:id e à volta; o estado é só de memória. ReservaProvider guarda a
 * reserva simulada, também só em memória (docs/telas/reserva.md).
 */
export function App() {
  return (
    <BuscaKitsProvider>
      <ReservaProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Inicio />} />
            <Route path={ROTAS.kits} element={<EncontrarKit />} />
            <Route
              path={ROTAS.banheiros}
              element={<EncontrarBanheiros />}
            />
            <Route
              path={ROTAS.cuidados}
              element={<Cuidados />} 
            />
            <Route
              path={ROTAS.artigo}
              element={
                <Suspense fallback={<p role="status" className="sr-only">Carregando o artigo.</p>}>
                  <Artigo />
                </Suspense>
              }
            />

            <Route
              path={ROTAS.saude}
              element={<Sintomas />}
            />
            <Route
              path={ROTAS.sintoma}
              element={
                <Suspense fallback={<p role="status" className="sr-only">Carregando.</p>}>
                  <Sintoma />
                </Suspense>
              }
            />
            <Route
              path={ROTAS.relatar}
              element={<Relatar />}
            />
            <Route
              path={ROTAS.pontos}
              element={
                <EmConstrucao titulo={{ neutro: 'Escolher ponto de apoio' }} tituloDocumento="Pontos de apoio" />
              }
            />
            {/* P1 (definido em docs/telas/detalhe-ponto.md 1.1). */}
            <Route path={`${ROTAS.pontos}/:id`} element={<DetalhePonto />} />
            {/* Tela de kit reservado (docs/telas/reserva.md). Sem reserva em memória, mostra o estado vazio. */}
            <Route path={ROTAS.reserva} element={<Reserva />} />
            <Route path={ROTAS.detalhesBanheiro} element={<DetalhesBanheiro />}
/>
            <Route
              path="*"
              element={
                <EmConstrucao titulo={{ neutro: 'Página não encontrada' }} tituloDocumento="Página não encontrada" />
              }
            />
          </Route>
          {/* Painel da equipe: fora do Layout público, sem link no menu (docs/telas/painel.md). */}
          <Route path="/equipe/*" element={<Suspense fallback={null}><Painel /></Suspense>} />
        </Routes>
      </ReservaProvider>
    </BuscaKitsProvider>
  );
}
