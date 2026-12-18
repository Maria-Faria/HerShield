import { act, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import catalogo from '../../../catalogo_hershield.json';
import { ABSORVENTES_POR_KIT } from '../config/kit';
import { TTL_RESERVA_MIN } from '../config/reserva';
import { pontosEmCache, usarFontePontos, type PontoApoio } from '../dados/pontos';
import { CHAVE_SESSAO_MODO } from '../discreto/decisoes';
import { termos } from '../discreto/termos';
import { CHAVE_SESSAO_PONTO } from '../ponto/contexto';
import { renderApp } from '../test/renderApp';

const EXPLICITO = /absorvente|menstrua|fluxo|c[oó]lica/i;
const DESCRICAO_LIXEIRA = catalogo.recursos_dos_banheiros.itens.find((r) => r.nome === 'Lixeira')!.descricao;

/** Hora de São Paulo (−03:00). 17/12/2026 é quinta-feira. */
function relogio(dataHora: string) {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
  vi.setSystemTime(new Date(`${dataHora}:00-03:00`));
}

const avancarUmMinuto = () =>
  act(() => {
    vi.advanceTimersByTime(60_000);
  });

const regiaoDaTela = () => document.querySelector<HTMLElement>('[data-regiao="anuncio-tela"]')!;
const reservar = () => screen.queryByRole('button', { name: 'Reservar 1 kit' });
const aviso = () => document.getElementById('aviso-reserva');
const h1 = () => screen.getByRole('heading', { level: 1 });
const secaoBanheiro = () => screen.getByRole('region', { name: 'Banheiro' });
const linhasRecursos = () =>
  within(secaoBanheiro())
    .getAllByRole('listitem')
    .map((li) => li.textContent);

/** Troca a fonte de pontos por uma cópia do catálogo com um ponto alterado. */
function comPonto(id: string, mudar: Partial<PontoApoio>) {
  const lista = pontosEmCache()!.map((p) => (p.id === id ? { ...p, ...mudar } : p));
  usarFontePontos(async () => lista, lista);
}

/** Textos visíveis e lidos pelo leitor de tela. */
function textosAcessiveis() {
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
  vi.restoreAllMocks();
});

describe('Detalhe do ponto: aberto e com kits (o layout)', () => {
  it('mostra título, resumo, kits, como retirar, validade e "Reservar 1 kit"', () => {
    relogio('2026-12-17T10:00');
    renderApp('/pontos/01');

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(h1()).toHaveAccessibleName('Ponto de apoio: UBS Central');
    expect(document.title).toBe('Ponto de apoio · HerShield');

    const resumo = screen.getByRole('region', { name: 'UBS Central' });
    expect(within(resumo).getByText('Centro, Porto Lilás')).toBeInTheDocument(); // D11 + D19
    expect(within(resumo).getByText('Aberto agora')).toBeInTheDocument(); // D12
    expect(within(resumo).getByText('· fecha às 19h')).toBeInTheDocument();
    expect(resumo.textContent).not.toMatch(/Rua|km|metros|perto/i);

    const kits = screen.getByRole('region', { name: 'Kits neste ponto' }); // D20
    expect(within(kits).getByText('15 kits disponíveis').closest('[data-status]')).toHaveAttribute(
      'data-status',
      'disponivel',
    );

    const retirar = screen.getByRole('region', { name: 'Como retirar' });
    const passos = within(retirar)
      .getAllByRole('listitem')
      .map((li) => li.textContent);
    expect(passos).toEqual(['1Reserve um kit nesta tela', '2Mostre o código na recepção']);
    expect(within(retirar).getByText(`Reserva válida por ${TTL_RESERVA_MIN} minutos`)).toBeInTheDocument();
    expect(reservar()).toBeInTheDocument();
    expect(aviso()).toBeNull();

    // Nada de botão desabilitado na tela.
    for (const b of screen.getAllByRole('button')) {
      expect(b).not.toBeDisabled();
      expect(b).not.toHaveAttribute('aria-disabled');
    }
    // Ícones decorativos.
    for (const svg of document.querySelectorAll('main svg')) expect(svg).toHaveAttribute('aria-hidden', 'true');
  });

  it('a validade vem de TTL_RESERVA_MIN, não de um número fixo no JSX', () => {
    const fontes = import.meta.glob(['./DetalhePonto.tsx', '../components/ponto/*.tsx'], {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, string>;
    expect(Object.keys(fontes).length).toBeGreaterThan(5);
    for (const [arquivo, codigo] of Object.entries(fontes)) {
      expect(codigo, arquivo).not.toMatch(/\b30\b\s*minutos/);
    }
    expect(fontes['./DetalhePonto.tsx']).toMatch(/\{TTL_RESERVA_MIN\} minutos/);
  });

  it('"Reservar 1 kit" cria a reserva simulada e abre /reserva, sem rede e sem gravar nada', async () => {
    relogio('2026-12-17T10:00');
    const fetchEspiao = vi.spyOn(globalThis, 'fetch');
    const { user, localizacao } = renderApp('/pontos/01');

    await user.click(reservar()!);

    expect(await screen.findByRole('heading', { level: 1, name: termos['reserva.confirmada'].normal })).toBeInTheDocument();
    expect(localizacao().pathname).toBe('/reserva');
    expect(localizacao().search).toBe('');
    expect(localizacao().state).toEqual({ origem: 'ponto' });
    expect(fetchEspiao).not.toHaveBeenCalled();
    expect(window.sessionStorage).toHaveLength(0);
    expect(window.localStorage).toHaveLength(0);
  });

  it('abrir a tela não escolhe o ponto (D17)', () => {
    renderApp('/pontos/01');
    expect(window.sessionStorage.getItem(CHAVE_SESSAO_PONTO)).toBeNull();
  });
});

describe('Detalhe do ponto: reserva indisponível (aviso no lugar do botão)', () => {
  it('fechado com kits: aviso com o próximo horário, sem botão de reservar', () => {
    relogio('2026-12-17T20:00');
    renderApp('/pontos/01');

    const resumo = screen.getByRole('region', { name: 'UBS Central' });
    expect(within(resumo).getByText('Fechado agora')).toBeInTheDocument();
    expect(within(resumo).getByText('· abre amanhã às 7h')).toBeInTheDocument();
    // O ponto tem kits; só está fechado.
    expect(screen.getByText('15 kits disponíveis')).toBeInTheDocument();

    expect(reservar()).toBeNull();
    expect(screen.queryByRole('region', { name: 'Como retirar' })).toBeNull();
    expect(aviso()).toHaveTextContent(
      'Fechado agora · abre amanhã às 7h. A reserva fica disponível quando o ponto abrir.',
    );
    expect(aviso()).toHaveAttribute('tabindex', '-1');
    expect(aviso()).not.toHaveAttribute('role');
  });

  it('fechado sem previsão de abertura', () => {
    comPonto('01', { horario: { segunda_a_sexta: null, sabado: null, domingo: null } });
    renderApp('/pontos/01');
    expect(reservar()).toBeNull();
    expect(aviso()).toHaveTextContent(
      'Fechado agora · sem horário previsto. Não é possível reservar neste ponto agora.',
    );
  });

  it('sem kits: cartão "Indisponível" + "0 kits disponíveis" e aviso com ícone X, mesmo aberto', () => {
    relogio('2026-12-17T10:00');
    renderApp('/pontos/03');

    const kits = screen.getByRole('region', { name: 'Kits neste ponto' });
    expect(within(kits).getByText('Indisponível')).toBeInTheDocument();
    expect(within(kits).queryByText(termos['ponto.kit.conteudo'].normal)).toBeNull();
    expect(within(kits).getByText('0 kits disponíveis').closest('[data-status]')).toHaveAttribute(
      'data-status',
      'indisponivel',
    );
    expect(reservar()).toBeNull();
    expect(aviso()).toHaveAttribute('data-motivo', 'sem-kits');
    expect(aviso()).toHaveTextContent('Sem kits agora. Escolha outro ponto ou volte mais tarde.');
    expect(aviso()!.querySelector('svg')).toHaveAttribute('data-icone', 'status-indisponivel');
  });

  it('sem kits e fechado: vale o aviso de sem kits', () => {
    relogio('2026-12-17T20:00');
    renderApp('/pontos/03');
    expect(aviso()).toHaveAttribute('data-motivo', 'sem-kits');
  });

  it('kits não informados: badge cinza com "?", nunca verde nem vermelho, e aviso', () => {
    relogio('2026-12-17T10:00');
    comPonto('01', { kitsDisponiveis: null });
    renderApp('/pontos/01');

    const kits = screen.getByRole('region', { name: 'Kits neste ponto' });
    expect(within(kits).queryByText('Indisponível')).toBeNull();
    expect(within(kits).queryByText(/0 kits/)).toBeNull();
    expect(within(kits).queryByText(termos['ponto.kit.conteudo'].normal)).toBeNull();
    expect(kits.querySelector('.text-perigo')).toBeNull();

    const badge = screen.getByText('Kits: não informado').closest('[data-status]');
    expect(badge).toHaveAttribute('data-status', 'nao_informado');
    expect(badge!.querySelector('svg')).toHaveAttribute('data-icone', 'status-nao-informado');
    expect(reservar()).toBeNull();
    expect(aviso()).toHaveTextContent('Este ponto não informou os kits. Escolha outro ponto ou volte mais tarde.');
  });
});

describe('Detalhe do ponto: cartão de kits (pedido da usuária em 17/12)', () => {
  const kits = () => screen.getByRole('region', { name: 'Kits neste ponto' });

  it('com kits: "Kit com 4 absorventes" no modo normal e "Kit com 4 itens" no discreto, o número da constante', async () => {
    relogio('2026-12-17T10:00');
    const { user } = renderApp('/pontos/01');
    expect(ABSORVENTES_POR_KIT).toBe(4);
    expect(within(kits()).getByText(`Kit com ${ABSORVENTES_POR_KIT} absorventes`)).toBeInTheDocument();
    expect(kits().querySelector('.text-perigo')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Modo discreto' }));
    expect(within(kits()).getByText(`Kit com ${ABSORVENTES_POR_KIT} itens`)).toBeInTheDocument();
    expect(kits().textContent).not.toMatch(EXPLICITO);
  });

  it('sem kits: "Indisponível" e "0 kits disponíveis" em vermelho (token perigo), com ícone de indisponível', () => {
    relogio('2026-12-17T10:00');
    renderApp('/pontos/03', { discreto: true });
    expect(within(kits()).getByText('Indisponível')).toBeInTheDocument();
    const qtd = within(kits()).getByText('0 kits disponíveis').closest('[data-status]')!;
    expect(qtd).toHaveClass('text-perigo');
    expect(qtd.querySelector('svg')).toHaveAttribute('data-icone', 'status-indisponivel');
    expect(qtd.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(within(kits()).queryByText(/Kit com/)).toBeNull();
  });
});

describe('Detalhe do ponto: ordem dos blocos (D21 e D22, posições alteradas pela usuária em 17/12)', () => {
  const ORDEM = ['Kits neste ponto', 'Banheiro', 'Horários'];
  // O 1º h2 é o nome do ponto, no resumo.
  const titulosH2 = () =>
    screen
      .getAllByRole('heading', { level: 2 })
      .slice(1)
      .map((h) => h.textContent);

  it('com reserva: kits, banheiro, horários, como retirar; Tab passa por Voltar, Reservar, Escolher e Escolher outro', async () => {
    relogio('2026-12-17T10:00');
    const { user } = renderApp('/pontos/01');
    expect(titulosH2()).toEqual([...ORDEM, 'Como retirar']);

    const ordemTab = [
      screen.getByRole('link', { name: 'Voltar' }),
      reservar()!,
      screen.getByRole('button', { name: 'Escolher este ponto' }),
      screen.getByRole('link', { name: 'Escolher outro ponto' }),
    ];
    ordemTab[0]!.focus();
    for (const el of ordemTab.slice(1)) {
      await user.tab();
      expect(document.activeElement).toBe(el);
    }
  });

  it('sem banheiro (04): o bloco "Sem banheiro" fica na mesma posição e o link dele vem antes da reserva no Tab', async () => {
    relogio('2026-12-17T10:00');
    const { user } = renderApp('/pontos/04');
    expect(titulosH2().slice(0, 3)).toEqual(ORDEM);
    screen.getByRole('link', { name: 'Voltar' }).focus();
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Ver pontos com banheiro' }));
  });

  it('sem reserva (03): o aviso vem depois dos horários', () => {
    relogio('2026-12-17T10:00');
    renderApp('/pontos/03');
    expect(titulosH2()).toEqual(ORDEM);
    const horarios = screen.getByRole('region', { name: 'Horários' });
    expect(horarios.compareDocumentPosition(aviso()!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe('Detalhe do ponto: banheiro (D21)', () => {
  it('lista os 7 recursos em ordem fixa, Água corrente e Privacidade primeiro', () => {
    renderApp('/pontos/01');
    expect(linhasRecursos()).toEqual([
      'Água corrente: Disponível',
      'Privacidade: Disponível',
      'Sabonete: Disponível',
      'Papel higiênico: Disponível',
      'Lixeira: Disponível',
      'Tranca na porta: Disponível',
      'Acessibilidade: Disponível',
    ]);
  });

  it('false vira "Indisponível" (ponto 02) sem mudar a ordem', () => {
    renderApp('/pontos/02');
    const linhas = linhasRecursos();
    expect(linhas[0]).toBe('Água corrente: Disponível');
    expect(linhas).toContain('Sabonete: Indisponível');
    expect(linhas).toContain('Acessibilidade: Indisponível');
  });

  it('recurso null vira "Não informado", nunca "Disponível" (ponto 10)', () => {
    renderApp('/pontos/10');
    const li = within(secaoBanheiro())
      .getAllByRole('listitem')
      .find((l) => l.textContent?.startsWith('Acessibilidade'))!;
    expect(li).toHaveTextContent('Acessibilidade: Não informado');
    expect(li.querySelector('[data-status]')).toHaveAttribute('data-status', 'nao_informado');
    expect(li).not.toHaveTextContent(/Disponível/);
  });

  it('sem banheiro (pontos 04, 07 e 09): texto e link para outros banheiros', () => {
    for (const id of ['04', '07', '09']) {
      const { unmount } = renderApp(`/pontos/${id}`);
      const secao = secaoBanheiro();
      expect(within(secao).getByText('Sem banheiro')).toBeInTheDocument();
      expect(within(secao).getByText('Este ponto não tem banheiro.')).toBeInTheDocument();
      expect(within(secao).getByRole('link', { name: 'Ver pontos com banheiro' })).toHaveAttribute(
        'href',
        '/banheiros',
      );
      expect(within(secao).queryByRole('list')).toBeNull();
      unmount();
    }
  });

  it('banheiro não informado: só "Banheiro: não informado"', () => {
    comPonto('01', { banheiro: { possui: null, recursos: null } });
    renderApp('/pontos/01');
    expect(within(secaoBanheiro()).getByText('Banheiro: não informado')).toBeInTheDocument();
    expect(within(secaoBanheiro()).queryByRole('list')).toBeNull();
  });

  it('tem banheiro mas sem lista de recursos: as 7 linhas "Não informado"', () => {
    comPonto('01', { banheiro: { possui: true, recursos: null } });
    renderApp('/pontos/01');
    const linhas = linhasRecursos();
    expect(linhas).toHaveLength(7);
    for (const l of linhas) expect(l).toMatch(/: Não informado$/);
  });
});

describe('Detalhe do ponto: horários da semana (D22)', () => {
  it('mostra as três linhas e marca hoje em texto', () => {
    relogio('2026-12-17T10:00'); // quinta
    renderApp('/pontos/01');
    const secao = screen.getByRole('region', { name: 'Horários' });
    const linhas = [...secao.querySelectorAll('dl > div')].map((d) => d.textContent);
    expect(linhas).toEqual(['Segunda a sexta (hoje)7h às 19h', 'Sábado8h às 12h', 'DomingoFechado']);
    expect(within(secao).getByText('Horário de Brasília.')).toBeInTheDocument();
  });

  it('24 horas e hoje no domingo', () => {
    relogio('2026-12-20T10:00'); // domingo
    renderApp('/pontos/07');
    const secao = screen.getByRole('region', { name: 'Horários' });
    const linhas = [...secao.querySelectorAll('dl > div')].map((d) => d.textContent);
    expect(linhas).toEqual(['Segunda a sexta24 horas', 'Sábado24 horas', 'Domingo (hoje)24 horas']);
  });
});

describe('Detalhe do ponto: id inválido', () => {
  it.each(['/pontos/99', '/pontos/abc'])('%s mostra "Ponto não encontrado" e o caminho de volta', (rota) => {
    renderApp(rota);
    expect(h1()).toHaveTextContent('Ponto não encontrado');
    expect(document.title).toBe('Ponto não encontrado · HerShield');
    expect(screen.getByText('Este ponto não existe ou saiu da lista.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver pontos de apoio' })).toHaveAttribute('href', '/kits');
    expect(screen.getByRole('link', { name: 'Voltar' })).toHaveAttribute('href', '/kits');
    expect(screen.queryByText('Kits neste ponto')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Escolher este ponto' })).toBeNull();
  });
});

describe('Detalhe do ponto: escolher e limpar (D23)', () => {
  it('escolher grava só o id, anuncia e leva o foco a "Limpar escolha"; limpar desfaz', async () => {
    const { user } = renderApp('/pontos/05');
    expect(regiaoDaTela()).toHaveTextContent('');

    await user.click(screen.getByRole('button', { name: 'Escolher este ponto' }));
    expect(window.sessionStorage.getItem(CHAVE_SESSAO_PONTO)).toBe('05');
    expect(Object.keys(window.sessionStorage)).toEqual([CHAVE_SESSAO_PONTO]);
    expect(screen.getByText('Este é o seu ponto escolhido')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Limpar escolha' })).toHaveFocus();
    expect(regiaoDaTela()).toHaveTextContent('Ponto escolhido: UBS Tinga.');
    expect(screen.queryByRole('button', { name: 'Escolher este ponto' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Limpar escolha' }));
    expect(window.sessionStorage.getItem(CHAVE_SESSAO_PONTO)).toBeNull();
    expect(screen.getByRole('button', { name: 'Escolher este ponto' })).toHaveFocus();
    expect(regiaoDaTela()).toHaveTextContent('Escolha de ponto removida.');
  });

  it('com outro ponto escolhido, mostra qual é e troca sem confirmação', async () => {
    window.sessionStorage.setItem(CHAVE_SESSAO_PONTO, '04');
    const { user } = renderApp('/pontos/05');
    expect(screen.getByText('Seu ponto agora: Farmácia Solidária')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Escolher este ponto' }));
    expect(window.sessionStorage.getItem(CHAVE_SESSAO_PONTO)).toBe('05');
    expect(screen.queryByText(/Seu ponto agora/)).toBeNull();
  });

  it('efeito na Home: com o ponto escolhido, o item 1 leva à reserva (fechado: a esta tela); sem ele, a /kits', async () => {
    relogio('2026-12-17T23:00'); // UBS Tinga fechada: não reserva, abre o detalhe
    const { user } = renderApp('/pontos/05');
    await user.click(screen.getByRole('button', { name: 'Escolher este ponto' }));
    await user.click(screen.getByRole('link', { name: 'Voltar' }));
    await user.click(screen.getByRole('link', { name: 'HerShield, página inicial' }));
    const item1 = screen.getByRole('link', { name: termos['menu.absorvente'].normal });
    expect(item1).toHaveAttribute('href', '/reserva');

    await user.click(item1);
    expect(await screen.findByRole('heading', { level: 1, name: 'Ponto de apoio: UBS Tinga' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Limpar escolha' }));
    await user.click(screen.getByRole('link', { name: 'Voltar' }));
    expect(screen.getByRole('link', { name: termos['menu.absorvente'].normal })).toHaveAttribute('href', '/kits');
  });

  it('"Escolher outro ponto" leva a /kits sem limpar a escolha', async () => {
    window.sessionStorage.setItem(CHAVE_SESSAO_PONTO, '05');
    const { user, localizacao } = renderApp('/pontos/05');
    const link = screen.getByRole('link', { name: 'Escolher outro ponto' });
    expect(link).toHaveAttribute('href', '/kits');
    await user.click(link);
    expect(localizacao().pathname).toBe('/kits');
    expect(window.sessionStorage.getItem(CHAVE_SESSAO_PONTO)).toBe('05');
  });
});

describe('Detalhe do ponto: destino do "Voltar" pela origem', () => {
  const voltar = () => screen.getByRole('link', { name: 'Voltar' });

  it('vindo de "Ver detalhes" em /kits: volta a /kits', async () => {
    const { user, localizacao } = renderApp('/kits');
    await user.click(screen.getByRole('link', { name: 'Ver detalhes: Farmácia Solidária' }));
    expect(localizacao().state).toEqual({ origem: 'kits' });
    expect(voltar()).toHaveAttribute('href', '/kits');
  });

  it('vindo do item 1 da Home sem poder reservar (fechado): volta a /', async () => {
    relogio('2026-12-17T23:00');
    window.sessionStorage.setItem(CHAVE_SESSAO_PONTO, '04');
    const { user, localizacao } = renderApp('/');
    await user.click(screen.getByRole('link', { name: termos['menu.absorvente'].normal }));
    await screen.findByRole('heading', { level: 1, name: 'Ponto de apoio: Farmácia Solidária' });
    expect(localizacao().pathname).toBe('/pontos/04');
    expect(voltar()).toHaveAttribute('href', '/');
    await user.click(voltar());
    expect(localizacao().pathname).toBe('/');
  });

  it('vindo de /pontos: volta a /pontos', () => {
    renderApp({ pathname: '/pontos/04', state: { origem: 'pontos' } });
    expect(voltar()).toHaveAttribute('href', '/pontos');
  });

  it.each([undefined, { origem: 'qualquer' }, 'inicio'])('origem ausente ou inválida (%j): volta a /kits', (state) => {
    renderApp({ pathname: '/pontos/04', state });
    expect(voltar()).toHaveAttribute('href', '/kits');
  });

  it('a origem não vai para a URL', async () => {
    window.sessionStorage.setItem(CHAVE_SESSAO_PONTO, '04');
    const { user, localizacao } = renderApp('/');
    await user.click(screen.getByRole('link', { name: termos['menu.absorvente'].normal }));
    expect(localizacao().search).toBe('');
    expect(localizacao().hash).toBe('');
    expect(localizacao().pathname).not.toMatch(/inicio|origem/);
  });
});

describe('Detalhe do ponto: modo discreto', () => {
  it('troca o ícone do produto e a descrição do kit, sem recarregar, e não deixa termo explícito', async () => {
    relogio('2026-12-17T10:00');
    const { user } = renderApp('/pontos/01');
    const kits = () => screen.getByRole('region', { name: 'Kits neste ponto' });
    const icone = () => kits().querySelector('svg[data-icone]');
    const textoAntes = document.querySelector('main')!.textContent;

    expect(icone()).toHaveAttribute('data-icone', 'absorvente');
    expect(icone()).toHaveAttribute('aria-hidden', 'true');
    const h1Antes = h1();

    await user.click(screen.getByRole('button', { name: 'Modo discreto' }));

    expect(icone()).toHaveAttribute('data-icone', 'caixa');
    expect(icone()).toHaveAttribute('aria-hidden', 'true');
    expect(h1()).toBe(h1Antes); // mesmo nó: não recarregou
    // Só a descrição do kit muda (pedido da usuária em 17/12); o resto já era neutro.
    expect(within(kits()).getByText(`Kit com ${ABSORVENTES_POR_KIT} itens`)).toBeInTheDocument();
    expect(document.querySelector('main')!.textContent).toBe(
      textoAntes!.replace(termos['ponto.kit.conteudo'].normal, termos['ponto.kit.conteudo'].discreto),
    );
    for (const texto of textosAcessiveis()) expect(texto).not.toMatch(EXPLICITO);
    expect(document.body.textContent).not.toContain(DESCRICAO_LIXEIRA);
  });

  it('nenhum estado da tela tem termo explícito, nem a descrição da Lixeira, nos dois modos', async () => {
    for (const [id, hora] of [
      ['01', '2026-12-17T10:00'],
      ['01', '2026-12-17T20:00'],
      ['03', '2026-12-17T10:00'],
      ['04', '2026-12-17T10:00'],
      ['10', '2026-12-17T10:00'],
      ['99', '2026-12-17T10:00'],
    ] as const) {
      for (const discreto of [false, true]) {
        relogio(hora);
        const { unmount } = renderApp(`/pontos/${id}`, { discreto });
        // No modo normal, o único termo explícito permitido é a descrição do kit
        // (pedido da usuária em 17/12). No discreto, nenhum.
        const permitido = discreto ? '' : termos['ponto.kit.conteudo'].normal;
        for (const texto of textosAcessiveis())
          expect(texto.replaceAll(permitido || '\u0000', ''), `${id} ${hora} ${discreto}`).not.toMatch(EXPLICITO);
        expect(document.body.textContent).not.toContain(DESCRICAO_LIXEIRA);
        unmount();
        vi.useRealTimers();
      }
    }
  });
});

describe('Detalhe do ponto: o estado muda com a tela aberta (relógio de 1 min)', () => {
  it('18h59 → 19h na UBS Central: o botão some, o foco vai para o aviso e há anúncio', () => {
    relogio('2026-12-17T18:59');
    renderApp('/pontos/01');
    act(() => reservar()!.focus());
    expect(reservar()).toHaveFocus();
    expect(screen.getByText('Aberto agora')).toBeInTheDocument();

    avancarUmMinuto();

    expect(reservar()).toBeNull();
    expect(within(screen.getByRole('region', { name: 'UBS Central' })).getByText('Fechado agora')).toBeInTheDocument();
    expect(aviso()).toHaveFocus();
    expect(regiaoDaTela()).toHaveTextContent('O ponto fechou. Não é possível reservar agora.');
  });

  it('sem foco no botão, só anuncia', () => {
    relogio('2026-12-17T18:59');
    renderApp('/pontos/01');
    avancarUmMinuto();
    expect(aviso()).not.toHaveFocus();
    expect(regiaoDaTela()).toHaveTextContent('O ponto fechou.');
  });

  it('6h59 → 7h: o botão aparece e é anunciado, sem mover o foco', () => {
    relogio('2026-12-17T06:59');
    renderApp('/pontos/01');
    expect(reservar()).toBeNull();
    const focoAntes = document.activeElement;

    avancarUmMinuto();

    expect(reservar()).toBeInTheDocument();
    expect(document.activeElement).toBe(focoAntes);
    expect(regiaoDaTela()).toHaveTextContent('O ponto abriu. Já é possível reservar.');
  });

  it('não anuncia nada ao abrir a tela nem a cada minuto sem mudança', () => {
    relogio('2026-12-17T10:00');
    renderApp('/pontos/01');
    avancarUmMinuto();
    expect(regiaoDaTela()).toHaveTextContent('');
  });
});

describe('Detalhe do ponto: privacidade', () => {
  it('nada vai para a URL ou o armazenamento além de hershield.ponto (e do modo)', async () => {
    relogio('2026-12-17T10:00');
    const fetchEspiao = vi.spyOn(globalThis, 'fetch');
    const { user, localizacao } = renderApp('/kits');

    await user.click(screen.getByRole('link', { name: 'Ver detalhes: UBS Central' }));
    await user.click(screen.getByRole('button', { name: 'Modo discreto' }));
    await user.click(screen.getByRole('button', { name: 'Escolher este ponto' }));
    avancarUmMinuto();

    const { pathname, search, hash, state } = localizacao();
    expect(pathname).toBe('/pontos/01');
    expect(search + hash).toBe('');
    expect(state).toEqual({ origem: 'kits' });

    expect(Object.keys(window.sessionStorage).sort()).toEqual([CHAVE_SESSAO_MODO, CHAVE_SESSAO_PONTO].sort());
    expect(window.sessionStorage.getItem(CHAVE_SESSAO_PONTO)).toBe('01');
    expect(window.localStorage).toHaveLength(0);
    expect(document.cookie).toBe('');
    expect(fetchEspiao).not.toHaveBeenCalled();
  });
});
