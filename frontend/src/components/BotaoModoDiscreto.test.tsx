import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CHAVE_SESSAO_MODO } from '../discreto/decisoes';
import { renderApp } from '../test/renderApp';

function iconeDoBotao(botao: HTMLElement) {
  return botao.querySelector('img')!;
}

describe('Botão do cabeçalho (mostra a ação, não o estado)', () => {
  it('no modo normal mostra olho riscado + "Modo discreto"', () => {
    renderApp('/');
    const botao = screen.getByRole('button', { name: 'Modo discreto' });

    expect(iconeDoBotao(botao).getAttribute('src')).toMatch(/olho-riscado/);
    expect(iconeDoBotao(botao)).toHaveAttribute('alt', '');
    expect(iconeDoBotao(botao)).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('button', { name: 'Modo normal' })).toBeNull();
  });

  it('no modo discreto mostra olho aberto + "Modo normal"', () => {
    renderApp('/', { discreto: true });
    const botao = screen.getByRole('button', { name: 'Modo normal' });

    expect(iconeDoBotao(botao).getAttribute('src')).toMatch(/olho-normal/);
    expect(screen.queryByRole('button', { name: 'Modo discreto' })).toBeNull();
  });

  it('troca o rótulo na hora, mantém o foco no botão e não usa aria-pressed (D5)', async () => {
    const { user } = renderApp('/');
    const botao = screen.getByRole('button', { name: 'Modo discreto' });

    await user.click(botao);
    expect(botao).toHaveAccessibleName('Modo normal');
    expect(botao).toHaveFocus();
    expect(botao).not.toHaveAttribute('aria-pressed');

    await user.keyboard('{Enter}');
    expect(botao).toHaveAccessibleName('Modo discreto');
    expect(botao).toHaveFocus();
  });

  it('anuncia a troca numa região aria-live com texto neutro (D5)', async () => {
    const { user } = renderApp('/');
    const regiao = screen.getByRole('status');

    expect(regiao).toHaveAttribute('aria-live', 'polite');
    expect(regiao).toHaveTextContent('');

    await user.click(screen.getByRole('button', { name: 'Modo discreto' }));
    expect(regiao).toHaveTextContent('Textos discretos ativados');

    await user.click(screen.getByRole('button', { name: 'Modo normal' }));
    expect(regiao).toHaveTextContent('Textos originais ativados');
  });

  it('guarda a escolha só no sessionStorage do aparelho', async () => {
    const { user } = renderApp('/');
    await user.click(screen.getByRole('button', { name: 'Modo discreto' }));
    expect(window.sessionStorage.getItem(CHAVE_SESSAO_MODO)).toBe('1');
    expect(document.cookie).toBe('');
  });

  it('aparece também nas outras telas públicas', () => {
    renderApp('/pontos');
    expect(screen.getByRole('button', { name: 'Modo discreto' })).toBeInTheDocument();
  });
});
