import type { ChaveTermo } from '../discreto/termos';

/**
 * Cartões de sintomas (/saude e /saude/01 a /saude/10). O id é o do catálogo;
 * o corpo vem de src/data/sintomas-publico.json (script gerador). Com
 * chaveTitulo, o título (normal e discreto) vem só de termos.ts.
 * Ordem da arte (Screens/symptoms.png); o 07 "Sinais de alerta" fica em
 * destaque no topo, fora da lista.
 */
/** plural: o cartão abre com "O que são?" em vez de "O que é?" (Screens/symptoms-article.png). */
export type Sintoma = { id: string; plural?: true } & (
  | { chaveTitulo: ChaveTermo; titulo?: undefined }
  | { titulo: string; chaveTitulo?: undefined }
);

export const ID_SINAIS_ALERTA = '07';

export const SINTOMAS: Sintoma[] = [
  { id: '01', chaveTitulo: 'sintoma.colicas', plural: true },
  { id: '02', chaveTitulo: 'sintoma.sangramento-intenso' },
  { id: '03', chaveTitulo: 'sintoma.escape' },
  { id: '04', chaveTitulo: 'sintoma.irregular' },
  { id: '05', titulo: 'Tontura e fraqueza' },
  { id: '06', titulo: 'Dores de cabeça', plural: true },
  { id: '10', titulo: 'Mudanças de humor', plural: true },
  { id: '08', titulo: 'Inchaço' },
  { id: '09', titulo: 'Sensibilidade nos seios' },
];

export const SINAIS_ALERTA: Sintoma = { id: ID_SINAIS_ALERTA, titulo: 'Sinais de alerta', plural: true };
