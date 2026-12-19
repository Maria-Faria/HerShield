import { screen, waitFor, within } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usarApiPontos, usarCatalogo } from '../dados/pontos';
import { renderApp } from '../test/renderApp';
import { dataRelato } from './telas/Relatos';

/**
 * Painel da equipe (docs/telas/painel.md) com fetch mockado. Cada rota da
 * API responde pelo mapa `respostas`; a chave é "MÉTODO caminho".
 */
type Resp = { status: number; corpo?: unknown; cabecalhos?: Record<string, string> } | 'rede';
let respostas: Record<string, Resp | Resp[]>;
let chamadas: { metodo: string; caminho: string; corpo: unknown }[];

const GERAL = { autenticado: true, ponto_id: null, ponto_nome: null, inatividade_min: 30, expira_em: '2026-12-18T20:00:00Z' };
const PONTO = { ...GERAL, ponto_id: '01', ponto_nome: 'UBS Jardim Aurora' };

function responder(chave: string, r: Resp | Resp[]) {
  respostas[chave] = r;
}

beforeEach(() => {
  vi.stubEnv('VITE_FONTE_DADOS', 'api');
  chamadas = [];
  respostas = { 'GET /api/admin/sessao': { status: 200, corpo: GERAL } };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (caminho: string, init?: RequestInit) => {
      const metodo = init?.method ?? 'GET';
      chamadas.push({ metodo, caminho, corpo: init?.body ? JSON.parse(String(init.body)) : undefined });
      let r = respostas[`${metodo} ${caminho}`];
      if (Array.isArray(r)) r = r.length > 1 ? r.shift()! : r[0];
      if (!r) r = { status: 404, corpo: { erro: 'nao_encontrado' } };
      if (r === 'rede') throw new TypeError('Failed to fetch');
      return new Response(JSON.stringify(r.corpo ?? {}), {
        status: r.status,
        headers: { 'Content-Type': 'application/json', ...r.cabecalhos },
      });
    }),
  );
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  usarCatalogo();
});

async function semViolacoes(container: HTMLElement) {
  const r = await axe.run(container, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

describe('entrada e sessão', () => {
  it('com a fonte local, mostra "Disponível só com a API"', async () => {
    vi.stubEnv('VITE_FONTE_DADOS', 'local');
    renderApp('/equipe');
    expect(await screen.findByText('Disponível só com a API.')).toBeInTheDocument();
    expect(chamadas).toEqual([]);
  });

  it('chama /sessao uma só vez, põe noindex e não tem cabeçalho público', async () => {
    renderApp('/equipe/retirada');
    await screen.findByRole('heading', { level: 1, name: 'Validar retirada' });
    expect(chamadas.filter((c) => c.caminho === '/api/admin/sessao')).toHaveLength(1);
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex');
    expect(screen.queryByRole('button', { name: /modo discreto/i })).not.toBeInTheDocument();
  });

  it('login: campos vazios, 401 sem dizer qual campo, 429 com minutos e entrada', async () => {
    responder('GET /api/admin/sessao', { status: 401, corpo: { erro: 'nao_autenticado' } });
    const { user, container } = renderApp('/equipe');
    await screen.findByRole('heading', { level: 1, name: 'Entrar no painel' });
    await semViolacoes(container);

    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(screen.getByText('Digite o e-mail.')).toBeInTheDocument();
    expect(screen.getByLabelText('E-mail')).toHaveFocus();

    await user.type(screen.getByLabelText('E-mail'), 'equipe@exemplo.org');
    await user.type(screen.getByLabelText('Senha'), 'errada');
    responder('POST /api/admin/login', { status: 401, corpo: { erro: 'credenciais_invalidas' } });
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha incorretos. Confira e tente de novo.');
    expect(screen.getByLabelText('Senha')).toHaveValue('');
    expect(screen.getByLabelText('E-mail')).toHaveValue('equipe@exemplo.org');

    responder('POST /api/admin/login', { status: 429, corpo: { erro: 'limite' }, cabecalhos: { 'Retry-After': '600' } });
    await user.type(screen.getByLabelText('Senha'), 'x');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Espere 10 minutos');

    responder('POST /api/admin/login', { status: 200, corpo: GERAL });
    await user.type(screen.getByLabelText('Senha'), 'certa');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Validar retirada' })).toBeInTheDocument();
    expect(chamadas.filter((c) => c.caminho === '/api/admin/login').at(-1)?.corpo).toEqual({ email: 'equipe@exemplo.org', senha: 'certa' });
    expect(sessionStorage.length).toBe(sessionStorage.getItem('hershield.modo') === null ? 0 : 1);
  });

  it('um 401 no meio do uso volta ao login com o aviso', async () => {
    const { user } = renderApp('/equipe/retirada');
    await user.type(await screen.findByLabelText('Código de retirada'), '482913');
    responder('POST /api/admin/retiradas', { status: 401, corpo: { erro: 'nao_autenticado' } });
    await user.click(screen.getByRole('button', { name: 'Confirmar retirada' }));
    expect(await screen.findByText('Sua sessão terminou. Entre de novo para continuar.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Entrar no painel' })).toBeInTheDocument();
  });

  it('admin de ponto não vê Relatos no menu e a rota digitada mostra o aviso', async () => {
    responder('GET /api/admin/sessao', { status: 200, corpo: PONTO });
    renderApp('/equipe/relatos');
    expect(await screen.findByText('Esta área é só para a coordenação geral.')).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Painel' });
    expect(within(nav).queryByRole('link', { name: 'Relatos' })).not.toBeInTheDocument();
    expect(screen.getByText('Ponto: UBS Jardim Aurora')).toBeInTheDocument();
  });
});

describe('Validar retirada', () => {
  async function validar(r: Resp, codigo = '482913') {
    const tela = renderApp('/equipe/retirada');
    responder('POST /api/admin/retiradas', r);
    await tela.user.type(await screen.findByLabelText('Código de retirada'), codigo);
    await tela.user.click(screen.getByRole('button', { name: 'Confirmar retirada' }));
    return tela;
  }

  it('menos de 6 dígitos não chama a API', async () => {
    await validar({ status: 200 }, '4829');
    expect(screen.getByText(/O código tem 6 dígitos\./)).toBeInTheDocument();
    expect(chamadas.some((c) => c.caminho === '/api/admin/retiradas')).toBe(false);
  });

  it('sucesso: status, saldo, campo vazio e com foco; o código vai só no corpo', async () => {
    const { container } = await validar({
      status: 200,
      corpo: { status: 'retirada', ponto_id: '01', saldo_fisico: 9, reservas_ativas: 2, kits_disponiveis: 7 },
    });
    expect(await screen.findByText('Retirada confirmada')).toBeInTheDocument();
    expect(screen.getByText('No ponto agora: 9 kits · 2 reservados · 7 disponíveis')).toBeInTheDocument();
    expect(screen.getByLabelText('Código de retirada')).toHaveValue('');
    expect(screen.getByLabelText('Código de retirada')).toHaveFocus();
    const c = chamadas.find((x) => x.caminho === '/api/admin/retiradas')!;
    expect(c.corpo).toEqual({ codigo: '482 913' });
    expect(chamadas.every((x) => !x.caminho.includes('482'))).toBe(true);
    await semViolacoes(container);
  });

  it.each([
    [{ status: 404, corpo: { erro: 'invalido' } }, 'Código não encontrado', 'x'],
    [{ status: 409, corpo: { erro: 'ja_retirada' } }, 'Este kit já foi retirado', 'x'],
    [{ status: 410, corpo: { erro: 'vencida' } }, 'Reserva vencida', 'relogio'],
    [{ status: 409, corpo: { erro: 'cancelada' } }, 'Reserva cancelada', 'x'],
    [{ status: 409, corpo: { erro: 'inconsistencia_estoque' } }, 'Estoque não confere', 'exclamacao'],
    [{ status: 429, corpo: { erro: 'limite' }, cabecalhos: { 'Retry-After': '120' } }, 'Muitas tentativas', 'relogio'],
    ['rede' as const, 'Não deu para validar', 'exclamacao'],
  ])('erro %#: título, ícone e o código continua no campo', async (r, titulo, icone) => {
    await validar(r);
    const alerta = await screen.findByRole('alert');
    expect(alerta).toHaveTextContent(titulo);
    expect(alerta.querySelector(`[data-icone="${icone}"]`)).not.toBeNull();
    expect(screen.getByLabelText('Código de retirada')).toHaveValue('482 913');
  });

  it('os quatro erros de código têm textos diferentes', async () => {
    const textos = new Set<string>();
    for (const [status, erro] of [[404, 'invalido'], [409, 'ja_retirada'], [410, 'vencida'], [409, 'cancelada']] as const) {
      const { unmount } = await validar({ status, corpo: { erro } });
      textos.add((await screen.findByRole('alert')).textContent ?? '');
      unmount();
    }
    expect(textos.size).toBe(4);
  });
});

describe('Estoque', () => {
  const ESTOQUE = {
    pontos: [
      { ponto_id: '02', nome: 'CRAS Vila Esperança', saldo_fisico: 5, reservas_ativas: 0, kits_disponiveis: 5 },
      { ponto_id: '01', nome: 'UBS Jardim Aurora', saldo_fisico: 10, reservas_ativas: 3, kits_disponiveis: 7 },
    ],
  };

  it('ajuste "Tirar" envia número negativo; 409 abaixo_das_reservas explica o máximo', async () => {
    responder('GET /api/admin/estoque', { status: 200, corpo: ESTOQUE });
    const { user, container } = renderApp('/equipe/estoque');
    await screen.findByLabelText('Ponto de apoio');
    expect(screen.getByLabelText('Ponto de apoio')).toHaveValue('02'); // ordem alfabética
    await user.selectOptions(screen.getByLabelText('Ponto de apoio'), '01');
    expect(screen.getByText('7 de 10 kits estão livres para reserva.')).toBeInTheDocument();
    await semViolacoes(container);

    await user.click(screen.getByLabelText('Corrigir a contagem'));
    await user.click(screen.getByLabelText('Tirar kits'));
    await user.type(screen.getByLabelText('Quantos kits?'), '9');
    expect(screen.getByText('Vai ficar: 1 kits no ponto.')).toBeInTheDocument();
    responder('POST /api/admin/reposicoes', { status: 409, corpo: { erro: 'abaixo_das_reservas', saldo_fisico: 10, reservas_ativas: 3 } });
    await user.click(screen.getByRole('button', { name: 'Registrar' }));
    const alerta = await screen.findByRole('alert');
    expect(alerta).toHaveTextContent('Não dá para tirar tantos kits');
    expect(alerta).toHaveTextContent('Há 3 kits reservados');
    expect(alerta).toHaveTextContent('Tire no máximo 7 kits');
    expect(screen.getByLabelText('Quantos kits?')).toHaveFocus();
    expect(screen.getByLabelText('Quantos kits?')).toHaveAttribute('aria-invalid', 'true');
    expect(chamadas.find((c) => c.metodo === 'POST')?.corpo).toEqual({ ponto_id: '01', tipo: 'ajuste', quantidade: -9 });

    responder('POST /api/admin/reposicoes', {
      status: 200,
      corpo: { tipo: 'ajuste', quantidade: -2, ponto_id: '01', saldo_fisico: 8, reservas_ativas: 3, kits_disponiveis: 5 },
    });
    await user.clear(screen.getByLabelText('Quantos kits?'));
    await user.type(screen.getByLabelText('Quantos kits?'), '2');
    await user.click(screen.getByRole('button', { name: 'Registrar' }));
    expect(await screen.findByText('Contagem corrigida.')).toBeInTheDocument();
    expect(screen.getByText(/−2 kits\. No ponto agora: 8 · reservados: 3 · disponíveis: 5\./)).toBeInTheDocument();
    expect(screen.getByText('5 de 8 kits estão livres para reserva.')).toBeInTheDocument();
  });

  it('admin geral vê a tabela por ponto; admin de ponto vê "Kits neste ponto"', async () => {
    responder('GET /api/admin/estoque', { status: 200, corpo: ESTOQUE });
    const { unmount } = renderApp('/equipe/estoque');
    const tabela = await screen.findByRole('table', { name: 'Estoque por ponto agora' });
    expect(within(tabela).getByRole('row', { name: 'UBS Jardim Aurora 10 3 7' })).toBeInTheDocument();
    expect(screen.queryByText('Kits no ponto')).not.toBeInTheDocument();
    unmount();
    responder('GET /api/admin/sessao', { status: 200, corpo: PONTO });
    responder('GET /api/admin/estoque', { status: 200, corpo: { pontos: [ESTOQUE.pontos[1]] } });
    renderApp('/equipe/estoque');
    expect(await screen.findByText('Kits neste ponto')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('quantidade fora de 1 a 10000 não chama a API', async () => {
    responder('GET /api/admin/estoque', { status: 200, corpo: ESTOQUE });
    const { user } = renderApp('/equipe/estoque');
    await user.click(await screen.findByRole('button', { name: 'Registrar' }));
    expect(screen.getByText('Digite um número de 1 a 10000.')).toBeInTheDocument();
    expect(chamadas.some((c) => c.metodo === 'POST')).toBe(false);
  });
});

describe('Banheiro', () => {
  const ponto = (id: string, nome: string, possui: boolean | null) => ({
    id,
    nome,
    rua: null,
    numero: null,
    bairro: 'Centro',
    cidade: 'Cidade',
    horario: { segunda_a_sexta: null, sabado: null, domingo: null },
    kits_disponiveis: 1,
    aceita_reserva: false,
    possui_banheiro: possui,
    recursos: possui
      ? [
          { id: '01', nome: 'Água corrente', status: 'disponivel' },
          { id: '07', nome: 'Privacidade', status: 'nao_informado' },
        ]
      : null,
  });

  beforeEach(() => {
    usarApiPontos();
    responder('GET /api/pontos', {
      status: 200,
      corpo: { pontos: [ponto('01', 'UBS Jardim Aurora', true), ponto('02', 'Biblioteca Sem Banheiro', false)] },
    });
  });

  it('salva só o recurso alterado e "Não informado" não vira "Disponível"', async () => {
    const { user, container } = renderApp('/equipe/banheiro');
    await user.selectOptions(await screen.findByLabelText('Ponto de apoio'), '01');
    const privacidade = screen.getByRole('group', { name: /Privacidade/ });
    expect(within(privacidade).getByLabelText('Não informado')).toBeChecked();
    expect(within(privacidade).getByLabelText('Disponível')).not.toBeChecked();
    await semViolacoes(container);

    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }));
    expect(screen.getByText('Nada para salvar.')).toBeInTheDocument();

    await user.click(within(privacidade).getByLabelText('Indisponível'));
    expect(within(screen.getByRole('group', { name: /Privacidade/ })).getByText('Alterado')).toBeInTheDocument();
    responder('PATCH /api/admin/pontos/01/recursos', {
      status: 200,
      corpo: { ponto_id: '01', recursos: [{ id: '01', nome: 'Água corrente', status: 'disponivel' }, { id: '07', nome: 'Privacidade', status: 'indisponivel' }] },
    });
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }));
    expect(await screen.findByText('Banheiro atualizado.')).toBeInTheDocument();
    expect(chamadas.find((c) => c.metodo === 'PATCH')?.corpo).toEqual({ recursos: { '07': 'indisponivel' } });
    expect(screen.queryByText('Alterado')).not.toBeInTheDocument();
  });

  it('ponto sem banheiro não mostra formulário; 422 mostra a mensagem', async () => {
    const { user } = renderApp('/equipe/banheiro');
    await screen.findByLabelText('Ponto de apoio');
    expect(screen.getByText('Este ponto não tem banheiro cadastrado.')).toBeInTheDocument(); // "Biblioteca" vem primeiro
    await user.selectOptions(screen.getByLabelText('Ponto de apoio'), '01');
    await user.click(within(screen.getByRole('group', { name: /Água corrente/ })).getByLabelText('Indisponível'));
    responder('PATCH /api/admin/pontos/01/recursos', { status: 422, corpo: { erro: 'recurso_invalido' } });
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Um dos itens não existe mais.');
  });
});

describe('Relatos', () => {
  const relato = (id: number, extra: object = {}) => ({
    id,
    ponto_id: '01',
    ponto_nome: 'UBS Jardim Aurora',
    criado_em: '2026-12-18T15:00:00Z',
    categorias: [{ id: '08', nome: 'Outros' }],
    descricao: '<img src=x onerror=alert(1)> texto',
    especificar_outros: 'porta trancada',
    status_moderacao: 'pendente',
    moderado_em: null,
    ...extra,
  });

  it('texto puro; aprovar apaga o texto, tira o cartão de Pendentes e foca o próximo', async () => {
    responder('GET /api/admin/relatos', { status: 200, corpo: { relatos: [relato(7), relato(8, { descricao: null, especificar_outros: null })], total: 2 } });
    const { user, container } = renderApp('/equipe/relatos');
    expect(await screen.findByText('2 pendentes de 2')).toBeInTheDocument();
    expect(screen.getByText('<img src=x onerror=alert(1)> texto')).toBeInTheDocument();
    expect(container.querySelector('article img')).toBeNull();
    expect(screen.getAllByText(`Recebido em ${dataRelato('2026-12-18T15:00:00Z')}`)).toHaveLength(2);
    expect(dataRelato('2026-12-18T15:00:00Z')).toBe('18/12, 12h');
    await semViolacoes(container);

    responder('PATCH /api/admin/relatos/7', { status: 200, corpo: { id: 7, status_moderacao: 'aprovado' } });
    const botoes = screen.getAllByRole('button', { name: /^Aprovar relato de UBS Jardim Aurora/ });
    await user.click(botoes[0]);
    expect(await screen.findByText('Relato aprovado.')).toBeInTheDocument();
    expect(screen.queryByText(/onerror/)).not.toBeInTheDocument();
    expect(screen.getByText('1 pendentes de 2')).toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 2, name: 'UBS Jardim Aurora' })).toHaveFocus();
    expect(chamadas.find((c) => c.metodo === 'PATCH')?.corpo).toEqual({ status: 'aprovado' });

    await user.click(screen.getByLabelText('Moderados'));
    expect(screen.getByText('Aprovado')).toBeInTheDocument();
    expect(screen.getByText('Texto apagado após a moderação.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Mudar para rejeitado/ })).toBeInTheDocument();
  });

  it('sem conexão ao moderar mantém o relato pendente', async () => {
    responder('GET /api/admin/relatos', { status: 200, corpo: { relatos: [relato(7)], total: 1 } });
    responder('PATCH /api/admin/relatos/7', 'rede');
    const { user } = renderApp('/equipe/relatos');
    await user.click(await screen.findByRole('button', { name: /^Rejeitar relato/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem conexão. O relato continua pendente.');
    expect(screen.getByText('porta trancada')).toBeInTheDocument();
  });

  it('lista vazia', async () => {
    responder('GET /api/admin/relatos', { status: 200, corpo: { relatos: [], total: 0 } });
    renderApp('/equipe/relatos');
    expect(await screen.findByText('Nenhum relato para moderar agora.')).toBeInTheDocument();
  });
});

describe('Indicadores', () => {
  const f = (valor: number | string, de: number) => ({ valor, de });
  const base = {
    dados_simulados: true,
    gerado_em: '2026-12-18T17:05:00Z',
    escopo: { ponto_id: null },
    observacoes: ['Os números são de dados simulados.'],
    estoque: { pontos: 10, saldo_fisico: 95, reservas_ativas: f(3, 95), kits_disponiveis: f(92, 95), pontos_sem_kit: f(1, 10) },
    reservas_7_dias: { criadas: 30, retiradas: f(18, 30), canceladas: f(4, 30), expiradas: f(5, 30), ativas: f(3, 30), recusadas_sem_estoque: f(2, 32) },
    movimentacoes_30_dias: { retiradas: 40, kits_repostos: 20 },
    buscas_sem_opcao_30_dias: 6,
    relatos: {
      aprovados: f(12, 20),
      pendentes: f(6, 20),
      rejeitados: f('<5', 20),
      por_categoria: [{ id: '01', nome: 'Banheiro fechado', ...f('<5', 12) }, { id: '02', nome: 'Sem kit', ...f(9, 12) }],
      por_ponto: [{ ponto_id: '01', nome: 'UBS Jardim Aurora', ...f(12, 12) }],
    },
  };


  it('selo, denominadores, "<5" falado como "menos de 5" e tabela', async () => {
    responder('GET /api/admin/indicadores', { status: 200, corpo: base });
    const { container } = renderApp('/equipe/indicadores');
    expect(await screen.findByText('Dados simulados')).toBeInTheDocument();
    expect(await screen.findByText('Atualizado às 14:05')).toBeInTheDocument();
    expect(screen.getByText('Rede: 10 pontos')).toBeInTheDocument();
    // Reservas: só a tabela, com o denominador em cada linha e sem linha de total.
    expect(screen.queryByText('30 reservas criadas')).not.toBeInTheDocument();
    const reservas = screen.getByRole('table', { name: 'Reservas dos últimos 7 dias' });
    expect(within(reservas).getByRole('row', { name: 'Retiradas 18 de 30 (60%)' })).toBeInTheDocument();
    expect(within(reservas).getAllByRole('row')).toHaveLength(5); // cabeçalho + 4
    expect(screen.getByText('Kits na rede')).toBeInTheDocument();
    // Relatos: lista do maior para o menor, "<5" no fim e explicado na legenda.
    const cats = within(screen.getByRole('list', { name: 'Problemas mais relatados' })).getAllByRole('listitem');
    expect(cats[0]).toHaveTextContent('Sem kit9 de 12 relatos aprovados (75%)');
    expect(cats[1]).toHaveTextContent(/^Banheiro fechado.*menos de 5 de 12 relatos aprovados$/);
    expect(screen.getByText(/menos de 5, número oculto para proteger quem relatou/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Relatos' })).toBeInTheDocument();
    expect(chamadas.filter((c) => c.caminho === '/api/admin/indicadores')).toHaveLength(1);
    await semViolacoes(container);
  });

  it('relatos: null não renderiza o bloco e mostra a nota', async () => {
    responder('GET /api/admin/sessao', { status: 200, corpo: PONTO });
    responder('GET /api/admin/indicadores', {
      status: 200,
      corpo: { ...base, escopo: { ponto_id: '01' }, buscas_sem_opcao_30_dias: null, relatos: null },
    });
    renderApp('/equipe/indicadores');
    expect(await screen.findByText('Os relatos aparecem só para a coordenação geral, para proteger quem relatou.')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2, name: 'Relatos' })).not.toBeInTheDocument();
    expect(screen.queryByText('Buscas sem opção')).not.toBeInTheDocument();
    expect(screen.queryByText('Pontos sem kit')).not.toBeInTheDocument();
  });

  it('erro de carga oferece "Tentar de novo"', async () => {
    responder('GET /api/admin/indicadores', ['rede' as const, { status: 200, corpo: base }]);
    const { user } = renderApp('/equipe/indicadores');
    await user.click(await screen.findByRole('button', { name: 'Tentar de novo' }));
    await waitFor(() => expect(screen.getByRole('table', { name: 'Reservas dos últimos 7 dias' })).toBeInTheDocument());
  });
});
