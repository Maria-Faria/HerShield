import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { termos } from '../discreto/termos';
import { renderApp } from '../test/renderApp';

const rolouAoTopo = () =>
  vi.mocked(window.scrollTo).mock.calls.some((args: unknown[]) => {
    const op = args[0] as ScrollToOptions | undefined;
    return op?.top === 0 && op.behavior === 'auto';
  });

describe('Layout: tela nova abre no topo', () => {
  it('primeiro carregamento (POP) não mexe na rolagem', () => {
    renderApp('/');
    expect(window.scrollTo).not.toHaveBeenCalled();
  });

  it('ir do início para /kits rola ao topo e mantém o foco no <h1>', async () => {
    const { user, localizacao } = renderApp('/');
    await user.click(screen.getByRole('link', { name: termos['menu.absorvente'].normal }));
    expect(await screen.findByRole('heading', { level: 1 })).toHaveFocus();
    expect(localizacao().pathname).toBe('/kits');
    expect(rolouAoTopo()).toBe(true);
  });

  it('reservar pelo detalhe abre /reserva no topo, com foco no <h1>', async () => {
    // Ponto 01 aberto (seg a sex, 7h às 19h): quinta-feira, 10h em São Paulo.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-17T10:00:00-03:00'));
    const { user, localizacao } = renderApp('/pontos/01');
    expect(window.scrollTo).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Reservar 1 kit' }));
    // A reserva é assíncrona: espera a tela nova antes de conferir.
    expect(await screen.findByRole('heading', { level: 1, name: termos['reserva.confirmada'].normal })).toHaveFocus();
    expect(localizacao().pathname).toBe('/reserva');
    expect(rolouAoTopo()).toBe(true);
  });
});
