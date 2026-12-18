import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Location } from 'react-router';
import { CHAVE_SESSAO_MODO } from './discreto/decisoes';
import { CHAVE_SESSAO_PONTO } from './ponto/contexto';
import { renderApp } from './test/renderApp';

describe('Sem localização do aparelho', () => {
  const geolocation = {
    getCurrentPosition: vi.fn(),
    watchPosition: vi.fn(),
    clearWatch: vi.fn(),
  };

  beforeEach(() => {
    Object.defineProperty(window.navigator, 'geolocation', { value: geolocation, configurable: true });
  });

  afterEach(() => {
    vi.clearAllMocks();
    Reflect.deleteProperty(window.navigator, 'geolocation');
  });

  it('"Escolher ponto de apoio" abre /pontos sem chamar navigator.geolocation', async () => {
    const { user } = renderApp('/');

    await user.click(screen.getByRole('link', { name: 'Escolher ponto de apoio' }));

    expect(screen.getByRole('heading', { level: 1, name: 'Escolher ponto de apoio' })).toBeInTheDocument();
    expect(geolocation.getCurrentPosition).not.toHaveBeenCalled();
    expect(geolocation.watchPosition).not.toHaveBeenCalled();
  });

  it('nenhuma tela chama a geolocalização ao abrir', () => {
    for (const rota of ['/', '/kits', '/banheiros', '/cuidados', '/saude', '/relatar', '/pontos', '/pontos/04']) {
      const { unmount } = renderApp(rota);
      unmount();
    }
    expect(geolocation.getCurrentPosition).not.toHaveBeenCalled();
    expect(geolocation.watchPosition).not.toHaveBeenCalled();
  });

  it('nenhum arquivo de código-fonte usa a API de geolocalização', () => {
    const fontes = import.meta.glob(['./**/*.{ts,tsx}', '!./**/*.test.{ts,tsx}', '!./test/**'], {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, string>;

    expect(Object.keys(fontes).length).toBeGreaterThan(5);
    for (const [arquivo, codigo] of Object.entries(fontes)) {
      expect(codigo, arquivo).not.toMatch(/geolocation|getCurrentPosition|watchPosition/);
    }
  });
});

describe('Busca de /kits fica só na memória', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const campo = () => screen.getByRole('searchbox', { name: 'Cidade, bairro ou local' });
  const filtro = () => screen.getByRole('checkbox', { name: 'Apenas locais com estoque' });

  /** Nada da busca na URL (nem no state do histórico), no armazenamento ou em cookie. */
  function semRastroDaBusca(localizacao: () => Location) {
    const { pathname, search, hash, state } = localizacao();
    const url = `${pathname}${search}${hash}${JSON.stringify(state ?? '')}`;
    expect(url.toLowerCase()).not.toContain('vila');
    expect(url).not.toMatch(/estoque|filtro|busca|termo|[?#]/i);
    expect(window.location.href.toLowerCase()).not.toContain('vila');
    for (const armazenamento of [window.sessionStorage, window.localStorage]) {
      // Só as chaves conhecidas (modo discreto e ponto escolhido); a busca e o filtro nunca.
      for (const chave of Object.keys(armazenamento)) {
        expect([CHAVE_SESSAO_MODO, CHAVE_SESSAO_PONTO], chave).toContain(chave);
        expect(`${chave}=${armazenamento.getItem(chave)}`.toLowerCase()).not.toContain('vila');
      }
    }
    expect(window.localStorage).toHaveLength(0);
    expect(document.cookie).toBe('');
  }

  it('ao ir aos detalhes e voltar, a busca continua, sem ir para URL, armazenamento, cookies, logs nem rede', async () => {
    const fetchEspiao = vi.spyOn(globalThis, 'fetch');
    const logs = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) => vi.spyOn(console, m));
    const { user, localizacao } = renderApp('/kits');
    const busca = 'Vila Nova';

    await user.type(campo(), `${busca}{Enter}`);
    await user.click(filtro());
    expect(await screen.findByRole('heading', { level: 2, name: /ponto/ })).toBeInTheDocument();
    semRastroDaBusca(localizacao);

    await user.click(screen.getAllByRole('link', { name: /Ver detalhes/ })[0]!);
    expect(localizacao().pathname).toMatch(/^\/pontos\//);
    semRastroDaBusca(localizacao);

    await user.click(screen.getByRole('link', { name: 'Voltar' }));
    expect(localizacao().pathname).toBe('/kits');
    expect(campo()).toHaveValue(busca);
    expect(filtro()).not.toBeChecked();
    semRastroDaBusca(localizacao);

    expect(fetchEspiao).not.toHaveBeenCalled();
    for (const espiao of logs) {
      for (const chamada of espiao.mock.calls) expect(JSON.stringify(chamada).toLowerCase()).not.toContain('vila');
    }
  });

  it('recarregar a página zera a busca (nada para restaurar)', async () => {
    const { user, unmount } = renderApp('/kits');
    await user.type(campo(), 'Vila Nova{Enter}');
    await user.click(filtro());
    unmount();

    // O sessionStorage continua (mesma aba), mas não tem a busca: o app novo começa vazio.
    renderApp('/kits');
    expect(campo()).toHaveValue('');
    expect(filtro()).toBeChecked();
  });

  it('o código do estado da busca não usa URL, armazenamento nem cookie', () => {
    const fontes = import.meta.glob(
      ['./pages/kits/BuscaKitsContext.tsx', './pages/kits/useBuscaKits.ts', './pages/kits/EncontrarKit.tsx'],
      {
        query: '?raw',
        import: 'default',
        eager: true,
      },
    ) as Record<string, string>;

    expect(Object.keys(fontes)).toHaveLength(3);
    for (const [arquivo, codigo] of Object.entries(fontes)) {
      expect(codigo, arquivo).not.toMatch(
        /sessionStorage\.|localStorage\.|document\.cookie|useSearchParams|URLSearchParams|history\.(push|replace)State|navigate\(/,
      );
    }
  });
});
