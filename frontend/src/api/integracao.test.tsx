/**
 * Integração com a API pública (api/src/App.php), com fetch mockado: formatos,
 * erros e privacidade. A jornada real (PHP + MySQL) é conferida à parte.
 */
import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import publico from '../data/catalogo-publico.json';
import { invalidarPontos, mapearDaApi, registrarTentativaSemOpcao, usarApiPontos } from '../dados/pontos';
import { termos } from '../discreto/termos';
import { ErroReserva, servicoReserva, usarServicoApi } from '../reserva/servicoReserva';
import { renderApp } from '../test/renderApp';
import { ErroApi, fonteDados } from './cliente';

// ------------------------------------------------------------ dublê da API

type Status = 'disponivel' | 'indisponivel' | 'nao_informado';
const statusDe = (v: boolean | null): Status => (v === true ? 'disponivel' : v === false ? 'indisponivel' : 'nao_informado');

/** GET /api/pontos no formato da API, a partir do catálogo público. */
function corpoPontos(ajuste: (p: Record<string, unknown>) => Record<string, unknown> = (p) => p) {
  return {
    pontos: publico.pontos_de_apoio.map((p) =>
      ajuste({
        id: p.id,
        nome: p.nome,
        rua: p.rua,
        numero: p.numero,
        bairro: p.bairro,
        cidade: p.cidade,
        horario: p.horario_funcionamento,
        aberto_agora: true,
        fecha_as: null,
        proxima_abertura: null,
        kits_disponiveis: p.kits,
        aceita_reserva: true,
        possui_banheiro: p.possui_banheiro === true,
        recursos: p.recursos_banheiro
          ? publico.recursos_dos_banheiros.map((r) => ({
              id: r.id,
              nome: r.nome,
              status: statusDe((p.recursos_banheiro as Record<string, boolean | null>)[r.id] ?? null),
            }))
          : null,
      }),
    ),
    gerado_em: '2026-12-17T13:00:00Z',
  };
}

const json = (status: number, corpo: unknown) =>
  new Response(corpo === null ? null : JSON.stringify(corpo), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

type Rota = (init: RequestInit | undefined) => Response | Promise<Response>;
let rotas: Record<string, Rota>;
let fetchMock: import('vitest').MockInstance<typeof fetch>;
type Chamada = { url: string; init: RequestInit };
const chamadas = (): Chamada[] => fetchMock.mock.calls.map(([url, init]) => ({ url: String(url), init: init as RequestInit }));
const corpoDe = (init: RequestInit) => JSON.parse(String(init.body)) as Record<string, unknown>;

const CODIGO = '482913';
const respostaReserva = (pontoId = '01') => ({
  codigo: CODIGO,
  ponto_id: pontoId,
  criada_em: '2026-12-17T13:00:00Z',
  expira_em: '2026-12-17T13:30:00Z',
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-17T10:00:00-03:00')); // quinta, 10h em SP
  rotas = {
    'GET /api/pontos': () => json(200, corpoPontos()),
    'POST /api/reservas': () => json(201, respostaReserva()),
    'POST /api/reservas/cancelamento': () => json(200, { status: 'cancelada' }),
    'POST /api/tentativas-sem-opcao': () => json(201, { status: 'registrado' }),
  };
  fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
    const rota = rotas[`${init?.method ?? 'GET'} ${String(url)}`];
    return rota ? rota(init) : json(404, { erro: 'nao_encontrado' });
  });
});

afterEach(() => {
  fetchMock.mockRestore();
});

// ------------------------------------------------------------ fonte e mapeamento

describe('fonte dos dados', () => {
  it('nos testes o padrão é local (VITE_FONTE_DADOS ausente, MODE=test)', () => {
    expect(fonteDados()).toBe('local');
  });
});

describe('GET /api/pontos → PontoApoio', () => {
  it('mapeia rua, kits, aceita_reserva e o status dos recursos (nao_informado nunca vira disponível)', () => {
    const pontos = mapearDaApi(
      corpoPontos((p) =>
        p.id === '01'
          ? {
              ...p,
              aceita_reserva: false,
              recursos: [
                { id: '01', nome: 'Água corrente', status: 'disponivel' },
                { id: '02', nome: 'Sabonete', status: 'indisponivel' },
                { id: '03', nome: 'Papel higiênico', status: 'nao_informado' },
                { id: '04', nome: 'Lixeira', status: 'qualquer-coisa' },
              ],
            }
          : p,
      ),
    );
    const ubs = pontos.find((p) => p.id === '01')!;
    expect(ubs).toMatchObject({ rua: 'Rua das Violetas', numero: '120', kitsDisponiveis: 15, aceitaReserva: false });
    expect(ubs.banheiro.recursos).toEqual({ '01': true, '02': false, '03': null, '04': null });
    const semBanheiro = pontos.find((p) => p.banheiro.possui === false)!;
    expect(semBanheiro.banheiro.recursos).toBeNull();
  });

  it('kits_disponiveis null continua "não informado"', () => {
    const [p] = mapearDaApi(corpoPontos((p) => ({ ...p, kits_disponiveis: null })));
    expect(p!.kitsDisponiveis).toBeNull();
  });

  it('formato inesperado lança erro (a tela mostra "Tentar de novo")', () => {
    expect(() => mapearDaApi({})).toThrow();
    expect(() => mapearDaApi({ pontos: [{ id: 1 }] })).toThrow();
  });
});

// ------------------------------------------------------------ telas com a API

describe('/kits e detalhe com a API', () => {
  it('/kits: carrega por GET /api/pontos, sem query string, e mostra os pontos', async () => {
    usarApiPontos();
    renderApp('/kits');
    expect(screen.getByText('Carregando os pontos de apoio.')).toHaveAttribute('role', 'status');
    expect(await screen.findByRole('article', { name: 'UBS Central' })).toBeInTheDocument();
    const gets = chamadas().filter((c) => c.url.startsWith('/api/pontos'));
    expect(gets).toHaveLength(1);
    expect(gets[0]!.url).toBe('/api/pontos');
    expect(gets[0]!.init.method).toBe('GET');
  });

  it('/kits: erro de rede mostra o alerta e "Tentar de novo" recupera; a busca digitada não vai à rede', async () => {
    let falhar = true;
    rotas['GET /api/pontos'] = () => (falhar ? Promise.reject(new TypeError('rede')) : json(200, corpoPontos()));
    usarApiPontos();
    const { user } = renderApp('/kits');
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar os pontos.');
    const tentar = screen.getByRole('button', { name: 'Tentar de novo' });
    expect(tentar).toHaveFocus();
    falhar = false;
    await user.click(tentar);
    expect(await screen.findByRole('article', { name: 'UBS Central' })).toBeInTheDocument();

    await user.type(screen.getByRole('searchbox', { name: 'Cidade, bairro ou local' }), 'tinga{Enter}');
    for (const c of chamadas()) {
      expect(c.url).not.toMatch(/\?|tinga/i);
      expect(String(c.init.body ?? '')).not.toMatch(/tinga/i);
    }
  });

  it('/kits: resposta 500 também cai no erro com "Tentar de novo"', async () => {
    rotas['GET /api/pontos'] = () => json(500, { erro: 'erro_interno' });
    usarApiPontos();
    renderApp('/kits');
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar os pontos.');
  });

  it('detalhe: mostra a rua da API e o recurso "Não informado"', async () => {
    rotas['GET /api/pontos'] = () =>
      json(
        200,
        corpoPontos((p) =>
          p.id === '01'
            ? { ...p, recursos: [{ id: '01', nome: 'Água corrente', status: 'nao_informado' }] }
            : p,
        ),
      );
    usarApiPontos();
    renderApp('/pontos/01');
    expect(screen.getByText('Carregando ponto…')).toHaveAttribute('role', 'status');
    expect(await screen.findByText('Rua das Violetas, 120, Centro, Porto Lilás')).toBeInTheDocument();
    const agua = screen.getByText('Água corrente').closest('li')!;
    expect(within(agua).getByText('Não informado')).toBeInTheDocument();
  });

  it('detalhe: aceita_reserva false da API troca o botão pelo aviso', async () => {
    rotas['GET /api/pontos'] = () => json(200, corpoPontos((p) => ({ ...p, aceita_reserva: false })));
    usarApiPontos();
    renderApp('/pontos/01');
    await screen.findByText('Rua das Violetas, 120, Centro, Porto Lilás');
    expect(screen.queryByRole('button', { name: 'Reservar 1 kit' })).toBeNull();
    expect(document.getElementById('aviso-reserva')).toHaveAttribute('data-motivo', 'sem-kits');
  });
});

// ------------------------------------------------------------ reserva e cancelamento

describe('POST /api/reservas e /api/reservas/cancelamento', () => {
  it('cria com {ponto_id} em JSON e converte a resposta 201', async () => {
    usarServicoApi();
    const r = await servicoReserva().criar({ pontoId: '01', disponivel: 15 }, new Date());
    expect(r).toEqual({
      pontoId: '01',
      codigo: CODIGO,
      criadaEm: Date.parse('2026-12-17T13:00:00Z'),
      expiraEm: Date.parse('2026-12-17T13:30:00Z'),
    });
    const [c] = chamadas();
    expect(c!.url).toBe('/api/reservas');
    expect(c!.init.method).toBe('POST');
    expect(new Headers(c!.init.headers).get('Content-Type')).toBe('application/json');
    expect(corpoDe(c!.init)).toEqual({ ponto_id: '01' });
  });

  it('aceita o código com espaço ("482 913")', async () => {
    rotas['POST /api/reservas'] = () => json(201, { ...respostaReserva(), codigo: '482 913' });
    usarServicoApi();
    expect((await servicoReserva().criar({ pontoId: '01', disponivel: 15 }, new Date())).codigo).toBe(CODIGO);
  });

  it.each([
    [409, 'sem_estoque', 'sem-kits'],
    [409, 'fechado', 'fechado'],
    [409, 'fecha_em_breve', 'fecha-em-breve'],
    [404, 'ponto_inexistente', 'sem-kits'],
    [429, 'limite', 'limite'],
    [503, 'tente_novamente', 'tente-novamente'],
  ])('%i %s → recusa "%s"', async (status, erro, motivo) => {
    rotas['POST /api/reservas'] = () => json(status, { erro });
    usarServicoApi();
    const p = servicoReserva().criar({ pontoId: '01', disponivel: 15 }, new Date());
    await expect(p).rejects.toBeInstanceOf(ErroReserva);
    await expect(p).rejects.toMatchObject({ motivo });
  });

  it.each([
    [500, { erro: 'erro_interno' }],
    [400, { erro: 'requisicao_invalida' }],
    [403, { erro: 'origem_nao_permitida' }],
    [403, { erro: 'https_obrigatorio' }],
    [413, { erro: 'corpo_grande' }],
    [415, { erro: 'tipo_nao_suportado' }],
    [502, null],
  ])('%i: erro genérico (não é recusa com motivo)', async (status, corpo) => {
    rotas['POST /api/reservas'] = () => json(status, corpo);
    usarServicoApi();
    const p = servicoReserva().criar({ pontoId: '01', disponivel: 15 }, new Date());
    await expect(p).rejects.toBeInstanceOf(ErroApi);
  });

  it('cancela com o código no corpo JSON, nunca na URL; 404 codigo_invalido conta como encerrada', async () => {
    usarServicoApi();
    const reserva = { pontoId: '01', codigo: CODIGO, criadaEm: 0, expiraEm: 1 };
    await servicoReserva().cancelar(reserva);
    const [c] = chamadas();
    expect(c!.url).toBe('/api/reservas/cancelamento');
    expect(c!.url).not.toContain(CODIGO);
    expect(c!.init.method).toBe('POST');
    expect(corpoDe(c!.init)).toEqual({ codigo: CODIGO });

    rotas['POST /api/reservas/cancelamento'] = () => json(404, { erro: 'codigo_invalido' });
    await expect(servicoReserva().cancelar(reserva)).resolves.toBeUndefined();

    rotas['POST /api/reservas/cancelamento'] = () => json(503, { erro: 'tente_novamente' });
    await expect(servicoReserva().cancelar(reserva)).rejects.toBeInstanceOf(ErroApi);
  });
});

describe('D16: POST /api/tentativas-sem-opcao', () => {
  it('manda só {} (sem termo nem bairro) e ignora falha de rede', async () => {
    usarApiPontos();
    registrarTentativaSemOpcao();
    await waitFor(() => expect(chamadas()).toHaveLength(1));
    const [c] = chamadas();
    expect(c!.url).toBe('/api/tentativas-sem-opcao');
    expect(c!.init.method).toBe('POST');
    expect(corpoDe(c!.init)).toEqual({});

    rotas['POST /api/tentativas-sem-opcao'] = () => Promise.reject(new TypeError('rede'));
    expect(() => registrarTentativaSemOpcao()).not.toThrow();
  });
});

// ------------------------------------------------------------ jornada com a API mockada

describe('jornada com a API (fetch mockado)', () => {
  async function reservarNoDetalhe() {
    usarApiPontos();
    usarServicoApi();
    const r = renderApp('/pontos/01');
    await r.user.click(await screen.findByRole('button', { name: 'Reservar 1 kit' }));
    return r;
  }

  it('reserva, mostra o código e cancela; o código não vai para URL, storage nem console', async () => {
    const espiaConsole = vi.spyOn(console, 'log');
    const { user, localizacao } = await reservarNoDetalhe();
    expect(await screen.findByRole('heading', { level: 1, name: termos['reserva.confirmada'].normal })).toBeInTheDocument();
    expect(document.getElementById('codigo-retirada')).toHaveTextContent('482 913');

    await user.click(screen.getByRole('button', { name: 'Cancelar reserva' }));
    await user.click(screen.getByRole('button', { name: 'Sim, cancelar' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Reserva cancelada' })).toBeInTheDocument();

    const cancel = chamadas().find((c) => c.url === '/api/reservas/cancelamento')!;
    expect(corpoDe(cancel.init)).toEqual({ codigo: CODIGO });
    for (const c of chamadas()) expect(c.url).not.toContain(CODIGO);
    expect(`${localizacao().pathname}${localizacao().search}${localizacao().hash}`).not.toContain(CODIGO);
    const guardado = JSON.stringify({ ...window.sessionStorage }) + JSON.stringify({ ...window.localStorage });
    expect(guardado).not.toContain(CODIGO);
    expect(JSON.stringify(espiaConsole.mock.calls)).not.toContain(CODIGO);
    espiaConsole.mockRestore();
  });

  it('429 limite: volta ao detalhe com o aviso visível e anunciado; o botão continua', async () => {
    rotas['POST /api/reservas'] = () => json(429, { erro: 'limite' });
    await reservarNoDetalhe();
    const texto = 'Muitas tentativas em pouco tempo. Espere alguns minutos e tente de novo.';
    await waitFor(() => expect(document.querySelector('[data-recusa]')).toHaveTextContent(texto));
    await waitFor(() => expect(document.querySelector('[data-regiao="anuncio-tela"]')).toHaveTextContent(texto));
    expect(screen.getByRole('button', { name: 'Reservar 1 kit' })).toBeInTheDocument();
  });

  it('409 sem_estoque: avisa e recarrega a lista (GET /api/pontos de novo)', async () => {
    let kits = 15;
    rotas['GET /api/pontos'] = () => json(200, corpoPontos((p) => (p.id === '01' ? { ...p, kits_disponiveis: kits } : p)));
    rotas['POST /api/reservas'] = () => {
      kits = 0;
      return json(409, { erro: 'sem_estoque' });
    };
    await reservarNoDetalhe();
    await waitFor(() => expect(document.querySelector('[data-recusa]')).toHaveTextContent('ficou sem kits agora'));
    await waitFor(() => expect(chamadas().filter((c) => c.url === '/api/pontos')).toHaveLength(2));
    await waitFor(() => expect(document.getElementById('aviso-reserva')).toHaveAttribute('data-motivo', 'sem-kits'));
    expect(screen.queryByRole('button', { name: 'Reservar 1 kit' })).toBeNull();
  });

  it('falha ao cancelar: a reserva continua, aparece o erro e o foco volta a "Cancelar reserva"', async () => {
    rotas['POST /api/reservas/cancelamento'] = () => json(500, { erro: 'erro_interno' });
    const { user } = await reservarNoDetalhe();
    await screen.findByRole('heading', { level: 1, name: termos['reserva.confirmada'].normal });
    await user.click(screen.getByRole('button', { name: 'Cancelar reserva' }));
    await act(async () => {
      await user.click(screen.getByRole('button', { name: 'Sim, cancelar' }));
    });
    const erro = 'Não foi possível cancelar agora. A reserva continua ativa. Tente de novo.';
    // Visível no texto da tela e também na região aria-live.
    expect(await screen.findByText(erro, { selector: 'p:not([data-regiao])' })).toBeInTheDocument();
    expect(document.querySelector('[data-regiao="anuncio-tela"]')).toHaveTextContent(erro);
    expect(screen.getByRole('heading', { level: 1, name: termos['reserva.confirmada'].normal })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancelar reserva' })).toHaveFocus();
  });
});

describe('saldo na tela com a API: sem desconto duplo', () => {
  it('lista buscada de novo com a reserva aberta não desconta o kit outra vez; ao cancelar, busca de novo', async () => {
    // O servidor desconta a reserva ativa no GET (disponível = saldo − ativas).
    let ativa = false;
    rotas['GET /api/pontos'] = () =>
      json(200, corpoPontos((p) => (p.id === '01' ? { ...p, kits_disponiveis: ativa ? 14 : 15 } : p)));
    rotas['POST /api/reservas'] = () => {
      ativa = true;
      return json(201, respostaReserva());
    };
    rotas['POST /api/reservas/cancelamento'] = () => {
      ativa = false;
      return json(200, { status: 'cancelada' });
    };
    usarApiPontos();
    usarServicoApi();
    const { user } = renderApp('/pontos/01');
    expect(await screen.findByText('15 kits disponíveis')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reservar 1 kit' }));
    await screen.findByRole('heading', { level: 1, name: termos['reserva.confirmada'].normal });

    // Volta ao detalhe: lista antiga (15) menos a reserva deste aparelho = 14.
    await user.click(screen.getByRole('link', { name: 'Voltar' }));
    expect(await screen.findByText('14 kits disponíveis')).toBeInTheDocument();

    // Busca de novo (como no "Tentar de novo"): o servidor já manda 14; a tela continua em 14, não 13.
    act(() => invalidarPontos());
    await waitFor(() => expect(chamadas().filter((c) => c.url === '/api/pontos')).toHaveLength(2));
    expect(await screen.findByText('14 kits disponíveis')).toBeInTheDocument();
    expect(screen.queryByText('13 kits disponíveis')).toBeNull();
  });
});
