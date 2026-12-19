import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import catalogo from '../../../../catalogo_hershield.json';
import relato from '../../data/relato-publico.json';
import { termos } from '../../discreto/termos';
import { usarRelatoApi } from '../../relato/servicoRelato';
import { renderApp } from '../../test/renderApp';

const EXPLICITO = /absorvente|menstrua|fluxo|c[oó]lica|sangr/i;
const h1 = () => screen.findByRole('heading', { level: 1 });
const enviar = () => screen.getByRole('button', { name: 'Enviar relato' });
const alerta = () => document.getElementById('erro-relato')!;

afterEach(() => {
  usarRelatoApi(false);
  vi.restoreAllMocks();
});

const campoPonto = () => screen.getByRole('button', { name: /^Onde foi\?/ });

/** Abre a lista pela seta do campo e escolhe o ponto. */
async function escolherPonto(user: ReturnType<typeof renderApp>['user'], nome = 'UBS Central') {
  await user.click(campoPonto());
  await user.click(screen.getByRole('option', { name: new RegExp(`^${nome}`) }));
}

describe('/relatar: lista de pontos no próprio campo', () => {
  it('a seta abre a lista com todos os pontos (nome e bairro); escolher fecha e preenche o campo', async () => {
    const { user, localizacao } = renderApp('/relatar');
    expect(await h1()).toHaveTextContent(termos['menu.barreira'].normal);
    expect(campoPonto()).toHaveAccessibleName('Onde foi? Escolher ponto de apoio');
    expect(campoPonto()).toHaveAttribute('aria-haspopup', 'listbox');
    expect(campoPonto()).toHaveAttribute('aria-expanded', 'false');
    await user.click(campoPonto());
    expect(campoPonto()).toHaveAttribute('aria-expanded', 'true');
    const opcoes = within(screen.getByRole('listbox', { name: 'Onde foi?' })).getAllByRole('option');
    expect(opcoes).toHaveLength(catalogo.pontos_de_apoio.length);
    expect(screen.getByRole('option', { name: /UBS Central/ })).toHaveTextContent('Bairro Centro');
    await user.click(screen.getByRole('option', { name: /UBS Central/ }));
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(campoPonto()).toHaveAccessibleName('Onde foi? UBS Central');
    expect(campoPonto()).toHaveFocus();
    expect(localizacao().pathname).toBe('/relatar');
  });

  it('teclado: seta para baixo abre, setas movem, Enter escolhe, Esc fecha sem mudar', async () => {
    const { user } = renderApp('/relatar');
    await h1();
    act(() => campoPonto().focus());
    await user.keyboard('{ArrowDown}');
    const lista = screen.getByRole('listbox');
    expect(lista).toHaveFocus();
    // Região que rola precisa ser focável pelo teclado (axe scrollable-region-focusable).
    expect(lista).toHaveAttribute('tabindex', '0');
    const opcoes = within(lista).getAllByRole('option');
    expect(lista).toHaveAttribute('aria-activedescendant', opcoes[0].id);
    await user.keyboard('{ArrowDown}');
    expect(lista).toHaveAttribute('aria-activedescendant', opcoes[1].id);
    const nome = opcoes[1].querySelector('span')!.textContent!;
    await user.keyboard('{Enter}');
    expect(campoPonto()).toHaveAccessibleName(`Onde foi? ${nome}`);
    expect(campoPonto()).toHaveFocus();
    await user.keyboard('{Enter}');
    await user.keyboard('{End}{Escape}');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(campoPonto()).toHaveAccessibleName(`Onde foi? ${nome}`);
    expect(campoPonto()).toHaveFocus();
  });

  it('as marcações continuam depois de escolher o ponto', async () => {
    const { user } = renderApp('/relatar');
    await h1();
    await user.click(screen.getByRole('checkbox', { name: 'Outros' }));
    await escolherPonto(user);
    expect(screen.getByRole('checkbox', { name: 'Outros' })).toBeChecked();
  });

  it('a tela de banheiros continua igual', async () => {
    renderApp('/banheiros');
    expect(await h1()).toHaveTextContent('Encontrar banheiros');
    expect(screen.getAllByRole('link', { name: /^Ver detalhes:/ }).length).toBeGreaterThan(0);
  });
});

describe('/relatar/:id: validação', () => {
  it('as 8 categorias vêm do catálogo (ids 01–08, como no seed)', async () => {
    renderApp('/relatar');
    await h1();
    expect(relato.categorias.map((c) => c.id)).toEqual(['01', '02', '03', '04', '05', '06', '07', '08']);
    for (const c of catalogo.problemas_de_atendimento.categorias) {
      expect(screen.getByRole('checkbox', { name: c.nome })).toBeInTheDocument();
    }
  });

  it('sem ponto: avisa e leva o foco à escolha do ponto', async () => {
    const { user } = renderApp('/relatar');
    await h1();
    await user.click(screen.getByRole('checkbox', { name: 'Estabelecimento fechado' }));
    await user.click(enviar());
    expect(alerta()).toHaveTextContent('Escolha o ponto de apoio');
    expect(campoPonto()).toHaveFocus();
    expect(campoPonto()).toHaveAttribute('aria-invalid', 'true');
  });

  it('sem categoria: avisa e leva o foco à primeira opção', async () => {
    const { user } = renderApp('/relatar');
    await h1();
    await escolherPonto(user);
    await user.click(enviar());
    expect(alerta()).toHaveTextContent('Marque pelo menos uma opção');
    expect(screen.getByRole('checkbox', { name: relato.categorias[0].nome })).toHaveFocus();
  });

  it('"Outros" mostra "Especifique", que é obrigatório', async () => {
    const { user } = renderApp('/relatar');
    await h1();
    await escolherPonto(user);
    expect(screen.queryByLabelText('Especifique o que aconteceu')).toBeNull();
    await user.click(screen.getByRole('checkbox', { name: 'Outros' }));
    const campo = screen.getByLabelText('Especifique o que aconteceu');
    await user.click(enviar());
    expect(alerta()).toHaveTextContent('Conte em poucas palavras');
    expect(campo).toHaveFocus();
    expect(campo).toHaveAttribute('aria-invalid', 'true');
  });

  it('descrição opcional: até 300 caracteres, com contador e aviso de dados pessoais', async () => {
    const { user } = renderApp('/relatar');
    await h1();
    await escolherPonto(user);
    const campo = screen.getByLabelText('Quer contar mais? (opcional)');
    expect(campo).toHaveAttribute('maxLength', '300');
    expect(campo).toHaveAttribute('spellcheck', 'false');
    expect(campo).toHaveAttribute('autocorrect', 'off');
    expect(campo).toHaveAttribute('autocapitalize', 'off');
    expect(campo).toHaveAccessibleDescription(/Não inclua nome, CPF, telefone, e-mail/);
    await user.type(campo, 'Fila longa');
    expect(document.getElementById('contador-descricao')).toHaveTextContent('10/300');
    expect(screen.queryByRole('textbox', { name: /nome|e-mail|telefone|cpf/i })).toBeNull();
  });

  it('envio simulado (fonte local): mostra a confirmação do catálogo, sem rede e sem gravar nada', async () => {
    const fetchEspiao = vi.spyOn(globalThis, 'fetch');
    const { user, localizacao } = renderApp('/relatar');
    await h1();
    await escolherPonto(user);
    await user.click(screen.getByRole('checkbox', { name: 'Banheiro interditado' }));
    await user.click(enviar());
    expect(await screen.findByText(catalogo.problemas_de_atendimento.confirmacao)).toBeInTheDocument();
    expect(fetchEspiao).not.toHaveBeenCalled();
    expect(localizacao().pathname).toBe('/relatar');
    expect(localizacao().search).toBe('');
    expect(window.sessionStorage.length + window.localStorage.length).toBe(0);
  });
});

describe('/relatar/:id com a API (fetch mockado)', () => {
  function respostas(status: number, corpo: unknown) {
    usarRelatoApi(true);
    return vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } }));
  }

  async function preencherEEnviar(descricao = '') {
    const r = renderApp('/relatar');
    await h1();
    await escolherPonto(r.user);
    await r.user.click(screen.getByRole('checkbox', { name: 'Atendimento recusado' }));
    await r.user.click(screen.getByRole('checkbox', { name: 'Outros' }));
    await r.user.type(screen.getByLabelText('Especifique o que aconteceu'), 'porta trancada');
    if (descricao) await r.user.type(screen.getByLabelText('Quer contar mais? (opcional)'), descricao);
    await r.user.click(enviar());
    return r;
  }

  it('201: corpo só com ponto, categorias e textos, no POST /api/relatos', async () => {
    const espiao = respostas(201, { status: 'recebido' });
    await preencherEEnviar('demorou');
    expect(await screen.findByText(catalogo.problemas_de_atendimento.confirmacao)).toBeInTheDocument();
    const [url, init] = espiao.mock.calls[0];
    expect(url).toBe('/api/relatos');
    expect((init as RequestInit).method).toBe('POST');
    expect(JSON.parse((init as RequestInit).body as string)).toEqual({
      ponto_id: '01',
      categorias_ids: ['06', '08'],
      descricao: 'demorou',
      especificar_outros: 'porta trancada',
    });
  });

  it.each([
    [422, 'possivel_dado_pessoal', 'parece ter um dado pessoal'],
    [422, 'texto_longo', 'passou de 300 caracteres'],
    [422, 'especificar_obrigatorio', 'Conte em poucas palavras'],
    [422, 'categoria_invalida', 'Uma das opções não foi aceita'],
    [429, 'limite', 'Muitos relatos enviados agora'],
    [500, 'erro_interno', 'Não foi possível enviar agora'],
    [503, null, 'Não foi possível enviar agora'],
  ])('%i %s mostra a mensagem certa e mantém o formulário', async (status, erro, texto) => {
    respostas(status, erro ? { erro } : null);
    await preencherEEnviar('meu texto');
    await waitFor(() => expect(alerta()).toHaveTextContent(texto));
    expect(screen.getByLabelText('Quer contar mais? (opcional)')).toHaveValue('meu texto');
    if (erro === 'possivel_dado_pessoal') {
      expect(screen.getByLabelText('Quer contar mais? (opcional)')).toHaveFocus();
      expect(screen.getByLabelText('Quer contar mais? (opcional)')).toHaveAttribute('aria-invalid', 'true');
    }
  });

  it('nada vai para o console', async () => {
    const espioes = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) => vi.spyOn(console, m));
    respostas(422, { erro: 'possivel_dado_pessoal' });
    await preencherEEnviar('fulana@exemplo.com');
    await waitFor(() => expect(alerta()).not.toBeEmptyDOMElement());
    for (const e of espioes) expect(e).not.toHaveBeenCalled();
  });
});

describe('/relatar: modo discreto e teclado', () => {
  it.each([false, true])('modo discreto (lista aberta: %s) sem termo explícito', async (aberta) => {
    const { user } = renderApp('/relatar', { discreto: true });
    await h1();
    if (aberta) await user.click(campoPonto());
    await waitFor(() => expect(document.querySelector('main')!.textContent).not.toMatch(EXPLICITO));
    expect(document.title).not.toMatch(EXPLICITO);
    for (const el of document.body.querySelectorAll('*')) {
      for (const at of ['alt', 'aria-label', 'title', 'src', 'href']) expect(el.getAttribute(at) ?? '').not.toMatch(EXPLICITO);
    }
  });

  it('no discreto, "Absorventes indisponíveis" vira "Kits indisponíveis" (mesmo id)', async () => {
    renderApp('/relatar', { discreto: true });
    await h1();
    expect(screen.getByRole('checkbox', { name: 'Kits indisponíveis' })).toBeInTheDocument();
  });

  it('dá para relatar só com o teclado: Tab até a opção, Espaço marca, Enter envia', async () => {
    const { user } = renderApp('/relatar');
    await h1();
    await escolherPonto(user);
    act(() => campoPonto().focus());
    await user.tab();
    expect(screen.getByRole('checkbox', { name: relato.categorias[0].nome })).toHaveFocus();
    await user.keyboard(' ');
    expect(screen.getByRole('checkbox', { name: relato.categorias[0].nome })).toBeChecked();
    act(() => enviar().focus());
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('heading', { name: 'Relato enviado' })).toBeInTheDocument();
  });
});
