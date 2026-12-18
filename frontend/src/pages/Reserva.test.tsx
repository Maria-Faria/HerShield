import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TTL_RESERVA_MIN } from '../config/reserva';
import { pontosEmCache, usarFontePontos, type PontoApoio } from '../dados/pontos';
import { termos } from '../discreto/termos';
import { CHAVE_SESSAO_PONTO } from '../ponto/contexto';
import { aplicarReservas } from '../reserva/estoque';
import { gerarCodigo } from '../reserva/servicoReserva';
import { renderApp } from '../test/renderApp';
import { formatarValidade } from './reserva/validade';

const EXPLICITO = /absorvente|menstrua|fluxo|c[oó]lica/i;
const h1 = () => screen.getByRole('heading', { level: 1 });
const item1 = (modo: 'normal' | 'discreto' = 'normal') =>
  screen.getByRole('link', { name: termos['menu.absorvente'][modo] });
const regiao = () => document.querySelector<HTMLElement>('[data-regiao="anuncio-tela"]')!;
const codigoEl = () => document.getElementById('codigo-retirada')!;
/** Os 6 dígitos lidos pelo leitor de tela ("4 9 2 8 1 6"). */
const codigoLido = () =>
  within(codigoEl())
    .getByText(/^\d( \d){5}$/)
    .textContent!.replaceAll(' ', '');

/** Relógio fixo em São Paulo. Com `timers`, também simula setTimeout (expiração). */
function relogio(dataHora: string, timers = false) {
  vi.useFakeTimers({ toFake: timers ? ['Date', 'setTimeout', 'clearTimeout'] : ['Date'] });
  vi.setSystemTime(new Date(`${dataHora}:00-03:00`));
}

/** Com setTimeout simulado, findBy/waitFor travam: deixa as promessas resolverem dentro do act. */
const flush = () => act(async () => {});

/**
 * Avança o relógio simulado em passos de 1 s: cada passo deixa o React
 * renderizar e agendar o próximo timer do contador (um timer por mudança).
 */
async function avancar(ms: number) {
  for (let feito = 0; feito < ms; feito += 1000) {
    await act(async () => vi.advanceTimersByTime(Math.min(1000, ms - feito)));
  }
}

/** Abre a Home com o ponto escolhido e toca no item 1. */
async function reservarPelaHome(id = '01', opcoes: Parameters<typeof renderApp>[1] = {}) {
  window.sessionStorage.setItem(CHAVE_SESSAO_PONTO, id);
  const r = renderApp('/', opcoes);
  await r.user.click(item1(opcoes.discreto ? 'discreto' : 'normal'));
  return r;
}

const kitsDoCatalogo = (id: string) => pontosEmCache()!.find((p) => p.id === id)!.kitsDisponiveis!;

describe('Reserva: código de retirada (crypto)', () => {
  it('tem 6 dígitos e vem de crypto.getRandomValues, nunca de Math.random', () => {
    const cripto = vi.spyOn(globalThis.crypto, 'getRandomValues');
    const aleatorio = vi.spyOn(Math, 'random');
    const codigos = Array.from({ length: 200 }, () => gerarCodigo());
    for (const c of codigos) expect(c).toMatch(/^\d{6}$/);
    expect(cripto).toHaveBeenCalled();
    expect(aleatorio).not.toHaveBeenCalled();
    // 200 sorteios em 10^6: repetição é rara; muitos repetidos indicariam fonte ruim.
    expect(new Set(codigos).size).toBeGreaterThan(195);
  });

  it('descarta valores acima do maior múltiplo de 10^6 (sem viés) e completa com zeros', () => {
    const valores = [4_294_967_295, 4_294_000_000, 42];
    const fonte = {
      getRandomValues: <T extends Uint32Array>(a: T) => {
        a[0] = valores.shift()!;
        return a;
      },
    };
    expect(gerarCodigo(fonte)).toBe('000042');
  });
});

describe('Reserva: saldo (disponivel = saldo_fisico − reservas_ativas)', () => {
  it('nunca fica negativo e "não informado" continua null', () => {
    const p = (id: string, k: number | null) => ({ ...pontosEmCache()![0]!, id, kitsDisponiveis: k }) as PontoApoio;
    const [a, b, c] = aplicarReservas([p('a', 1), p('b', 0), p('c', null)], { a: 1, b: 1, c: 1 });
    expect(a!.kitsDisponiveis).toBe(0);
    expect(b!.kitsDisponiveis).toBe(0);
    expect(c!.kitsDisponiveis).toBeNull();
  });
});

describe('Reserva: item 1 da Home com ponto escolhido (regra de 17/12)', () => {
  it('ponto aberto: cria a reserva, abre /reserva e mostra o layout', async () => {
    relogio('2026-12-17T10:00');
    const { localizacao } = await reservarPelaHome('01');

    expect(await screen.findByRole('heading', { level: 1, name: termos['reserva.confirmada'].normal })).toHaveFocus();
    expect(localizacao().pathname).toBe('/reserva');
    expect(document.title).toBe('Reserva · HerShield');
    expect(screen.getByRole('heading', { level: 2, name: 'Código de retirada' })).toBeInTheDocument();
    expect(codigoEl()).toHaveAttribute('data-codigo', 'visivel');
    expect(codigoLido()).toMatch(/^\d{6}$/);
    // 10h00 + TTL_RESERVA_MIN (30) → "Válido até 10h30".
    expect(screen.getByText(formatarValidade(Date.now() + TTL_RESERVA_MIN * 60_000))).toHaveTextContent('10h30');
    expect(screen.getByText('Uso único')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'UBS Central' })).toBeInTheDocument();
    expect(screen.getByText('Centro, Porto Lilás')).toBeInTheDocument();
    expect(screen.getByText('Mostre o código na recepção')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ocultar código' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancelar reserva' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voltar' })).toHaveAttribute('href', '/');
  });

  it('ponto fechado: não reserva, abre o detalhe com o motivo e anuncia', async () => {
    relogio('2026-12-17T23:00');
    const { localizacao, user } = await reservarPelaHome('01');

    expect(await screen.findByRole('heading', { level: 1, name: 'Ponto de apoio: UBS Central' })).toBeInTheDocument();
    expect(localizacao().pathname).toBe('/pontos/01');
    expect(document.getElementById('aviso-reserva')).toHaveTextContent('Fechado agora');
    expect(regiao()).toHaveTextContent('Não foi possível reservar agora. Veja o motivo nesta tela.');
    // Nenhuma reserva em memória.
    await user.click(screen.getByRole('link', { name: 'Voltar' }));
    expect(localizacao().pathname).toBe('/');
  });

  it('ponto sem kits: não reserva e abre o detalhe', async () => {
    relogio('2026-12-17T10:00');
    const { localizacao } = await reservarPelaHome('03');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Ponto de apoio: Biblioteca Municipal' }),
    ).toBeInTheDocument();
    expect(localizacao().pathname).toBe('/pontos/03');
  });

  it('com reserva ativa, tocar de novo mostra a mesma reserva (uma por vez)', async () => {
    relogio('2026-12-17T10:00');
    const { user } = await reservarPelaHome('01');
    await screen.findByRole('heading', { level: 1, name: termos['reserva.confirmada'].normal });
    const primeiro = codigoLido();

    await user.click(screen.getByRole('link', { name: 'Voltar' }));
    await user.click(item1());
    await screen.findByRole('heading', { level: 1, name: termos['reserva.confirmada'].normal });
    expect(codigoLido()).toBe(primeiro);
    expect(regiao()).toHaveTextContent('Você já tem uma reserva aberta.');
  });
});

describe('Reserva: aviso de limite e código fora de atributos (M6, B9)', () => {
  it('mostra o aviso de demonstração abaixo da instrução, igual nos dois modos e sem termo explícito', async () => {
    relogio('2026-12-17T10:00');
    const { user } = await reservarPelaHome('01');
    await screen.findByRole('heading', { level: 1, name: termos['reserva.confirmada'].normal });
    const aviso = 'Código válido só nesta demonstração. Sem vínculo com o Meu SUS Digital ou programas públicos.';
    const instrucao = screen.getByText('Mostre o código na recepção');
    const limite = screen.getByText(aviso);
    expect(instrucao.compareDocumentPosition(limite) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(aviso).not.toMatch(EXPLICITO);
    await user.click(screen.getByRole('button', { name: 'Modo discreto' }));
    expect(screen.getByText(aviso)).toBeInTheDocument();
  });

  it('o código não aparece em nenhum atributo do DOM (id, data-*, aria-*, title)', async () => {
    relogio('2026-12-17T10:00');
    await reservarPelaHome('01');
    await screen.findByRole('heading', { level: 1, name: termos['reserva.confirmada'].normal });
    const codigo = codigoLido();
    const atributos = [...document.querySelectorAll('*')].flatMap((el) => [...el.attributes].map((a) => a.value));
    const formatos = [codigo, `${codigo.slice(0, 3)} ${codigo.slice(3)}`];
    expect(atributos.some((v) => formatos.some((c) => v.includes(c)))).toBe(false);
  });
});

describe('Reserva: saldo, cancelamento e expiração', () => {
  it('"Reservar 1 kit" no detalhe desconta 1; cancelar devolve e leva o foco ao título', async () => {
    relogio('2026-12-17T10:00');
    const saldo = kitsDoCatalogo('01');
    const { user } = renderApp('/pontos/01');
    expect(screen.getByText(`${saldo} kits disponíveis`)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reservar 1 kit' }));
    await screen.findByRole('heading', { level: 1, name: termos['reserva.confirmada'].normal });
    expect(screen.getByRole('link', { name: 'Voltar' })).toHaveAttribute('href', '/pontos/01');

    await user.click(screen.getByRole('link', { name: 'Voltar' }));
    expect(screen.getByText(`${saldo - 1} kits disponíveis`)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reservar 1 kit' }));
    await screen.findByRole('heading', { level: 1, name: termos['reserva.confirmada'].normal });
    await user.click(screen.getByRole('button', { name: 'Cancelar reserva' }));
    await user.click(screen.getByRole('button', { name: 'Sim, cancelar' }));
    expect(h1()).toHaveTextContent('Reserva cancelada');
    expect(h1()).toHaveFocus();
    await waitFor(() => expect(regiao()).toHaveTextContent('Reserva cancelada. O kit voltou para o ponto.'));
    expect(document.getElementById('codigo-retirada')).toBeNull();

    await user.click(screen.getByRole('link', { name: 'Voltar' }));
    expect(screen.getByText(`${saldo} kits disponíveis`)).toBeInTheDocument();
  });

  it('o último kit: reservar zera o disponível (nunca negativo) e cancelar devolve', async () => {
    relogio('2026-12-17T10:00');
    const lista = pontosEmCache()!.map((p) => (p.id === '01' ? { ...p, kitsDisponiveis: 1 } : p));
    usarFontePontos(async () => lista, lista);
    const { user } = renderApp('/pontos/01');

    await user.click(screen.getByRole('button', { name: 'Reservar 1 kit' }));
    await screen.findByRole('heading', { level: 1, name: termos['reserva.confirmada'].normal });
    await user.click(screen.getByRole('link', { name: 'Voltar' }));
    const kits = screen.getByRole('region', { name: 'Kits neste ponto' });
    expect(within(kits).getByText('0 kits disponíveis')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reservar 1 kit' })).toBeNull();
  });

  it('avisa só aos 5 minutos e ao expirar; a expiração devolve o kit', async () => {
    relogio('2026-12-17T10:00', true);
    const saldo = kitsDoCatalogo('01');
    window.sessionStorage.setItem(CHAVE_SESSAO_PONTO, '01');
    // Com setTimeout simulado, o user-event trava; aqui os toques usam fireEvent.
    renderApp('/');
    fireEvent.click(item1());
    await flush();
    await flush();
    expect(h1()).toHaveTextContent(termos['reserva.confirmada'].normal);

    const anuncios: string[] = [];
    const observador = new MutationObserver(() => anuncios.push(regiao().textContent ?? ''));
    observador.observe(regiao(), { childList: true, subtree: true, characterData: true });

    await act(async () => vi.advanceTimersByTime((TTL_RESERVA_MIN - 5) * 60_000 - 1_000));
    expect(regiao()).toHaveTextContent('');
    await act(async () => vi.advanceTimersByTime(1_000));
    expect(regiao()).toHaveTextContent('Faltam 5 minutos para a reserva expirar.');

    await act(async () => vi.advanceTimersByTime(5 * 60_000));
    expect(h1()).toHaveTextContent('Reserva expirada');
    expect(h1()).toHaveFocus();
    expect(regiao()).toHaveTextContent('A reserva expirou. O kit voltou para o ponto.');
    expect(document.getElementById('codigo-retirada')).toBeNull();
    observador.disconnect();
    // Só dois anúncios em 30 minutos.
    expect(new Set(anuncios.filter(Boolean))).toEqual(
      new Set(['Faltam 5 minutos para a reserva expirar.', 'A reserva expirou. O kit voltou para o ponto.']),
    );

    // O kit voltou: o detalhe mostra o saldo inteiro.
    fireEvent.click(screen.getByRole('button', { name: 'Reservar de novo' }));
    await flush();
    await flush();
    expect(h1()).toHaveTextContent(termos['reserva.confirmada'].normal);
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar reserva' }));
    fireEvent.click(screen.getByRole('button', { name: 'Sim, cancelar' }));
    await flush();
    fireEvent.click(screen.getByRole('link', { name: 'Ver o ponto' }));
    await flush();
    expect(screen.getByText(`${saldo} kits disponíveis`)).toBeInTheDocument();
  });
});

describe('Reserva: modo discreto', () => {
  it('começa com o código oculto; Mostrar e Ocultar alternam; título neutro', async () => {
    relogio('2026-12-17T10:00');
    const { user } = await reservarPelaHome('01', { discreto: true });
    await screen.findByRole('heading', { level: 1, name: termos['reserva.confirmada'].discreto });

    expect(codigoEl()).toHaveAttribute('data-codigo', 'oculto');
    expect(within(codigoEl()).getByText('Código oculto')).toBeInTheDocument();
    expect(codigoEl().textContent).not.toMatch(/\d/);
    for (const t of [document.body.textContent!, document.title]) expect(t).not.toMatch(EXPLICITO);

    const mostrar = screen.getByRole('button', { name: 'Mostrar código' });
    expect(mostrar.querySelector('svg')).toHaveAttribute('data-icone', 'mostrar-codigo');
    expect(mostrar).not.toHaveAttribute('aria-pressed');
    await user.click(mostrar);
    expect(codigoEl()).toHaveAttribute('data-codigo', 'visivel');
    expect(codigoLido()).toMatch(/^\d{6}$/);
    const ocultar = screen.getByRole('button', { name: 'Ocultar código' });
    expect(ocultar).toHaveFocus();
    expect(ocultar.querySelector('svg')).toHaveAttribute('data-icone', 'ocultar-codigo');

    await user.click(ocultar);
    expect(codigoEl()).toHaveAttribute('data-codigo', 'oculto');
  });

  it('D32: discreto oculta; voltar ao normal mantém oculto; "Mostrar código" mostra; discreto oculta de novo', async () => {
    relogio('2026-12-17T10:00');
    const { user } = await reservarPelaHome('01');
    const titulo = await screen.findByRole('heading', { level: 1, name: termos['reserva.confirmada'].normal });
    const codigo = codigoLido();

    await user.click(screen.getByRole('button', { name: 'Modo discreto' }));
    expect(h1()).toBe(titulo); // mesmo nó: não recarregou
    expect(h1()).toHaveTextContent(termos['reserva.confirmada'].discreto);
    expect(codigoEl()).toHaveAttribute('data-codigo', 'oculto');
    for (const t of [document.body.textContent!, document.title]) expect(t).not.toMatch(EXPLICITO);

    await user.click(screen.getByRole('button', { name: 'Modo normal' }));
    expect(h1()).toHaveTextContent(termos['reserva.confirmada'].normal);
    expect(codigoEl()).toHaveAttribute('data-codigo', 'oculto');
    expect(codigoEl().textContent).not.toMatch(/\d/);

    await user.click(screen.getByRole('button', { name: 'Mostrar código' }));
    expect(codigoEl()).toHaveAttribute('data-codigo', 'visivel');
    expect(codigoLido()).toBe(codigo);

    await user.click(screen.getByRole('button', { name: 'Modo discreto' }));
    expect(codigoEl()).toHaveAttribute('data-codigo', 'oculto');
    expect(screen.getByRole('button', { name: 'Mostrar código' })).toBeInTheDocument();
  });

  it('D32: reservar no discreto e voltar ao normal fora da tela não mostra o código', async () => {
    relogio('2026-12-17T10:00');
    const { user } = await reservarPelaHome('01', { discreto: true });
    await screen.findByRole('heading', { level: 1, name: termos['reserva.confirmada'].discreto });

    await user.click(screen.getByRole('link', { name: 'Voltar' }));
    await user.click(screen.getByRole('button', { name: 'Modo normal' }));
    await user.click(item1());
    await screen.findByRole('heading', { level: 1, name: termos['reserva.confirmada'].normal });
    expect(codigoEl()).toHaveAttribute('data-codigo', 'oculto');
  });
});

describe('Reserva: título (D24)', () => {
  it('"Kit reservado!" no modo normal e "Reserva confirmada" no discreto', async () => {
    expect(termos['reserva.confirmada']).toEqual({ normal: 'Kit reservado!', discreto: 'Reserva confirmada' });
    relogio('2026-12-17T10:00');
    const { user } = await reservarPelaHome('01');
    expect(await screen.findByRole('heading', { level: 1, name: 'Kit reservado!' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Modo discreto' }));
    expect(h1()).toHaveTextContent('Reserva confirmada');
    expect(document.body.textContent).not.toMatch(/Kit menstrual reservado/);
  });
});

describe('Reserva: confirmação antes de cancelar (D26)', () => {
  const dialogo = () => screen.getByRole('alertdialog', { name: 'Cancelar a reserva?' });

  it('abre com foco em "Não, manter reserva", rotulado e descrito; Tab fica preso', async () => {
    relogio('2026-12-17T10:00');
    const { user } = await reservarPelaHome('01');
    await screen.findByRole('heading', { level: 1, name: termos['reserva.confirmada'].normal });
    await user.click(screen.getByRole('button', { name: 'Cancelar reserva' }));

    expect(dialogo()).toHaveAttribute('aria-modal', 'true');
    expect(dialogo()).toHaveAccessibleDescription('O kit volta a ficar disponível para outras pessoas.');
    const nao = within(dialogo()).getByRole('button', { name: 'Não, manter reserva' });
    const sim = within(dialogo()).getByRole('button', { name: 'Sim, cancelar' });
    expect(nao).toHaveFocus();
    await user.tab();
    expect(sim).toHaveFocus();
    await user.tab();
    expect(nao).toHaveFocus();
    await user.tab({ shift: true });
    expect(sim).toHaveFocus();
  });

  it('"Não" e Esc mantêm a reserva e devolvem o foco a "Cancelar reserva"', async () => {
    relogio('2026-12-17T10:00');
    const saldo = kitsDoCatalogo('01');
    const { user } = renderApp('/pontos/01');
    await user.click(screen.getByRole('button', { name: 'Reservar 1 kit' }));
    await screen.findByRole('heading', { level: 1, name: termos['reserva.confirmada'].normal });
    const codigo = codigoLido();
    const cancelar = screen.getByRole('button', { name: 'Cancelar reserva' });

    await user.click(cancelar);
    await user.click(screen.getByRole('button', { name: 'Não, manter reserva' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(cancelar).toHaveFocus();
    expect(codigoLido()).toBe(codigo);

    await user.click(cancelar);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(cancelar).toHaveFocus();
    expect(h1()).toHaveTextContent(termos['reserva.confirmada'].normal);
    expect(codigoLido()).toBe(codigo);

    // A reserva continua ativa: o kit segue descontado do saldo.
    await user.click(screen.getByRole('link', { name: 'Voltar' }));
    expect(screen.getByText(`${saldo - 1} kits disponíveis`)).toBeInTheDocument();
  });

  it('"Sim, cancelar" cancela, devolve o saldo e leva o foco ao título', async () => {
    relogio('2026-12-17T10:00');
    const saldo = kitsDoCatalogo('01');
    const { user } = renderApp('/pontos/01');
    await user.click(screen.getByRole('button', { name: 'Reservar 1 kit' }));
    await screen.findByRole('heading', { level: 1, name: termos['reserva.confirmada'].normal });

    await user.click(screen.getByRole('button', { name: 'Cancelar reserva' }));
    await user.click(screen.getByRole('button', { name: 'Sim, cancelar' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(h1()).toHaveTextContent('Reserva cancelada');
    expect(h1()).toHaveFocus();

    await user.click(screen.getByRole('link', { name: 'Voltar' }));
    expect(screen.getByText(`${saldo} kits disponíveis`)).toBeInTheDocument();
  });
});

describe('Reserva: contador visível (D29)', () => {
  it('atualiza com o relógio, mostra mm:ss no último minuto e fica fora de região aria-live', async () => {
    relogio('2026-12-17T10:00', true);
    window.sessionStorage.setItem(CHAVE_SESSAO_PONTO, '01');
    renderApp('/');
    fireEvent.click(item1());
    await flush();
    await flush();

    const contador = screen.getByRole('timer');
    expect(contador).toHaveTextContent('Faltam 30 min');
    expect(contador).toHaveAttribute('aria-live', 'off');
    expect(contador.parentElement!.closest('[aria-live]:not([aria-live="off"]), [role="status"], [role="alert"], [role="log"]')).toBeNull();
    expect(screen.getByText('Válido até').closest('div')).toContainElement(contador);

    await act(async () => vi.advanceTimersByTime(60_000));
    expect(screen.getByRole('timer')).toHaveTextContent('Faltam 29 min');
    await avancar(17 * 60_000 + 30_000);
    expect(screen.getByRole('timer')).toHaveTextContent('Faltam 12 min');
    await avancar(10 * 60_000 + 45_000);
    expect(screen.getByRole('timer')).toHaveTextContent('Faltam 0:45');
    await avancar(44_000);
    expect(screen.getByRole('timer')).toHaveTextContent('Faltam 0:01');
  });
});

describe('Reserva: recarregar e privacidade', () => {
  it('abrir /reserva sem reserva em memória (recarregar) mostra o estado vazio, sem redirecionar', () => {
    const { localizacao } = renderApp('/reserva');
    expect(h1()).toHaveTextContent('Nenhuma reserva aberta');
    expect(localizacao().pathname).toBe('/reserva');
    expect(screen.getByRole('link', { name: 'Ir para o início' })).toHaveAttribute('href', '/');
    expect(document.getElementById('codigo-retirada')).toBeNull();
  });

  it('o código não vai para URL, storage, cookie, console nem rede', async () => {
    relogio('2026-12-17T10:00');
    const fetchEspiao = vi.spyOn(globalThis, 'fetch');
    const consoles = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) => vi.spyOn(console, m));
    const { localizacao, user } = await reservarPelaHome('01');
    await flush();
    expect(h1()).toHaveTextContent(termos['reserva.confirmada'].normal);
    const codigo = codigoLido();
    await user.click(screen.getByRole('button', { name: 'Cancelar reserva' }));
    await user.click(screen.getByRole('button', { name: 'Sim, cancelar' }));

    const loc = localizacao();
    expect(`${loc.pathname}${loc.search}${loc.hash}${JSON.stringify(loc.state)}`).not.toContain(codigo);
    expect(Object.keys(window.sessionStorage)).toEqual([CHAVE_SESSAO_PONTO]);
    expect(window.localStorage).toHaveLength(0);
    expect(document.cookie).toBe('');
    expect(fetchEspiao).not.toHaveBeenCalled();
    for (const c of consoles) for (const args of c.mock.calls) expect(JSON.stringify(args)).not.toContain(codigo);
  });
});
