import { act, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import css from '../index.css?raw';
import { ROTAS } from '../rotas';
import { renderApp } from '../test/renderApp';

/** Pedido da usuária (18/12): cabeçalho fixo no topo em todas as telas. */
const ROTAS_PUBLICAS = [
  ROTAS.inicio,
  ROTAS.kits,
  ROTAS.banheiros,
  ROTAS.cuidados,
  ROTAS.saude,
  ROTAS.relatar,
  ROTAS.pontos,
  `${ROTAS.pontos}/01`,
  ROTAS.reserva,
  '/rota-que-nao-existe',
];

function rolarPara(y: number) {
  act(() => {
    Object.defineProperty(window, 'scrollY', { value: y, configurable: true });
    window.dispatchEvent(new Event('scroll'));
  });
}

afterEach(() => rolarPara(0));

describe('cabeçalho fixo', () => {
  it.each(ROTAS_PUBLICAS)('existe e fica preso no topo em %s', (rota) => {
    renderApp(rota);
    const cabecalho = screen.getByRole('banner');
    const fixo = cabecalho.closest('[data-cabecalho-fixo]');
    expect(fixo).not.toBeNull();
    expect(fixo).toHaveClass('sticky', 'top-0', 'bg-fundo');
    expect(screen.getByRole('button', { name: 'Modo discreto' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'HerShield, página inicial' })).toBeInTheDocument();
  });

  it('o "Pular para o conteúdo" fica acima do cabeçalho fixo', () => {
    renderApp('/');
    const pular = screen.getByRole('link', { name: 'Pular para o conteúdo' });
    expect(pular.className).toContain('focus:z-30');
    expect(pular.className).toContain('focus:fixed');
    expect(screen.getByRole('banner').closest('[data-cabecalho-fixo]')).toHaveClass('z-20');
  });

  it('no topo fica como no mock; depois de rolar, ganha linha inferior e fica compacto', () => {
    renderApp(`${ROTAS.pontos}/01`);
    const fixo = screen.getByRole('banner').closest('[data-cabecalho-fixo]')!;
    const cabecalho = screen.getByRole('banner');
    expect(fixo).not.toHaveClass('shadow-[0_1px_0_var(--color-roxo-400)]');
    expect(cabecalho).toHaveClass('min-h-cabecalho');

    rolarPara(100);
    expect(fixo).toHaveClass('shadow-[0_1px_0_var(--color-roxo-400)]');
    expect(cabecalho).toHaveClass('min-h-16');

    // Histerese: perto do topo continua compacto, só volta abaixo de 8 px.
    rolarPara(20);
    expect(cabecalho).toHaveClass('min-h-16');
    rolarPara(0);
    expect(fixo).not.toHaveClass('shadow-[0_1px_0_var(--color-roxo-400)]');
    expect(cabecalho).toHaveClass('min-h-cabecalho');
  });

  it('scroll-padding-top no html evita foco escondido atrás do cabeçalho (WCAG 2.4.11)', () => {
    expect(css).toMatch(/html\s*\{[^}]*scroll-padding-top:\s*calc\(var\(--spacing-cabecalho\)/);
  });
});
