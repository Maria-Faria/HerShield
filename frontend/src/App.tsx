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
              element={<EmConstrucao titulo={{ chave: 'menu.higiene' }} tituloDocumento="Banheiros" />}
            />
            <Route
              path={ROTAS.cuidados}
              element={<EmConstrucao titulo={{ chave: 'menu.cuidados' }} tituloDocumento="Cuidados" />}
            />
            <Route
              path={ROTAS.saude}
              element={<EmConstrucao titulo={{ chave: 'menu.sintomas' }} tituloDocumento="Saúde" />}
            />
            <Route
              path={ROTAS.relatar}
              element={<EmConstrucao titulo={{ chave: 'menu.barreira' }} tituloDocumento="Relatar" />}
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
            <Route
              path="*"
              element={
                <EmConstrucao titulo={{ neutro: 'Página não encontrada' }} tituloDocumento="Página não encontrada" />
              }
            />
          </Route>
        </Routes>
      </ReservaProvider>
    </BuscaKitsProvider>
  );
}
