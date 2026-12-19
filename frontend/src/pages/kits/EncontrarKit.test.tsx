import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { pontosEmCache, registrarTentativaSemOpcao, usarFontePontos } from '../../dados/pontos';
import { termos } from '../../discreto/termos';
import { renderApp } from '../../test/renderApp';
vi.mock('../../dados/pontos', async (original) => ({
  ...(await original<typeof import('../../dados/pontos')>()),
  registrarTentativaSemOpcao: vi.fn(),
}));

const EXPLICITO = /absorvente|menstrua|fluxo|c[oó]lica/i;

const regiaoDaTela = () => document.querySelector<HTMLElement>('[data-regiao="anuncio-tela"]')!;
const campo = () => screen.getByRole('searchbox', { name: 'Cidade, bairro ou local' });
const cartoes = () => screen.queryAllByRole('article');
const nomesDosCartoes = () => cartoes().map((c) => within(c).getByRole('heading', { level: 3 }).textContent);

/** Textos da antiga linha de motivo (D13), removida pela usuária em 18/12. */
const MOTIVOS_REMOVIDOS = /No bairro buscado|Na cidade buscada|Nome parecido com a busca|Em outro bairro|Aberto agora e com kits/;

/** Textos que aparecem na tela ou que o leitor de tela lê. */
function textosAcessiveisDoDom() {
  const valores: string[] = [document.body.textContent ?? '', document.title];
  document.querySelectorAll('[alt], [aria-label], [title], [placeholder]').forEach((el) => {
    for (const attr of ['alt', 'aria-label', 'title', 'placeholder']) {
      const v = el.getAttribute(attr);
      if (v) valores.push(v);
    }
  });
  return valores;
}

afterEach(() => {
  vi.clearAllMocks();
});

describe('Encontrar kit: estado vazio', () => {
  it('mostra título, busca, filtro ligado e todos os pontos com kits', () => {
    renderApp('/kits');

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1, name: 'Encontrar absorventes' })).toBeInTheDocument();
    expect(document.title).toBe('Kits · HerShield');
    expect(screen.getByRole('link', { name: 'Voltar' })).toHaveAttribute('href', '/');
    expect(campo()).toHaveValue('');
    expect(campo()).not.toHaveFocus();
    expect(campo()).toHaveAttribute('autocomplete', 'off');
    expect(screen.getByRole('checkbox', { name: 'Apenas locais com estoque' })).toBeChecked();
    expect(screen.getByRole('heading', { level: 2, name: '9 pontos de apoio' })).toBeInTheDocument();
    expect(cartoes()).toHaveLength(9);
    expect(nomesDosCartoes()).not.toContain('Biblioteca Municipal');
    // Nada é anunciado ao abrir a tela.
    expect(regiaoDaTela()).toHaveTextContent('');
    expect(regiaoDaTela()).toHaveAttribute('role', 'status');
  });

  it('cada cartão mostra bairro, horário com texto e kits, sem linha de motivo (D13 removida em 18/12); "Ver detalhes" tem o nome do ponto', () => {
    renderApp('/kits');
    const cartao = screen.getByRole('article', { name: 'Farmácia Solidária' });

    expect(within(cartao).getByText('Bairro Vila Nova')).toBeInTheDocument();
    // D11: a lista continua só com o bairro; a rua (catálogo v1.4) aparece só no detalhe.
    expect(cartao).not.toHaveTextContent('Avenida dos Ipês');
    expect(within(cartao).getByText(/^(Aberto|Fechado) agora$/)).toBeInTheDocument();
    expect(within(cartao).getByText('10 kits disponíveis')).toBeInTheDocument();
    const link = within(cartao).getByRole('link', { name: 'Ver detalhes: Farmácia Solidária' });
    expect(link).toHaveAttribute('href', '/pontos/04');

    expect(cartao).not.toHaveTextContent(MOTIVOS_REMOVIDOS);

    const nomesLinks = screen.getAllByRole('link', { name: /^Ver detalhes/ }).map((l) => l.textContent);
    expect(new Set(nomesLinks).size).toBe(nomesLinks.length);
    // Ícones decorativos.
    for (const svg of cartao.querySelectorAll('svg')) expect(svg).toHaveAttribute('aria-hidden', 'true');
  });

  it('"Ver detalhes" abre o detalhe sem gravar nada', async () => {
    const { user, localizacao } = renderApp('/kits');
    await user.click(screen.getByRole('link', { name: 'Ver detalhes: Farmácia Solidária' }));
    expect(localizacao().pathname).toBe('/pontos/04');
    expect(window.sessionStorage).toHaveLength(0);
  });
});

describe('Encontrar kit: busca', () => {
  it('busca sem acento depois de 300 ms e anuncia o resultado', async () => {
    const { user } = renderApp('/kits');
    await user.type(campo(), 'jardim america');

    expect(await screen.findByRole('heading', { level: 2, name: '1 ponto de apoio' })).toBeInTheDocument();
    expect(nomesDosCartoes()).toEqual(['Centro Comunitário']);
    expect(screen.queryByText('No bairro buscado')).toBeNull(); // D13 removida em 18/12
    await waitFor(() => expect(regiaoDaTela()).toHaveTextContent('1 ponto de apoio.'));
    expect(campo()).toHaveFocus();
  });

  it('busca pela cidade mostra os pontos dela, e o cartão não mostra a cidade', async () => {
    const { user } = renderApp('/kits');
    await user.type(campo(), 'Serra Violeta{Enter}');

    expect(screen.getByRole('heading', { level: 2, name: '4 pontos de apoio' })).toBeInTheDocument();
    expect([...nomesDosCartoes()].sort()).toEqual(
      ['Centro Comunitário', 'Comunidade Cultural', 'Instituto Federal', 'UBS Tinga'].sort(),
    );
    expect(screen.queryByText('Na cidade buscada')).toBeNull(); // D13 removida em 18/12
    for (const cartao of cartoes()) {
      expect(cartao).toHaveTextContent(/Bairro /);
      expect(cartao).not.toHaveTextContent(/Serra Violeta|Porto Lilás|Lagoa Magenta/);
    }
  });

  it('Enter busca na hora e mantém o foco no campo', async () => {
    const { user, localizacao } = renderApp('/kits');
    await user.type(campo(), 'farmacia{Enter}');
    expect(screen.getByRole('heading', { level: 2, name: '2 pontos de apoio' })).toBeInTheDocument();
    expect(campo()).toHaveFocus();
    expect(localizacao().pathname).toBe('/kits');
  });

  it('sem resultado: mostra a busca e os bairros dos dados; tocar num bairro busca e leva o foco ao h2', async () => {
    const { user } = renderApp('/kits');
    await user.type(campo(), 'jardim botanico');

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Nenhum ponto encontrado para "jardim botanico".' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Confira o nome ou escolha um bairro:')).toBeInTheDocument();
    const bairros = screen.getAllByRole('button').filter((b) => b.closest('section'));
    expect(bairros.map((b) => b.textContent)).toEqual([
      'Aruan',
      'Centro',
      'Indaiá',
      'Jardim América',
      'Martim',
      'Poiares',
      'Tinga',
      'Vila Nova',
    ]);
    await waitFor(() => expect(regiaoDaTela()).toHaveTextContent('Nenhum ponto encontrado.'));

    await user.click(screen.getByRole('button', { name: 'Tinga' }));
    expect(campo()).toHaveValue('Tinga');
    const h2 = screen.getByRole('heading', { level: 2, name: '1 ponto de apoio' });
    expect(h2).toHaveFocus();
    expect(nomesDosCartoes()).toEqual(['UBS Tinga']);
  });

  it('pontos encontrados sem kits: sugere pontos com kits em outros bairros', async () => {
    const { user } = renderApp('/kits');
    await user.type(campo(), 'biblioteca');

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Pontos com kits em outros bairros' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Os pontos encontrados estão sem kits agora.')).toBeInTheDocument();
    expect(nomesDosCartoes()).not.toContain('Biblioteca Municipal');
    expect(cartoes()).toHaveLength(9);
    expect(screen.queryByText('Em outro bairro')).toBeNull(); // D13 removida em 18/12
    await waitFor(() =>
      expect(regiaoDaTela()).toHaveTextContent(
        'Os pontos encontrados estão sem kits agora. Veja pontos em outros bairros.',
      ),
    );

    // Filtro desligado: o ponto aparece com "Sem kits agora" (texto + ícone X).
    await user.click(screen.getByRole('checkbox', { name: 'Apenas locais com estoque' }));
    expect(nomesDosCartoes()).toEqual(['Biblioteca Municipal']);
    const badge = screen.getByText('Sem kits agora').closest('[data-status]')!;
    expect(badge).toHaveAttribute('data-status', 'indisponivel');
    expect(badge.querySelector('svg')).toHaveAttribute('data-icone', 'status-indisponivel');
    expect(regiaoDaTela()).toHaveTextContent('1 ponto de apoio.');
  });

  it('nenhum ponto com kits: canal de apoio simulado, conta a tentativa uma vez por busca (D16) sem o termo', async () => {
    const fetchEspiao = vi.spyOn(globalThis, 'fetch');
    const vazios = pontosEmCache()!.map((p) => ({ ...p, kitsDisponiveis: 0 }));
    usarFontePontos(async () => vazios, vazios);
    const { user } = renderApp('/kits');

    expect(screen.getByRole('heading', { level: 2, name: 'Nenhum ponto tem kits agora.' })).toBeInTheDocument();
    expect(screen.getByText('Volte mais tarde ou fale com o canal de apoio.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Canal de apoio (simulado)' })).toBeInTheDocument();
    expect(screen.getByText('Este canal é fictício e existe só para a demonstração.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Relatar dificuldade' })).toHaveAttribute('href', '/relatar');
    expect(document.body.textContent).not.toMatch(/\(\d{2}\)|@|0800/); // sem telefone ou e-mail inventados
    expect(cartoes()).toHaveLength(0);
    expect(registrarTentativaSemOpcao).toHaveBeenCalledTimes(1);

    // Uma vez por busca: a busca nova conta de novo; mudar o filtro na mesma busca não.
    await user.type(campo(), 'centro');
    await screen.findByRole('heading', { level: 2, name: 'Nenhum ponto tem kits agora.' });
    await waitFor(() => expect(registrarTentativaSemOpcao).toHaveBeenCalledTimes(2));
    await user.click(screen.getByRole('checkbox', { name: 'Apenas locais com estoque' }));
    expect(registrarTentativaSemOpcao).toHaveBeenCalledTimes(2);
    // Nunca leva o termo nem o bairro.
    for (const chamada of vi.mocked(registrarTentativaSemOpcao).mock.calls) expect(chamada).toEqual([]);
    expect(fetchEspiao).not.toHaveBeenCalled();
    fetchEspiao.mockRestore();
  });

  it('o botão limpar e o Esc esvaziam o campo e anunciam a contagem', async () => {
    const { user } = renderApp('/kits');
    expect(screen.queryByRole('button', { name: 'Limpar busca' })).toBeNull();

    await user.type(campo(), 'tinga');
    await screen.findByRole('heading', { level: 2, name: '1 ponto de apoio' });
    await user.click(screen.getByRole('button', { name: 'Limpar busca' }));
    expect(campo()).toHaveValue('');
    expect(campo()).toHaveFocus();
    expect(screen.getByRole('heading', { level: 2, name: '9 pontos de apoio' })).toBeInTheDocument();
    expect(regiaoDaTela()).toHaveTextContent('Busca limpa. 9 pontos de apoio.');

    await user.type(campo(), 'tinga{Escape}');
    expect(campo()).toHaveValue('');
    expect(screen.getByRole('heading', { level: 2, name: '9 pontos de apoio' })).toBeInTheDocument();
  });

  it('o filtro muda a lista na hora e anuncia a nova contagem', async () => {
    // Relógio fixo: a ordem põe abertos antes de fechados, então o resultado
    // dependia da hora real em que o teste rodava.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-17T10:00:00-03:00'));
    const { user } = renderApp('/kits');
    await user.click(screen.getByRole('checkbox', { name: 'Apenas locais com estoque' }));
    expect(screen.getByRole('heading', { level: 2, name: '10 pontos de apoio' })).toBeInTheDocument();
    expect(regiaoDaTela()).toHaveTextContent('10 pontos de apoio.');
    // D14: aberto antes de fechado; entre os abertos, o ponto sem kits fica por último.
    const abertos = cartoes().filter((c) => c.textContent!.includes('Aberto agora'));
    expect(within(abertos.at(-1)!).getByRole('heading', { level: 3 })).toHaveTextContent('Biblioteca Municipal');
  });
});

describe('Encontrar kit: sem linha de motivo (D13 removida pela usuária em 18/12)', () => {
  it.each(['centro', 'farmacia', 'porto lilas', 'biblioteca'])('busca "%s": nenhum cartão diz por que aparece', async (busca) => {
    const { user } = renderApp('/kits');
    await user.type(campo(), `${busca}{Enter}`);
    await screen.findAllByRole('article');
    for (const c of cartoes()) expect(c).not.toHaveTextContent(MOTIVOS_REMOVIDOS);
  });
});

describe('Encontrar kit: ir aos detalhes e voltar mantém a busca (decidido em 17/12)', () => {
  it('volta com o mesmo texto, o mesmo filtro e a mesma lista', async () => {
    const { user, localizacao } = renderApp('/kits');
    await user.type(campo(), 'centro{Enter}');
    await user.click(screen.getByRole('checkbox', { name: 'Apenas locais com estoque' }));
    const tituloAntes = screen.getByRole('heading', { level: 2 }).textContent;
    const nomesAntes = nomesDosCartoes();
    expect(nomesAntes.length).toBeGreaterThan(0);

    const primeiro = nomesAntes[0]!;
    await user.click(screen.getByRole('link', { name: `Ver detalhes: ${primeiro}` }));
    expect(screen.getByRole('heading', { level: 1, name: `Ponto de apoio: ${primeiro}` })).toBeInTheDocument();
    expect(localizacao().pathname).toMatch(/^\/pontos\//);

    await user.click(screen.getByRole('link', { name: 'Voltar' }));
    expect(localizacao().pathname).toBe('/kits');
    expect(campo()).toHaveValue('centro');
    expect(screen.getByRole('checkbox', { name: 'Apenas locais com estoque' })).not.toBeChecked();
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(tituloAntes!);
    expect(nomesDosCartoes()).toEqual(nomesAntes);
    // Voltar não é uma ação de busca: nada é anunciado.
    expect(regiaoDaTela()).toHaveTextContent('');
  });

  it('bug de 17/12: digita sem Enter, abre "Ver detalhes" antes e depois do debounce e volta pelo link "Voltar"', async () => {
    const { user, localizacao } = renderApp('/kits');
    await user.type(campo(), 'Tinga');
    // Ainda dentro dos 300 ms: o texto está no campo, mas a lista não filtrou.
    await user.click(screen.getAllByRole('link', { name: /^Ver detalhes/ })[0]!);
    await user.click(screen.getByRole('link', { name: 'Voltar' }));
    expect(localizacao().pathname).toBe('/kits');
    expect(campo()).toHaveValue('Tinga');
    await waitFor(() => expect(nomesDosCartoes()).toEqual(['UBS Tinga']));

    // Depois do debounce: mesmo caminho, mesmo resultado.
    await user.click(screen.getByRole('link', { name: 'Ver detalhes: UBS Tinga' }));
    await user.click(screen.getByRole('link', { name: 'Voltar' }));
    expect(campo()).toHaveValue('Tinga');
    expect(nomesDosCartoes()).toEqual(['UBS Tinga']);
  });

  it('os providers .tsx exportam só componentes (Fast Refresh do Vite não recarrega a página e não apaga a busca)', async () => {
    const modulos = [
      await import('./BuscaKitsContext'),
      await import('../../discreto/ModoDiscretoContext'),
      await import('../../App'),
    ];
    for (const m of modulos) {
      for (const [nome, valor] of Object.entries(m)) {
        expect(typeof valor, nome).toBe('function');
        expect(nome, nome).toMatch(/^[A-Z]/);
      }
    }
  });

  it('recarregar a página (montar o app de novo) zera a busca e o filtro', async () => {
    const { user, unmount } = renderApp('/kits');
    await user.type(campo(), 'centro{Enter}');
    await user.click(screen.getByRole('checkbox', { name: 'Apenas locais com estoque' }));
    unmount();

    renderApp('/kits');
    expect(campo()).toHaveValue('');
    expect(screen.getByRole('checkbox', { name: 'Apenas locais com estoque' })).toBeChecked();
    expect(screen.getByRole('heading', { level: 2, name: '9 pontos de apoio' })).toBeInTheDocument();
  });
});

describe('Encontrar kit: horário com relógio simulado (America/Sao_Paulo)', () => {
  it('domingo ao meio-dia: ponto 24 h aberto, UBS fechada no domingo', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-20T12:00:00-03:00'));
    renderApp('/kits');

    const povo = screen.getByRole('article', { name: 'Farmácia do Povo' });
    expect(povo).toHaveTextContent('Aberto agora · 24 horas');
    // D13 removida em 18/12: nenhum cartão tem linha de motivo.
    expect(povo).not.toHaveTextContent('Aberto agora e com kits');

    const ubs = screen.getByRole('article', { name: 'UBS Central' });
    expect(within(ubs).getByText('Fechado agora').tagName).toBe('STRONG');
    expect(ubs).toHaveTextContent('Fechado agora · abre amanhã às 7h');
    // Fechado continua na lista, depois dos abertos.
    const nomes = nomesDosCartoes();
    expect(nomes.indexOf('UBS Central')).toBeGreaterThan(nomes.indexOf('Farmácia do Povo'));
    expect(nomes.slice(0, 3)).toEqual(['Farmácia do Povo', 'Comunidade Cultural', 'Farmácia Solidária']);
  });

  it('quinta às 22h45 em SP (já sexta em UTC): Escola Estadual fechada, Instituto Federal aberto', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-18T01:45:00Z'));
    renderApp('/kits');

    expect(screen.getByRole('article', { name: 'Instituto Federal' })).toHaveTextContent('Aberto agora · fecha às 23h');
    expect(screen.getByRole('article', { name: 'Escola Estadual' })).toHaveTextContent(
      'Fechado agora · abre amanhã às 7h',
    );
  });
});

describe('Encontrar kit: modo discreto', () => {
  it('troca só o título, sem recarregar e sem perder a busca, e não deixa termo explícito', async () => {
    const { user } = renderApp('/kits');
    const h1 = screen.getByRole('heading', { level: 1 });
    expect(h1).toHaveTextContent(termos['kits.titulo'].normal);

    await user.type(campo(), 'centro');
    await screen.findByRole('heading', { level: 2, name: '3 pontos de apoio' });
    await user.click(screen.getByRole('button', { name: 'Modo discreto' }));

    expect(screen.getByRole('heading', { level: 1 })).toBe(h1);
    expect(h1).toHaveTextContent('Encontrar kits');
    expect(screen.queryByText(termos['kits.titulo'].normal)).toBeNull();
    expect(campo()).toHaveValue('centro');
    expect(screen.getByRole('heading', { level: 2, name: '3 pontos de apoio' })).toBeInTheDocument();
    for (const texto of textosAcessiveisDoDom()) expect(texto).not.toMatch(EXPLICITO);
    expect(document.querySelector('[data-icone="absorvente"]')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Modo normal' }));
    expect(h1).toHaveTextContent(termos['kits.titulo'].normal);
  });

  it('nenhum estado da tela tem termo explícito no modo discreto', async () => {
    const { user } = renderApp('/kits', { discreto: true });
    for (const busca of ['zzz', 'biblioteca']) {
      await user.clear(campo());
      await user.type(campo(), `${busca}{Enter}`);
      for (const texto of textosAcessiveisDoDom()) expect(texto).not.toMatch(EXPLICITO);
    }
  });
});

describe('Encontrar kit: carregando e erro (fonte da API)', () => {
  it('mostra "Buscando pontos…", depois o erro com "Tentar de novo" e recupera', async () => {
    let falhar = true;
    let liberar: () => void = () => {};
    usarFontePontos(
      () =>
        new Promise((ok, erro) => {
          liberar = () => (falhar ? erro(new Error('rede')) : ok(pontosEmCache() ?? []));
        }),
      null,
    );
    const { user } = renderApp('/kits');

    const h2 = screen.getByRole('heading', { level: 2, name: 'Buscando pontos…' });
    expect(h2.closest('section')).toHaveAttribute('aria-busy', 'true');

    liberar();
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar os pontos.');
    const tentar = screen.getByRole('button', { name: 'Tentar de novo' });
    await waitFor(() => expect(tentar).toHaveFocus());

    falhar = false;
    // Na segunda tentativa a fonte devolve uma lista com um ponto só.
    const um = [
      {
        id: '01',
        nome: 'UBS Central',
        bairro: 'Centro',
        cidade: 'X',
        rua: null,
        numero: null,
        kitsDisponiveis: 3,
        horario: { segunda_a_sexta: null, sabado: null, domingo: null },
        banheiro: { possui: null, recursos: null },
      },
    ];
    usarFontePontos(async () => um, null);
    await user.click(tentar);
    expect(await screen.findByRole('heading', { level: 2, name: '1 ponto de apoio' })).toBeInTheDocument();
  });
});

describe('Encontrar kit: teclado', () => {
  it('Tab segue a ordem da especificação', async () => {
    const { user } = renderApp('/kits');
    await user.type(campo(), 'farmacia{Enter}');
    campo().blur();
    document.body.focus();

    const esperado = [
      screen.getByRole('link', { name: 'Pular para o conteúdo' }),
      screen.getByRole('link', { name: 'HerShield, página inicial' }),
      screen.getByRole('button', { name: 'Modo discreto' }),
      screen.getByRole('link', { name: 'Voltar' }),
      campo(),
      screen.getByRole('button', { name: 'Limpar busca' }),
      screen.getByRole('checkbox', { name: 'Apenas locais com estoque' }),
      screen.getByRole('link', { name: 'Ver detalhes: Farmácia do Povo' }),
      screen.getByRole('link', { name: 'Ver detalhes: Farmácia Solidária' }),
    ];
    for (const el of esperado) {
      await user.tab();
      expect(el).toHaveFocus();
    }
  });
});
