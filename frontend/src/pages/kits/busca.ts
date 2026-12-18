/**
 * Busca, filtro e ordem da tela "Encontrar kit" (encontrar-kit.md, seções 5 e 7).
 * Tudo no navegador, sobre a lista inteira: o texto digitado não sai daqui.
 */
import type { PontoApoio } from '../../dados/pontos';
import { D13_MOTIVO, D14_NIVEL } from './decisoes';
import { situacaoHorario, type SituacaoHorario } from './horario';

/** Sem acento, sem maiúsculas e com espaços simples. */
export function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

export const temKits = (p: PontoApoio) => p.kitsDisponiveis !== null && p.kitsDisponiveis > 0;

export type ItemResultado = {
  ponto: PontoApoio;
  horario: SituacaoHorario;
  /** Linha "por que aparece" (D13); `null` quando o horário já explica. */
  motivo: string | null;
  nivel: number;
};

type Nivel = keyof typeof D14_NIVEL;

function nivelDaBusca(p: PontoApoio, termo: string): Nivel | null {
  if (normalizar(p.bairro).includes(termo)) return 'bairro';
  if (normalizar(p.nome).includes(termo)) return 'nome';
  if (normalizar(p.cidade).includes(termo)) return 'cidade';
  return null;
}

function item(ponto: PontoApoio, agora: Date, nivel: Nivel | null): ItemResultado {
  const horario = situacaoHorario(ponto.horario, agora);
  const motivo =
    nivel !== null
      ? D13_MOTIVO[nivel]
      : horario.aberto && temKits(ponto)
        ? D13_MOTIVO.semBuscaAbertoComKits
        : null;
  return { ponto, horario, motivo, nivel: nivel === null ? 0 : D14_NIVEL[nivel] };
}

/** D14: proximidade simulada, aberto antes de fechado, mais kits, nome. */
function comparar(a: ItemResultado, b: ItemResultado): number {
  return (
    a.nivel - b.nivel ||
    Number(b.horario.aberto) - Number(a.horario.aberto) ||
    (b.ponto.kitsDisponiveis ?? -1) - (a.ponto.kitsDisponiveis ?? -1) ||
    a.ponto.nome.localeCompare(b.ponto.nome, 'pt-BR')
  );
}

export type ResultadoBusca =
  /** 5.1 / 5.2 / 5.5b: há pontos para mostrar. */
  | { tipo: 'lista'; itens: ItemResultado[] }
  /** 5.3: a busca não combina com nenhum ponto. */
  | { tipo: 'sem-resultado'; bairros: string[] }
  /** 5.5a: a busca achou pontos, todos sem kits; sugere pontos com kits de outros bairros. */
  | { tipo: 'sem-kits-na-busca'; sugestoes: ItemResultado[] }
  /** 5.5c: nenhum ponto da rede tem kits (D15/D16). `itens` só com o filtro desligado. */
  | { tipo: 'sem-opcao'; itens: ItemResultado[] };

export function buscarPontos(
  pontos: readonly PontoApoio[],
  textoBusca: string,
  apenasComEstoque: boolean,
  agora: Date,
  bairros: string[],
): ResultadoBusca {
  const termo = normalizar(textoBusca);

  const encontrados: ItemResultado[] = [];
  for (const p of pontos) {
    if (!termo) {
      encontrados.push(item(p, agora, null));
      continue;
    }
    const nivel = nivelDaBusca(p, termo);
    if (nivel) encontrados.push(item(p, agora, nivel));
  }
  encontrados.sort(comparar);

  if (encontrados.length === 0) return { tipo: 'sem-resultado', bairros };

  if (!pontos.some(temKits)) {
    return { tipo: 'sem-opcao', itens: apenasComEstoque ? [] : encontrados };
  }

  if (!apenasComEstoque) return { tipo: 'lista', itens: encontrados };

  const comKits = encontrados.filter((i) => temKits(i.ponto));
  if (comKits.length > 0) return { tipo: 'lista', itens: comKits };

  const idsEncontrados = new Set(encontrados.map((i) => i.ponto.id));
  const sugestoes = pontos
    .filter((p) => temKits(p) && !idsEncontrados.has(p.id))
    .map((p) => item(p, agora, 'outroBairro'))
    .sort(comparar);
  return { tipo: 'sem-kits-na-busca', sugestoes };
}

export const contagemPontos = (n: number) => (n === 1 ? '1 ponto de apoio' : `${n} pontos de apoio`);

export function rotuloKits(kits: number | null): string {
  if (kits === null) return 'Kits: não informado';
  if (kits <= 0) return 'Sem kits agora';
  return kits === 1 ? '1 kit disponível' : `${kits} kits disponíveis`;
}

/** Texto da região aria-live para o estado atual (encontrar-kit.md, seção 8.3). */
export function anuncioDoResultado(r: ResultadoBusca): string {
  switch (r.tipo) {
    case 'lista':
      return `${contagemPontos(r.itens.length)}.`;
    case 'sem-resultado':
      return 'Nenhum ponto encontrado.';
    case 'sem-kits-na-busca':
      return 'Os pontos encontrados estão sem kits agora. Veja pontos em outros bairros.';
    case 'sem-opcao':
      return 'Nenhum ponto tem kits agora.';
  }
}
