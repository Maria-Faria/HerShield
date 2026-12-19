/**
 * Varredura do modo discreto em TODAS as rotas públicas e em todos os pontos
 * do catálogo (critério §7: "troca todos os termos e ícones"). Nenhum texto,
 * alt, aria-label, title, <title> de SVG ou document.title pode ter termo
 * explícito. Escrito pelo qa-testes em 18/12.
 */
import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { pontosEmCache } from '../dados/pontos';
import { ROTAS } from '../rotas';
import { renderApp } from '../test/renderApp';
import { termos } from './termos';

const EXPLICITO = /absorvente|menstrua|fluxo|c[oó]lica|sangr/i;

/** Tudo o que a tela mostra ou que o leitor de tela lê. */
function termosExplicitos(): string[] {
  const achados: string[] = [];
  const texto = document.body.textContent ?? '';
  const m = texto.match(new RegExp(`.{0,25}(${EXPLICITO.source}).{0,25}`, 'i'));
  if (m) achados.push(`texto: "${m[0]}"`);
  for (const el of document.body.querySelectorAll('*')) {
    for (const at of ['alt', 'aria-label', 'title', 'aria-description', 'data-icone', 'src', 'href']) {
      const v = el.getAttribute(at);
      if (v && EXPLICITO.test(v)) achados.push(`<${el.tagName.toLowerCase()} ${at}="${v}">`);
    }
  }
  if (EXPLICITO.test(document.title)) achados.push(`document.title: ${document.title}`);
  return achados;
}

const h1 = () => screen.getByRole('heading', { level: 1 });

describe('Modo discreto: varredura de todas as telas', () => {
  it('controle: no modo normal a varredura acha o termo da Home (o detector funciona)', async () => {
    renderApp(ROTAS.inicio);
    await waitFor(() => expect(h1()).toBeInTheDocument());
    expect(termosExplicitos().join(' ')).toMatch(/absorvente/i);
  });

  const rotasFixas = [
    ROTAS.inicio,
    ROTAS.kits,
    ROTAS.banheiros,
    ROTAS.cuidados,
    ROTAS.saude,
    ROTAS.relatar,
    ROTAS.pontos,
    ROTAS.reserva,
    '/pontos/99',
    '/rota-que-nao-existe',
  ];

  it.each(rotasFixas)('%s não tem termo explícito', async (rota) => {
    renderApp(rota, { discreto: true });
    await waitFor(() => expect(h1()).toBeInTheDocument());
    expect(termosExplicitos()).toEqual([]);
  });

  const ids = pontosEmCache()!.map((p) => p.id);

  it.each(ids)('/pontos/%s não tem termo explícito', async (id) => {
    renderApp(`/pontos/${id}`, { discreto: true });
    await waitFor(() => expect(h1()).toHaveTextContent(/Ponto de apoio/));
    expect(termosExplicitos()).toEqual([]);
  });

  it.each(['Centro', 'Serra Violeta', 'Lagoa Magenta', 'Porto Lilás', 'zzz-sem-resultado'])(
    '/kits com a busca "%s" não tem termo explícito',
    async (busca) => {
      const { user } = renderApp(ROTAS.kits, { discreto: true });
      await user.type(screen.getByRole('searchbox', { name: 'Cidade, bairro ou local' }), busca);
      // Debounce da busca: espera o resultado (ou o "sem resultado") aparecer.
      await waitFor(() => expect(document.querySelector('[aria-busy="true"]')).toBeNull());
      await new Promise((r) => setTimeout(r, 400));
      expect(termosExplicitos()).toEqual([]);
    },
  );

  // Páginas novas da usuária (18/12): detalhe do banheiro de cada ponto e /banheiros com busca.
  it.each(ids)('/banheiros/%s não tem termo explícito', async (id) => {
    renderApp(`/banheiros/${id}`, { discreto: true });
    await waitFor(() => expect(h1()).toBeInTheDocument());
    expect(termosExplicitos()).toEqual([]);
  });

  it('/cuidados no modo normal ainda mostra os títulos originais (só o discreto troca)', async () => {
    renderApp(ROTAS.cuidados);
    await waitFor(() => expect(h1()).toBeInTheDocument());
    expect(screen.getByText(termos['artigo.como-usar'].normal)).toBeInTheDocument();
    for (const a of document.querySelectorAll('a[href^="/cuidados/"]')) expect(a.getAttribute('href')).not.toMatch(EXPLICITO);
  });

  it('/reserva com reserva ativa (código oculto e depois mostrado) não tem termo explícito', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-17T10:00:00-03:00'));
    const { user } = renderApp('/pontos/01', { discreto: true });
    await user.click(screen.getByRole('button', { name: 'Reservar 1 kit' }));
    await waitFor(() => expect(h1()).toHaveTextContent(termos['reserva.confirmada'].discreto));
    expect(termosExplicitos()).toEqual([]);
    await user.click(screen.getByRole('button', { name: 'Mostrar código' }));
    expect(termosExplicitos()).toEqual([]);
    await user.click(screen.getByRole('button', { name: 'Cancelar reserva' }));
    expect(termosExplicitos()).toEqual([]);
  });

  it('a troca acontece sem recarregar: o mesmo nó do <h1> da reserva muda de texto', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-17T10:00:00-03:00'));
    const { user } = renderApp('/pontos/01');
    await user.click(screen.getByRole('button', { name: 'Reservar 1 kit' }));
    await waitFor(() => expect(h1()).toHaveTextContent(termos['reserva.confirmada'].normal));
    const no = h1();
    await user.click(screen.getByRole('button', { name: 'Modo discreto' }));
    expect(no).toBeInTheDocument();
    expect(no).toHaveTextContent(termos['reserva.confirmada'].discreto);
    expect(termosExplicitos()).toEqual([]);
  });
});
