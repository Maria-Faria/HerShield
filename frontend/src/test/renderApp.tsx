import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation, type InitialEntry, type Location } from 'react-router';
import { App } from '../App';
import { ModoDiscretoProvider } from '../discreto/ModoDiscretoContext';
import { PontoEscolhidoProvider } from '../ponto/PontoEscolhidoContext';

/** Guarda a localização atual do roteador (para testar o que vai para a URL). */
function SondaLocalizacao({ registro }: { registro: { atual: Location | null } }) {
  registro.atual = useLocation();
  return null;
}

type Opcoes = {
  discreto?: boolean;
  /** Opções do userEvent (ex.: advanceTimers com relógio simulado). */
  usuario?: Parameters<typeof userEvent.setup>[0];
};

/**
 * Renderiza o app inteiro numa rota, com os mesmos providers do main.tsx.
 * `rota` pode levar o state do roteador: { pathname: '/pontos/01', state: { origem: 'pontos' } }.
 */
export function renderApp(rota: InitialEntry = '/', opcoes: Opcoes = {}) {
  const user = userEvent.setup(opcoes.usuario);
  const registro: { atual: Location | null } = { atual: null };
  const resultado = render(
    <ModoDiscretoProvider inicial={opcoes.discreto}>
      <PontoEscolhidoProvider>
        <MemoryRouter initialEntries={[rota]}>
          <App />
          <SondaLocalizacao registro={registro} />
        </MemoryRouter>
      </PontoEscolhidoProvider>
    </ModoDiscretoProvider>,
  );
  return { user, localizacao: () => registro.atual!, ...resultado };
}
