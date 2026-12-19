import type { ChaveTermo } from '../discreto/termos';

export type CategoriaArtigo =
  | 'Produtos'
  | 'Higiene'
  | 'Dia a dia';

/**
 * Um artigo = um cartão de orientacoes_sobre_cuidados do catálogo (o id é o do
 * catálogo; endereço /cuidados/01 a /cuidados/10). O corpo vem de
 * src/data/cuidados-publico.json, gerado pelo script do catálogo.
 * Com chaveTitulo, o título (normal e discreto) vem só de termos.ts.
 */
export type Artigo = {
  id: string;
  categoria: CategoriaArtigo;
} & ({ chaveTitulo: ChaveTermo; titulo?: undefined } | { titulo: string; chaveTitulo?: undefined });

export const ARTIGOS: Artigo[] = [
  { id: '01', chaveTitulo: 'artigo.como-usar', categoria: 'Produtos' },
  { id: '02', chaveTitulo: 'artigo.como-descartar', categoria: 'Higiene' },
  { id: '06', chaveTitulo: 'artigo.quando-trocar', categoria: 'Produtos' },
  { id: '03', chaveTitulo: 'artigo.higiene', categoria: 'Higiene' },
  { id: '05', titulo: 'Cuidados fora de casa', categoria: 'Dia a dia' },
  { id: '07', chaveTitulo: 'artigo.roupas', categoria: 'Dia a dia' },
  { id: '04', chaveTitulo: 'artigo.tipos', categoria: 'Produtos' },
  { id: '08', chaveTitulo: 'artigo.evitar', categoria: 'Dia a dia' },
  { id: '09', chaveTitulo: 'artigo.alimentacao', categoria: 'Dia a dia' },
  // Só texto educativo: nenhum campo, botão ou função de registro (decisão 7).
  { id: '10', chaveTitulo: 'artigo.ciclo', categoria: 'Dia a dia' },
];
