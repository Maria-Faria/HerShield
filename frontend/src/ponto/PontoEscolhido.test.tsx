import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { termos } from '../discreto/termos';
import { renderApp } from '../test/renderApp';
import { CHAVE_SESSAO_PONTO } from './contexto';

const itemProduto = (modo: 'normal' | 'discreto' = 'normal') =>
  screen.getByRole('link', { name: termos['menu.absorvente'][modo] });
const regiaoDaHome = () => document.querySelector<HTMLElement>('[data-regiao="anuncio-tela"]')!;

describe('Home: regra do ponto escolhido', () => {
  it('sem ponto escolhido, "Preciso de absorvente" leva a /kits', async () => {
    const { user, localizacao } = renderApp('/');
    expect(itemProduto()).toHaveAttribute('href', '/kits');
    expect(screen.getByRole('link', { name: 'Escolher ponto de apoio' })).toHaveAttribute('href', '/pontos');
    expect(screen.queryByRole('button', { name: 'Limpar escolha' })).toBeNull();

    await user.click(itemProduto());
    expect(localizacao().pathname).toBe('/kits');
    expect(screen.getByRole('heading', { level: 1, name: 'Encontrar absorventes' })).toBeInTheDocument();
  });

  it('com ponto escolhido, o item 1 aponta para a reserva e a cria (nos dois modos; regra de 17/12, substitui a P1)', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-17T10:00:00-03:00'));
    window.sessionStorage.setItem(CHAVE_SESSAO_PONTO, '04');
    const { user, localizacao } = renderApp('/');

    expect(itemProduto()).toHaveAttribute('href', '/reserva');
    // Os outros itens, os rótulos e a ordem não mudam.
    const nav = screen.getByRole('navigation', { name: 'Como podemos ajudar?' });
    expect(within(nav).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual([
      '/reserva',
      '/banheiros',
      '/cuidados',
      '/saude',
      '/relatar',
    ]);
    await user.click(screen.getByRole('button', { name: 'Modo discreto' }));
    expect(itemProduto('discreto')).toHaveAttribute('href', '/reserva');

    await user.click(itemProduto('discreto'));
    expect(await screen.findByRole('heading', { level: 1, name: termos['reserva.confirmada'].discreto })).toBeInTheDocument();
    expect(localizacao().pathname).toBe('/reserva');
    expect(screen.getByText('Farmácia Solidária')).toBeInTheDocument();
  });

  it('mostra "Trocar ponto de apoio" com o nome e "Limpar escolha" volta ao comportamento inicial', async () => {
    window.sessionStorage.setItem(CHAVE_SESSAO_PONTO, '04');
    const { user } = renderApp('/');

    const trocar = screen.getByRole('link', { name: 'Trocar ponto de apoio Escolhido: Farmácia Solidária' });
    expect(trocar).toHaveAttribute('href', '/pontos');
    expect(regiaoDaHome()).toHaveTextContent('');

    await user.click(screen.getByRole('button', { name: 'Limpar escolha' }));

    expect(window.sessionStorage.getItem(CHAVE_SESSAO_PONTO)).toBeNull();
    expect(itemProduto()).toHaveAttribute('href', '/kits');
    expect(screen.queryByRole('button', { name: 'Limpar escolha' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Escolher ponto de apoio' })).toHaveFocus();
    expect(regiaoDaHome()).toHaveTextContent('Escolha de ponto removida.');
  });

  it('descarta um id que não existe no catálogo', () => {
    window.sessionStorage.setItem(CHAVE_SESSAO_PONTO, '99');
    renderApp('/');
    expect(itemProduto()).toHaveAttribute('href', '/kits');
    expect(window.sessionStorage.getItem(CHAVE_SESSAO_PONTO)).toBeNull();
  });

  it('"Escolher este ponto" guarda só o id; depois o item 1 da Home aponta para a reserva', async () => {
    const { user } = renderApp('/pontos/07');
    expect(screen.getByRole('heading', { level: 1, name: 'Ponto de apoio: Farmácia do Povo' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Escolher este ponto' }));
    expect(window.sessionStorage.getItem(CHAVE_SESSAO_PONTO)).toBe('07');
    expect(Object.keys(window.sessionStorage)).toEqual([CHAVE_SESSAO_PONTO]);
    expect(screen.getByRole('button', { name: 'Limpar escolha' })).toHaveFocus();

    await user.click(screen.getByRole('link', { name: 'HerShield, página inicial' }));
    expect(itemProduto()).toHaveAttribute('href', '/reserva');
    expect(screen.getByRole('link', { name: /Escolhido: Farmácia do Povo/ })).toBeInTheDocument();
  });

  it('acesso direto a /kits mostra a tela mesmo com ponto escolhido', () => {
    window.sessionStorage.setItem(CHAVE_SESSAO_PONTO, '04');
    renderApp('/kits');
    expect(screen.getByRole('heading', { level: 1, name: 'Encontrar absorventes' })).toBeInTheDocument();
  });

  it('Tab com ponto escolhido: "Limpar escolha" vem depois de "Trocar ponto de apoio"', async () => {
    window.sessionStorage.setItem(CHAVE_SESSAO_PONTO, '04');
    const { user } = renderApp('/');
    for (let i = 0; i < 9; i++) await user.tab();
    expect(screen.getByRole('link', { name: /Trocar ponto de apoio/ })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Limpar escolha' })).toHaveFocus();
  });
});
