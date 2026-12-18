import { describe, expect, it } from 'vitest';
import { bairrosDe, pontosEmCache, type PontoApoio } from '../../dados/pontos';
import { buscarPontos, normalizar, rotuloKits } from './busca';

const PONTOS = pontosEmCache()!;
const BAIRROS = bairrosDe(PONTOS);
// Quinta, 10h em São Paulo.
const AGORA = new Date('2026-12-17T10:00:00-03:00');

const nomes = (r: ReturnType<typeof buscarPontos>) =>
  r.tipo === 'lista' ? r.itens.map((i) => i.ponto.nome) : r.tipo === 'sem-kits-na-busca' ? r.sugestoes.map((i) => i.ponto.nome) : [];

describe('catálogo', () => {
  it('bate com o resumo: 10 pontos, 95 kits, 9 com kits, 8 bairros', () => {
    expect(PONTOS).toHaveLength(10);
    expect(PONTOS.reduce((s, p) => s + (p.kitsDisponiveis ?? 0), 0)).toBe(95);
    expect(PONTOS.filter((p) => (p.kitsDisponiveis ?? 0) > 0)).toHaveLength(9);
    expect(BAIRROS).toHaveLength(8);
  });
});

describe('busca', () => {
  it('ignora acentos e maiúsculas', () => {
    expect(normalizar('  Jardim   AMÉRICA ')).toBe('jardim america');
    const r = buscarPontos(PONTOS, 'jardim america', true, AGORA, BAIRROS);
    expect(nomes(r)).toEqual(['Centro Comunitário']);
    expect(r.tipo === 'lista' && r.itens[0].motivo).toBe('No bairro buscado');
  });

  it('acha pelo nome do local, sem acento', () => {
    const r = buscarPontos(PONTOS, 'farmacia', true, AGORA, BAIRROS);
    expect(nomes(r)).toEqual(['Farmácia do Povo', 'Farmácia Solidária']);
    expect(r.tipo === 'lista' && r.itens.every((i) => i.motivo === 'Nome parecido com a busca')).toBe(true);
  });

  it('bairro buscado vem antes de nome parecido', () => {
    // "centro": bairro Centro (UBS Central, Universidade) e nome "Centro Comunitário".
    const r = buscarPontos(PONTOS, 'centro', true, AGORA, BAIRROS);
    expect(r.tipo === 'lista' && r.itens.map((i) => i.motivo)).toEqual([
      'No bairro buscado',
      'No bairro buscado',
      'Nome parecido com a busca',
    ]);
    // Dentro do bairro: mais kits primeiro (UBS Central 15, Universidade 4).
    expect(nomes(r)).toEqual(['UBS Central', 'Universidade', 'Centro Comunitário']);
  });

  it.each([
    ['porto lilas', 4],
    ['serra violeta', 4],
    ['lagoa magenta', 2],
  ])('a busca pela cidade "%s" devolve os %i pontos dela', (busca, total) => {
    const r = buscarPontos(PONTOS, busca, false, AGORA, BAIRROS);
    expect(r.tipo).toBe('lista');
    if (r.tipo !== 'lista') return;
    expect(r.itens).toHaveLength(total);
    expect(r.itens.every((i) => i.motivo === 'Na cidade buscada')).toBe(true);
    expect(r.itens.every((i) => normalizar(i.ponto.cidade) === busca)).toBe(true);
  });

  it('nenhum nome de cidade bate com nome ou bairro de ponto de outra cidade', () => {
    const cidades = [...new Set(PONTOS.map((p) => p.cidade))];
    expect(cidades).toHaveLength(3);
    for (const cidade of cidades) {
      const termo = normalizar(cidade);
      const deOutraCidade = PONTOS.filter(
        (p) => p.cidade !== cidade && (normalizar(p.nome).includes(termo) || normalizar(p.bairro).includes(termo)),
      );
      expect(deOutraCidade, cidade).toEqual([]);
    }
  });

  it('sem busca: abertos antes de fechados e mais kits antes de menos', () => {
    // Quinta 10h: Comunidade Cultural (abre às 13h) é o único fechado com kits.
    const r = buscarPontos(PONTOS, '', true, AGORA, BAIRROS);
    expect(nomes(r)).toEqual([
      'Farmácia do Povo',
      'UBS Central',
      'Farmácia Solidária',
      'Instituto Federal',
      'Centro Comunitário',
      'Escola Estadual',
      'UBS Tinga',
      'Universidade',
      'Comunidade Cultural',
    ]);
    expect(r.tipo === 'lista' && r.itens[0].motivo).toBe('Aberto agora e com kits');
    expect(r.tipo === 'lista' && r.itens.at(-1)!.motivo).toBeNull();
  });

  it('sem resultado devolve os bairros dos dados', () => {
    const r = buscarPontos(PONTOS, 'jardim botanico', true, AGORA, BAIRROS);
    expect(r).toEqual({ tipo: 'sem-resultado', bairros: BAIRROS });
  });

  it('pontos da busca sem kits: sugere pontos com kits de outros bairros', () => {
    const r = buscarPontos(PONTOS, 'biblioteca', true, AGORA, BAIRROS);
    expect(r.tipo).toBe('sem-kits-na-busca');
    expect(nomes(r)).not.toContain('Biblioteca Municipal');
    expect(nomes(r)).toHaveLength(9);
    expect(r.tipo === 'sem-kits-na-busca' && r.sugestoes.every((i) => i.motivo === 'Em outro bairro')).toBe(true);
  });

  it('com o filtro desligado mostra o ponto sem kits', () => {
    expect(nomes(buscarPontos(PONTOS, 'biblioteca', false, AGORA, BAIRROS))).toEqual(['Biblioteca Municipal']);
  });

  it('nenhum ponto da rede com kits: sem opção', () => {
    const vazios = PONTOS.map((p) => ({ ...p, kitsDisponiveis: 0 }));
    expect(buscarPontos(vazios, '', true, AGORA, BAIRROS)).toEqual({ tipo: 'sem-opcao', itens: [] });
    const semFiltro = buscarPontos(vazios, '', false, AGORA, BAIRROS);
    expect(semFiltro.tipo === 'sem-opcao' && semFiltro.itens).toHaveLength(10);
  });

  it('"não informado" nunca conta como disponível', () => {
    const naoInformado: PontoApoio = { ...PONTOS[0], id: '99', nome: 'Ponto X', kitsDisponiveis: null };
    const r = buscarPontos([naoInformado, ...PONTOS], 'ponto x', true, AGORA, BAIRROS);
    expect(r.tipo).toBe('sem-kits-na-busca');
    expect(rotuloKits(null)).toBe('Kits: não informado');
    expect(rotuloKits(null)).not.toMatch(/dispon/);
    expect(rotuloKits(0)).toBe('Sem kits agora');
    expect(rotuloKits(1)).toBe('1 kit disponível');
    expect(rotuloKits(10)).toBe('10 kits disponíveis');
  });
});
