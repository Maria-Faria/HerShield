/**
 * Camada de dados dos pontos de apoio. As telas só usam os tipos e funções
 * deste arquivo (e o hook `usePontos`), nunca o catálogo direto. Quando a API
 * existir, troque a fonte por `GET /api/pontos` aqui, sem mexer nas telas:
 *
 *   usarFontePontos(async () => mapearDaApi(await (await fetch('/api/pontos')).json()), null);
 *
 * Nenhum dado de quem usa o app passa por aqui: a busca é filtrada no navegador
 * sobre a lista inteira (são 10 pontos), e o texto digitado nunca vai à rede.
 */
// Projeção pública do catálogo, gerada por scripts/gerar-catalogo-publico.mjs
// (predev/prebuild/pretest/pretypecheck). Não importe o catalogo_hershield.json
// aqui: ele levaria ao bundle descrições com termos explícitos (achado B1).
import { pontos_de_apoio, recursos_dos_banheiros } from '../data/catalogo-publico.json';

/** Horário de um dia, "HH:MM" em America/Sao_Paulo. `null` no dia = fechado. */
export type Intervalo = { abre: string; fecha: string };

export type HorarioSemana = {
  segunda_a_sexta: Intervalo | null;
  sabado: Intervalo | null;
  domingo: Intervalo | null;
};

/** Valor de um recurso no catálogo: true / false / null (não informado). */
export type ValorRecurso = boolean | null;
/** Estado exibido. `null` vira "nao_informado" e NUNCA "disponivel". */
export type StatusRecurso = 'disponivel' | 'indisponivel' | 'nao_informado';

export function statusRecurso(valor: ValorRecurso | undefined): StatusRecurso {
  if (valor === true) return 'disponivel';
  if (valor === false) return 'indisponivel';
  return 'nao_informado';
}

export type Banheiro = {
  /** `null` = o ponto não informou se tem banheiro. */
  possui: boolean | null;
  /** Por id do recurso ("01" a "07"); `null` quando não há lista. */
  recursos: Readonly<Record<string, ValorRecurso>> | null;
};

/** Recurso de banheiro exibível: só id e nome. */
export type RecursoBanheiro = { id: string; nome: string };

/**
 * Recursos de banheiro na ordem de exibição (detalhe-ponto.md 5.5): Água
 * corrente e Privacidade primeiro (requisitos essenciais, §2.1 do briefing),
 * depois a ordem do catálogo. Os nomes vêm do catálogo, não fixos no código.
 *
 * A `descricao` do catálogo fica de fora DE PROPÓSITO (nem chega ao JSON
 * público): a da Lixeira tem termo explícito e não pode ir à área pública.
 */
const ESSENCIAIS = ['Água corrente', 'Privacidade'];
export const RECURSOS_BANHEIRO: readonly RecursoBanheiro[] = recursos_dos_banheiros
  .map(({ id, nome }) => ({ id, nome }))
  .sort((a, b) => {
    const ia = ESSENCIAIS.indexOf(a.nome);
    const ib = ESSENCIAIS.indexOf(b.nome);
    return (ia === -1 ? ESSENCIAIS.length : ia) - (ib === -1 ? ESSENCIAIS.length : ib);
  });

export type PontoApoio = {
  id: string;
  nome: string;
  bairro: string;
  cidade: string;
  horario: HorarioSemana;
  /**
   * Kits que podem ser reservados agora. No JSON público é `kits`;
   * com a API será `disponivel` (saldo_fisico − reservas_ativas), nunca o
   * saldo físico. `null` = não informado, que NUNCA conta como disponível.
   */
  kitsDisponiveis: number | null;
  banheiro: Banheiro;
};

type PontoCatalogo = (typeof pontos_de_apoio)[number];

function doCatalogo(p: PontoCatalogo): PontoApoio {
  const kits = p.kits as number | null | undefined;
  return {
    id: p.id,
    nome: p.nome,
    bairro: p.bairro,
    cidade: p.cidade,
    horario: p.horario_funcionamento as HorarioSemana,
    kitsDisponiveis: typeof kits === 'number' && kits >= 0 ? kits : null,
    banheiro: {
      possui: typeof p.possui_banheiro === 'boolean' ? p.possui_banheiro : null,
      recursos: (p.recursos_banheiro as Record<string, ValorRecurso> | null) ?? null,
    },
  };
}

const PONTOS_DO_CATALOGO: readonly PontoApoio[] = pontos_de_apoio.map(doCatalogo);

type Fonte = () => Promise<readonly PontoApoio[]>;

let fonte: Fonte = async () => PONTOS_DO_CATALOGO;
/** Última lista carregada. Com o catálogo, já começa pronta (sem estado "carregando"). */
let cache: readonly PontoApoio[] | null = PONTOS_DO_CATALOGO;

/** Lista já carregada, se houver. Permite renderizar sem piscar "carregando". */
export function pontosEmCache(): readonly PontoApoio[] | null {
  return cache;
}

let emAndamento: Promise<readonly PontoApoio[]> | null = null;

/**
 * Carrega (ou recarrega) a lista de pontos da fonte atual. Telas que pedem
 * ao mesmo tempo dividem o mesmo pedido (um só GET quando houver API).
 */
export function carregarPontos(): Promise<readonly PontoApoio[]> {
  emAndamento ??= fonte()
    .then((pontos) => {
      cache = pontos;
      return pontos;
    })
    .finally(() => {
      emAndamento = null;
    });
  return emAndamento;
}

/**
 * Troca a fonte dos pontos (API no futuro; dados de teste hoje).
 * `inicial` é a lista disponível de imediato, ou `null` para começar carregando.
 */
export function usarFontePontos(nova: Fonte, inicial: readonly PontoApoio[] | null) {
  fonte = nova;
  cache = inicial;
  emAndamento = null;
}

/** Volta ao catálogo local (usado pelos testes). */
export function usarCatalogo() {
  usarFontePontos(async () => PONTOS_DO_CATALOGO, PONTOS_DO_CATALOGO);
}

/** Bairros distintos, em ordem alfabética, vindos dos dados (não fixos no código). */
export function bairrosDe(pontos: readonly PontoApoio[]): string[] {
  return [...new Set(pontos.map((p) => p.bairro))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}
