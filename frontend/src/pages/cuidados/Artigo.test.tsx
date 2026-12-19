import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import cuidados from '../../data/cuidados-publico.json';
import catalogo from '../../../../catalogo_hershield.json';
import { ARTIGOS } from '../../dados/artigos';
import { termos } from '../../discreto/termos';
import { renderApp } from '../../test/renderApp';

const EXPLICITO = /absorvente|menstrua|fluxo|c[oó]lica|sangr/i;
const IDS = ARTIGOS.map((a) => a.id);
const h1 = () => screen.findByRole('heading', { level: 1 });

function avisoComSamu() {
  const aviso = document.querySelector('[data-aviso-saude]') as HTMLElement;
  expect(aviso).toHaveTextContent(
    'Conteúdo educativo. Não substitui avaliação profissional. Em emergências no Brasil, ligue para o SAMU 192.',
  );
  expect(within(aviso).getByRole('link', { name: 'SAMU 192' })).toHaveAttribute('href', 'tel:192');
}

describe('/cuidados: lista', () => {
  it('mostra os 10 cartões do catálogo, em /cuidados/01 a /cuidados/10, com o aviso e o SAMU no topo', async () => {
    renderApp('/cuidados');
    expect(await h1()).toHaveTextContent(termos['menu.cuidados'].normal);
    expect(document.title).toMatch(/^Cuidados/);
    const hrefs = [...document.querySelectorAll('a[href^="/cuidados/"]')].map((a) => a.getAttribute('href')).sort();
    expect(hrefs).toEqual(IDS.map((id) => `/cuidados/${id}`).sort());
    expect(IDS.slice().sort()).toEqual(catalogo.orientacoes_sobre_cuidados.itens.map((c) => c.id));
    avisoComSamu();
  });
});

describe('/cuidados/:id: artigo', () => {
  it.each(IDS)('/cuidados/%s mostra o cartão exatamente como no catálogo, com alertas, fontes e aviso', async (id) => {
    renderApp(`/cuidados/${id}`);
    await h1();
    const original = catalogo.orientacoes_sobre_cuidados.itens.find((c) => c.id === id)!;
    const main = document.querySelector('main') ?? document.body;
    expect(main).toHaveTextContent(original.descricao);
    for (const texto of [...original.orientacoes_praticas, ...original.dicas_adicionais, ...original.alertas]) {
      expect(screen.getByText(texto)).toBeVisible();
    }
    for (const f of original.fontes) {
      const link = screen.getByRole('link', { name: `${f.titulo} (abre em nova aba)` });
      expect(link).toBeVisible();
      expect(link).toHaveAttribute('href', f.url);
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      expect(screen.getAllByText(f.instituicao).length).toBeGreaterThan(0);
    }
    avisoComSamu();
    expect(document.title).toMatch(/^Cuidados/);
  });

  it.each(IDS)('modo discreto em /cuidados/%s: título, corpo, atributos e aba sem termo explícito (fontes ficam como estão)', async (id) => {
    renderApp(`/cuidados/${id}`, { discreto: true });
    const titulo = await h1();
    expect(titulo.textContent).not.toMatch(EXPLICITO);
    expect(document.title).not.toMatch(EXPLICITO);
    for (const el of document.body.querySelectorAll('*')) {
      for (const at of ['alt', 'aria-label', 'title', 'data-icone', 'src']) {
        expect(el.getAttribute(at) ?? '').not.toMatch(EXPLICITO);
      }
    }
    // Corpo inteiro (descrição, passo a passo, dicas, alertas), sem a caixa de fontes.
    const main = document.querySelector('main')!.cloneNode(true) as HTMLElement;
    main.querySelector('details')?.remove();
    expect(main.textContent).not.toMatch(EXPLICITO);
    // Alertas continuam completos: mesmo número da versão normal, todos visíveis.
    const c = cuidados.find((x) => x.id === id)!;
    expect(c.discreto.alertas).toHaveLength(c.alertas.length);
    for (const alerta of c.discreto.alertas) expect(screen.getByText(alerta)).toBeVisible();
    expect(titulo.querySelector('img, svg')).toBeNull();
  });

  it('cartão 10 (ciclo) é só texto: nenhum campo, botão ou formulário de registro', async () => {
    renderApp('/cuidados/10');
    await h1();
    const main = document.querySelector('main')!;
    expect(main.querySelectorAll('input, textarea, select, form, button')).toHaveLength(0);
  });

  it('id que não existe mostra "Página não encontrada"', async () => {
    renderApp('/cuidados/99');
    expect(await h1()).toHaveTextContent('Página não encontrada');
  });

  it('o gerador copia o cartão sem mudar nenhum texto', () => {
    for (const c of cuidados) {
      const o = catalogo.orientacoes_sobre_cuidados.itens.find((x) => x.id === c.id)!;
      const { discreto, ...normal } = c;
      expect(discreto).toBeDefined();
      expect(normal).toEqual({
        id: o.id,
        descricao: o.descricao,
        orientacoes_praticas: o.orientacoes_praticas,
        dicas_adicionais: o.dicas_adicionais,
        alertas: o.alertas,
        fontes: o.fontes.map(({ instituicao, titulo, url }) => ({ instituicao, titulo, url })),
      });
    }
  });
});
