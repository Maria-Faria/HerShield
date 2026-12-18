import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { termos } from '../discreto/termos';
import { renderApp } from '../test/renderApp';

const CHAVES_MENU = ['menu.absorvente', 'menu.higiene', 'menu.cuidados', 'menu.sintomas', 'menu.barreira'] as const;
const EXPLICITO = /absorvente|menstrua/i;

function rotulosDoMenu() {
  const menu = screen.getByRole('navigation', { name: 'Como podemos ajudar?' });
  return within(menu)
    .getAllByRole('link')
    .map((link) => link.textContent);
}

/** Atributos que viram texto para leitor de tela ou ficam expostos no DOM. */
function textosAcessiveisDoDom() {
  const valores: string[] = [document.body.textContent ?? '', document.title];
  document.querySelectorAll('[alt], [aria-label], [title]').forEach((el) => {
    for (const attr of ['alt', 'aria-label', 'title']) {
      const v = el.getAttribute(attr);
      if (v) valores.push(v);
    }
  });
  return valores;
}

function iconeDoItem(nome: string) {
  // O primeiro <svg> do link é o ícone do quadro (o segundo é a seta).
  return screen.getByRole('link', { name: nome }).querySelector('svg')!.getAttribute('data-icone');
}

function linksDoMenu() {
  return within(screen.getByRole('navigation', { name: 'Como podemos ajudar?' })).getAllByRole('link');
}

/** Classes que valem em repouso (sem prefixo de variante como hover:, interativo:, group-...:). */
function classesEmRepouso(el: Element) {
  return [...el.classList].filter((c) => !c.includes(':') || c.startsWith('['));
}

describe('Home', () => {
  it('mostra título, 5 itens na ordem e o botão de ponto de apoio', () => {
    renderApp('/');

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1, name: 'Como podemos ajudar?' })).toBeInTheDocument();
    expect(rotulosDoMenu()).toEqual(CHAVES_MENU.map((c) => termos[c].normal));
    expect(screen.getByRole('link', { name: 'Escolher ponto de apoio' })).toHaveAttribute('href', '/pontos');
    expect(document.title).toBe('Início · HerShield');
  });

  it('usa rotas neutras, iguais nos dois modos', async () => {
    const { user } = renderApp('/');
    const hrefs = () =>
      within(screen.getByRole('navigation', { name: 'Como podemos ajudar?' }))
        .getAllByRole('link')
        .map((a) => a.getAttribute('href'));
    const esperado = ['/kits', '/banheiros', '/cuidados', '/saude', '/relatar'];

    expect(hrefs()).toEqual(esperado);
    await user.click(screen.getByRole('button', { name: 'Modo discreto' }));
    expect(hrefs()).toEqual(esperado);
  });

  it('troca todos os textos e ícones ao ativar o modo discreto e volta ao desativar', async () => {
    const { user } = renderApp('/');
    const titulo = screen.getByRole('heading', { level: 1 });

    // Modo normal
    expect(iconeDoItem(termos['menu.absorvente'].normal)).toBe('absorvente');
    expect(textosAcessiveisDoDom().some((t) => EXPLICITO.test(t))).toBe(true);

    // Ativa o modo discreto
    await user.click(screen.getByRole('button', { name: 'Modo discreto' }));

    expect(rotulosDoMenu()).toEqual(CHAVES_MENU.map((c) => termos[c].discreto));
    for (const c of CHAVES_MENU) {
      expect(screen.queryByText(termos[c].normal)).toBeNull();
    }
    expect(iconeDoItem(termos['menu.absorvente'].discreto)).toBe('caixa');
    expect(document.querySelector('[data-icone="absorvente"], img[src*="absorvente"]')).toBeNull();
    for (const texto of textosAcessiveisDoDom()) {
      expect(texto).not.toMatch(EXPLICITO);
    }
    // Sem recarregar: o mesmo nó do título continua montado.
    expect(screen.getByRole('heading', { level: 1 })).toBe(titulo);
    // Textos neutros não mudam.
    expect(screen.getByRole('link', { name: 'Escolher ponto de apoio' })).toBeInTheDocument();
    expect(document.title).toBe('Início · HerShield');

    // Volta ao modo normal
    await user.click(screen.getByRole('button', { name: 'Modo normal' }));

    expect(rotulosDoMenu()).toEqual(CHAVES_MENU.map((c) => termos[c].normal));
    for (const c of CHAVES_MENU) {
      expect(screen.queryByText(termos[c].discreto)).toBeNull();
    }
    expect(iconeDoItem(termos['menu.absorvente'].normal)).toBe('absorvente');
    expect(document.querySelector('[data-icone="caixa"], img[src*="caixa"]')).toBeNull();
    expect(screen.getByRole('heading', { level: 1 })).toBe(titulo);
  });

  it('não põe aria-label nos links do menu (o nome é o texto visível) e deixa os ícones decorativos', () => {
    renderApp('/');
    const menu = screen.getByRole('navigation', { name: 'Como podemos ajudar?' });
    for (const link of within(menu).getAllByRole('link')) {
      expect(link).not.toHaveAttribute('aria-label');
      expect(link.querySelectorAll('img')).toHaveLength(0);
      const svgs = link.querySelectorAll('svg');
      expect(svgs).toHaveLength(2); // ícone do quadro + seta
      for (const svg of svgs) {
        expect(svg).toHaveAttribute('aria-hidden', 'true');
        expect(svg).toHaveAttribute('focusable', 'false');
        expect(svg.querySelector('title')).toBeNull();
      }
    }
  });

  it('D6: nenhum item tem destaque em repouso; os 5 têm o mesmo estado interativo', () => {
    renderApp('/');
    const links = linksDoMenu();
    expect(links).toHaveLength(5);

    const quadros = links.map((l) => l.querySelector('svg')!.parentElement!);
    const setas = links.map((l) => l.querySelectorAll('svg')[1]);

    // Os 5 itens, quadros e setas têm exatamente as mesmas classes.
    for (const grupo of [links, quadros, setas]) {
      const classes = grupo.map((el) => el.className.toString());
      expect(new Set(classes).size).toBe(1);
    }

    // Em repouso: fundo claro, texto e ícones escuros; nada de roxo nem branco.
    for (const el of [...links, ...quadros, ...setas]) {
      for (const c of classesEmRepouso(el)) {
        expect(c).not.toMatch(/destaque|text-white/);
      }
    }
    expect(classesEmRepouso(links[0])).toEqual(expect.arrayContaining(['bg-superficie', 'text-tinta']));
    expect(classesEmRepouso(quadros[0])).toEqual(expect.arrayContaining(['bg-lilas-200', 'text-icone']));
    expect(classesEmRepouso(setas[0])).toContain('text-icone');

    // Estado interativo (hover com mouse, toque e foco pelo teclado) em todos.
    expect(links[0]).toHaveClass('interativo:bg-destaque', 'interativo:text-white');
    expect(quadros[0]).toHaveClass('group-interativo:bg-destaque-quadro', 'group-interativo:text-white');
    expect(setas[0]).toHaveClass('group-interativo:text-white');

    // Os ícones herdam a cor do CSS (por isso ficam brancos no estado interativo).
    for (const svg of document.querySelectorAll('nav svg')) {
      expect(svg).toHaveAttribute('stroke', 'currentColor');
    }
  });

  it('D6: o foco pelo teclado não deixa nenhum item com classe de destaque fixa', async () => {
    const { user } = renderApp('/');
    const antes = linksDoMenu().map((l) => l.className.toString());
    for (let i = 0; i < 4; i++) await user.tab();
    expect(linksDoMenu()[0]).toHaveFocus();
    // O destaque vem só do CSS (:focus-visible); o React não troca classes.
    expect(linksDoMenu().map((l) => l.className.toString())).toEqual(antes);
  });

  it('o ícone do item 1 troca absorvente → caixa no modo discreto e os demais ícones não mudam', async () => {
    const { user } = renderApp('/');
    const icones = () => linksDoMenu().map((l) => l.querySelector('svg')!.getAttribute('data-icone'));

    expect(icones()).toEqual(['absorvente', 'higiene', 'cuidados', 'sintomas', 'atendimento']);
    const classesAntes = linksDoMenu().map((l) => l.className.toString());

    await user.click(screen.getByRole('button', { name: 'Modo discreto' }));
    expect(icones()).toEqual(['caixa', 'higiene', 'cuidados', 'sintomas', 'atendimento']);
    // O modo discreto não muda a aparência dos itens, só textos e ícone.
    expect(linksDoMenu().map((l) => l.className.toString())).toEqual(classesAntes);

    await user.click(screen.getByRole('button', { name: 'Modo normal' }));
    expect(icones()).toEqual(['absorvente', 'higiene', 'cuidados', 'sintomas', 'atendimento']);
  });

  it('começa com a caixa quando a sessão já está no modo discreto', () => {
    renderApp('/', { discreto: true });
    expect(iconeDoItem(termos['menu.absorvente'].discreto)).toBe('caixa');
    expect(document.querySelector('[data-icone="absorvente"]')).toBeNull();
  });

  it('percorre os 9 elementos com Tab na ordem da especificação', async () => {
    const { user } = renderApp('/');
    const esperado = [
      screen.getByRole('link', { name: 'Pular para o conteúdo' }),
      screen.getByRole('link', { name: 'HerShield, página inicial' }),
      screen.getByRole('button', { name: 'Modo discreto' }),
      ...CHAVES_MENU.map((c) => screen.getByRole('link', { name: termos[c].normal })),
      screen.getByRole('link', { name: 'Escolher ponto de apoio' }),
    ];

    for (const el of esperado) {
      await user.tab();
      expect(el).toHaveFocus();
    }
  });

  it('mantém o modo escolhido ao navegar e voltar para a Home', async () => {
    const { user } = renderApp('/');
    await user.click(screen.getByRole('button', { name: 'Modo discreto' }));
    await user.click(screen.getByRole('link', { name: termos['menu.absorvente'].discreto }));

    expect(screen.getByRole('heading', { level: 1, name: termos['kits.titulo'].discreto })).toHaveFocus();
    expect(document.title).toBe('Kits · HerShield');

    await user.click(screen.getByRole('link', { name: 'Voltar' }));
    expect(rotulosDoMenu()).toEqual(CHAVES_MENU.map((c) => termos[c].discreto));
    expect(screen.getByRole('button', { name: 'Modo normal' })).toBeInTheDocument();
  });
});
