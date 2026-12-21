import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import catalogo from '../../../../catalogo_hershield.json';
import sintomas from '../../data/sintomas-publico.json';
import { termos } from '../../discreto/termos';
import { renderApp } from '../../test/renderApp';

const EXPLICITO = /absorvente|menstrua|fluxo|c[oó]lica|sangr/i;
const IDS = catalogo.sintomas.itens.map((s) => s.id);
const h1 = () => screen.findByRole('heading', { level: 1 });

function avisoComSamu() {
  const aviso = document.querySelector('[data-aviso-saude]') as HTMLElement;
  expect(aviso).toHaveTextContent(
    'Conteúdo educativo. Não substitui avaliação profissional. Em emergências no Brasil, ligue para o SAMU 192.',
  );
  expect(within(aviso).getByRole('link', { name: 'SAMU 192' })).toHaveAttribute('href', 'tel:192');
}

/** Corpo visível sem a caixa de fontes (fontes ficam como no catálogo). */
function textoSemFontes() {
  const main = document.querySelector('main')!.cloneNode(true) as HTMLElement;
  for (const d of main.querySelectorAll('details')) if (d.querySelector('summary')?.textContent?.startsWith('Fontes')) d.remove();
  return main.textContent ?? '';
}

describe('/saude: lista', () => {
  it('leva aos 10 cartões, com "Sinais de alerta" em destaque, aviso e SAMU', async () => {
    renderApp('/saude');
    expect(await h1()).toHaveTextContent(termos['saude.titulo'].normal);
    const hrefs = [...document.querySelectorAll('a[href^="/saude/"]')].map((a) => a.getAttribute('href')).sort();
    expect(hrefs).toEqual(IDS.map((id) => `/saude/${id}`));
    expect(screen.getByRole('link', { name: /Sinais de alerta/ })).toHaveAttribute('href', '/saude/07');
    avisoComSamu();
  });

  it('a busca filtra os títulos sem ir para a URL nem para o armazenamento', async () => {
    const { user, localizacao } = renderApp('/saude');
    await h1();
    await user.type(screen.getByRole('textbox', { name: 'Buscar por sintoma' }), 'tontura');
    expect(screen.getByRole('link', { name: /Tontura e fraqueza/ })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Dores de cabeça/ })).toBeNull();
    expect(localizacao().search).toBe('');
    expect(window.sessionStorage.length + window.localStorage.length).toBe(0);
  });

  it('modo discreto: lista sem termo explícito', async () => {
    renderApp('/saude', { discreto: true });
    expect(await h1()).toHaveTextContent(termos['saude.titulo'].discreto);
    expect(document.querySelector('main')!.textContent).not.toMatch(EXPLICITO);
  });

  it('não há quiz nem triagem: nenhum campo além da busca', async () => {
    renderApp('/saude');
    await h1();
    const main = document.querySelector('main')!;
    expect(main.querySelectorAll('input')).toHaveLength(1);
    expect(main.querySelectorAll('form, select, textarea, input[type=radio], input[type=checkbox]')).toHaveLength(0);
  });
});

describe('/saude/:id: cartão', () => {
  it.each(IDS)('/saude/%s mostra o cartão como no catálogo, os três níveis, fontes, aviso e SAMU', async (id) => {
    const { user } = renderApp(`/saude/${id}`);
    await h1();
    const o = catalogo.sintomas.itens.find((c) => c.id === id)!;
    // Níveis e alertas sempre visíveis, nunca atrás de "ver mais".
    for (const texto of [o.o_que_e, ...o.o_que_fazer, o.quando_procurar_atendimento, o.urgencia]) {
      expect(screen.getByText(texto)).toBeVisible();
    }
    // Os títulos identificam as seções sem rótulos repetidos.
    for (const [rotulo, titulo] of [['Urgência', 'Quando é emergência?'], ['Autocuidado', 'O que pode ajudar?'], ['Atenção', 'Quando procurar atendimento?']]) {
      const regiao = screen.getByRole('region', { name: titulo });
      expect(within(regiao).queryByText(rotulo)).not.toBeInTheDocument();
      expect(within(regiao).getByRole("heading", { name: titulo })).toBeVisible();
    }
    // Possíveis causas: caixa que abre (como na arte).
    await user.click(screen.getByText('Possíveis causas'));
    for (const texto of o.possiveis_causas) expect(screen.getByText(texto)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Ligar para o SAMU 192' })).toHaveAttribute('href', 'tel:192');
    expect(o.fontes.length).toBeGreaterThan(0);
    for (const f of o.fontes) {
      const link = screen.getByRole('link', { name: `${f.titulo} (abre em nova aba)` });
      expect(link).toBeVisible();
      expect(link).toHaveAttribute('href', f.url);
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }
    avisoComSamu();
  });

  it.each(IDS)('modo discreto em /saude/%s: título, corpo e atributos sem termo explícito', async (id) => {
    renderApp(`/saude/${id}`, { discreto: true });
    expect((await h1()).textContent).not.toMatch(EXPLICITO);
    expect(textoSemFontes()).not.toMatch(EXPLICITO);
    expect(document.title).not.toMatch(EXPLICITO);
    for (const el of document.body.querySelectorAll('*')) {
      for (const at of ['alt', 'aria-label', 'title', 'src']) expect(el.getAttribute(at) ?? '').not.toMatch(EXPLICITO);
    }
    const c = sintomas.find((x) => x.id === id)!;
    expect(screen.getByText(c.discreto.urgencia)).toBeVisible();
  });

  it('o gerador copia o cartão sem mudar nenhum texto', () => {
    for (const c of sintomas) {
      const o = catalogo.sintomas.itens.find((x) => x.id === c.id)!;
      const { discreto, ...normal } = c;
      expect(discreto).toBeDefined();
      expect(normal).toEqual({
        id: o.id,
        o_que_e: o.o_que_e,
        possiveis_causas: o.possiveis_causas,
        o_que_fazer: o.o_que_fazer,
        quando_procurar_atendimento: o.quando_procurar_atendimento,
        urgencia: o.urgencia,
        fontes: o.fontes.map(({ instituicao, titulo, url }) => ({ instituicao, titulo, url })),
      });
    }
  });
});
