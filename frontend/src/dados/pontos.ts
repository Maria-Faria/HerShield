/**
 * Camada de dados dos pontos de apoio. As telas só usam os tipos e funções
 * deste arquivo (e o hook `usePontos`), nunca o catálogo direto.
 *
 * Fonte (`VITE_FONTE_DADOS`, ver src/api/cliente.ts): `api` usa `GET /api/pontos`
 * (sem parâmetros: a API devolve todos os pontos); `local` usa o catálogo
 * público gerado no build, que fica como fallback da demonstração e dos testes.
 *
 * Nenhum dado de quem usa o app passa por aqui: a busca é filtrada no navegador
 * sobre a lista inteira (são 10 pontos), e o texto digitado nunca vai à rede.
 */
// Projeção pública do catálogo, gerada por scripts/gerar-catalogo-publico.mjs
// (predev/prebuild/pretest/pretypecheck). Não importe o catalogo_hershield.json
// aqui: ele levaria ao bundle descrições com termos explícitos (achado B1).
import { fonteDados, getJson, postJson } from '../api/cliente';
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
  /** Endereço fictício do catálogo v1.4; `null` se o ponto não tiver. Só o detalhe mostra (D19). */
  rua: string | null;
  numero: string | null;
  horario: HorarioSemana;
  /**
   * Kits que podem ser reservados agora. No JSON público é `kits`;
   * com a API será `disponivel` (saldo_fisico − reservas_ativas), nunca o
   * saldo físico. `null` = não informado, que NUNCA conta como disponível.
   */
  kitsDisponiveis: number | null;
  banheiro: Banheiro;
  /**
   * Dica da API (`aceita_reserva`): mesma regra do POST /api/reservas, inclusive
   * o teto por ponto. Ausente na fonte local, que calcula só com horário e kits.
   * A API continua sendo a fonte de verdade na hora de reservar.
   */
  aceitaReserva?: boolean;
};

type PontoCatalogo = (typeof pontos_de_apoio)[number];

function doCatalogo(p: PontoCatalogo): PontoApoio {
  const kits = p.kits as number | null | undefined;
  return {
    id: p.id,
    nome: p.nome,
    bairro: p.bairro,
    cidade: p.cidade,
    rua: typeof p.rua === 'string' && p.rua ? p.rua : null,
    numero: typeof p.numero === 'string' && p.numero ? p.numero : null,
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

// ------------------------------------------------------------------ API

type RecursoApi = { id: string; nome: string; status: string };
type PontoApi = {
  id: string;
  nome: string;
  rua: string | null;
  numero: string | null;
  bairro: string;
  cidade: string;
  horario: HorarioSemana;
  kits_disponiveis: number | null;
  aceita_reserva: boolean;
  possui_banheiro: boolean | null;
  recursos: RecursoApi[] | null;
};

/** `status` da API → valor interno. Qualquer outro valor vira `null` (não informado), nunca disponível. */
function valorDoStatus(status: string): ValorRecurso {
  if (status === 'disponivel') return true;
  if (status === 'indisponivel') return false;
  return null;
}

const ehIntervalo = (v: unknown): v is Intervalo | null =>
  v === null ||
  (typeof v === 'object' && typeof (v as Intervalo).abre === 'string' && typeof (v as Intervalo).fecha === 'string');

/** Converte a resposta de GET /api/pontos. Formato inesperado lança erro (a tela mostra "Tentar de novo"). */
export function mapearDaApi(corpo: unknown): readonly PontoApoio[] {
  const lista = (corpo as { pontos?: unknown } | null)?.pontos;
  if (!Array.isArray(lista)) throw new Error('resposta_invalida');
  return lista.map((bruto: PontoApi): PontoApoio => {
    const h = bruto?.horario;
    if (
      typeof bruto?.id !== 'string' ||
      typeof bruto.nome !== 'string' ||
      typeof bruto.bairro !== 'string' ||
      typeof bruto.cidade !== 'string' ||
      !h ||
      !ehIntervalo(h.segunda_a_sexta) ||
      !ehIntervalo(h.sabado) ||
      !ehIntervalo(h.domingo)
    ) {
      throw new Error('resposta_invalida');
    }
    const kits = bruto.kits_disponiveis;
    const recursos = Array.isArray(bruto.recursos)
      ? Object.fromEntries(bruto.recursos.map((r) => [r.id, valorDoStatus(r.status)]))
      : null;
    return {
      id: bruto.id,
      nome: bruto.nome,
      bairro: bruto.bairro,
      cidade: bruto.cidade,
      rua: typeof bruto.rua === 'string' && bruto.rua ? bruto.rua : null,
      numero: typeof bruto.numero === 'string' && bruto.numero ? bruto.numero : null,
      horario: { segunda_a_sexta: h.segunda_a_sexta, sabado: h.sabado, domingo: h.domingo },
      kitsDisponiveis: typeof kits === 'number' && kits >= 0 ? kits : null,
      banheiro: { possui: typeof bruto.possui_banheiro === 'boolean' ? bruto.possui_banheiro : null, recursos },
      aceitaReserva: bruto.aceita_reserva === true,
    };
  });
}

const fonteApi: Fonte = async () => mapearDaApi(await getJson<unknown>('/api/pontos'));
const fonteLocal: Fonte = async () => PONTOS_DO_CATALOGO;

const USA_API = fonteDados() === 'api';
let fonte: Fonte = USA_API ? fonteApi : fonteLocal;
/** Última lista carregada. Com o catálogo, já começa pronta (sem estado "carregando"). */
let cache: readonly PontoApoio[] | null = USA_API ? null : PONTOS_DO_CATALOGO;

/**
 * Geração de cada lista vinda da API. Uma lista buscada DEPOIS de criar a
 * reserva já traz o kit descontado pelo servidor (disponível = saldo − ativas);
 * a tela só desconta de novo as listas mais antigas que a reserva (usePontos).
 * Lista local (catálogo) não tem geração: nunca inclui reservas.
 */
const geracoes = new WeakMap<readonly PontoApoio[], number>();
let geracaoAtual = 0;
export const geracaoPontosAtual = () => geracaoAtual;
export const geracaoDaLista = (lista: readonly PontoApoio[]): number | null => geracoes.get(lista) ?? null;

/** Telas abertas que recarregam quando a lista fica velha (ex.: a API recusou uma reserva). */
const ouvintes = new Set<() => void>();

/** Avisa que a lista ficou velha: as telas abertas voltam a "carregando" e pedem de novo. */
export function invalidarPontos() {
  if (fonte === fonteLocal) return; // o catálogo local não muda
  cache = null;
  emAndamento = null;
  ouvintes.forEach((f) => f());
}

/** Telas abertas que trocam a lista em segundo plano, sem voltar a "carregando". */
const atualizados = new Set<(lista: readonly PontoApoio[]) => void>();
export function aoAtualizarPontos(f: (lista: readonly PontoApoio[]) => void): () => void {
  atualizados.add(f);
  return () => atualizados.delete(f);
}

/**
 * Busca a lista de novo em segundo plano (pedido da usuária, 19/12: o número de
 * kits só mudava ao recarregar). Sucesso: as telas trocam os dados sem piscar.
 * Erro de rede: ficam com os dados atuais, sem mensagem. Catálogo local: nada.
 */
export function atualizarPontos(): Promise<void> {
  if (fonte === fonteLocal) return Promise.resolve();
  // Pedido NOVO (não reaproveita um em andamento, que pode ter saído antes da
  // reserva). Só avisa as telas se for a lista mais nova que chegou.
  return buscar().then(
    (lista) => {
      if (cache === lista) atualizados.forEach((f) => f(lista));
    },
    () => {},
  );
}

export function aoInvalidarPontos(f: () => void): () => void {
  ouvintes.add(f);
  return () => ouvintes.delete(f);
}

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
  emAndamento ??= buscar().finally(() => {
    emAndamento = null;
  });
  return emAndamento;
}

/** Geração da lista mais nova já guardada no cache (respostas fora de ordem não a substituem). */
let geracaoNoCache = 0;

/**
 * Um GET. A geração é marcada na SAÍDA do pedido: uma lista pedida antes da
 * reserva (mesmo que chegue depois) tem geração menor ou igual à da reserva e
 * continua recebendo o desconto deste aparelho (sem desconto duplo nem faltando).
 */
function buscar(): Promise<readonly PontoApoio[]> {
  const daApi = fonte === fonteApi;
  const g = daApi ? ++geracaoAtual : 0;
  return fonte().then((pontos) => {
    if (daApi) geracoes.set(pontos, g);
    if (!daApi || g >= geracaoNoCache) {
      cache = pontos;
      geracaoNoCache = g;
    }
    return daApi && g < geracaoNoCache && cache ? cache : pontos;
  });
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
  usarFontePontos(fonteLocal, PONTOS_DO_CATALOGO);
  semOpcao = semOpcaoLocal;
}

/** Usa a API (`GET /api/pontos`), começando em "carregando". Os testes chamam com fetch mockado. */
export function usarApiPontos() {
  usarFontePontos(fonteApi, null);
  semOpcao = semOpcaoApi;
}

// ------------------------------------------------------------------ D16

const semOpcaoLocal = async () => {};
/** Corpo vazio: sem termo, bairro, filtro ou identificador de aparelho. */
const semOpcaoApi = async () => {
  await postJson('/api/tentativas-sem-opcao', {});
};
let semOpcao: () => Promise<void> = USA_API ? semOpcaoApi : semOpcaoLocal;

/**
 * D16: conta a barreira "nenhum ponto com kit". Só o número de tentativas:
 * nada da busca vai junto. Falha de rede é ignorada (é só um indicador).
 */
export function registrarTentativaSemOpcao(): void {
  semOpcao().catch(() => {});
}

/** Bairros distintos, em ordem alfabética, vindos dos dados (não fixos no código). */
export function bairrosDe(pontos: readonly PontoApoio[]): string[] {
  return [...new Set(pontos.map((p) => p.bairro))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

/**
 * Endereço do detalhe do ponto (D19, alterada pela usuária em 18/12): rua e
 * número fictícios do catálogo v1.4, depois bairro e cidade, numa linha como no
 * layout ("Rua das Violetas, 120, Centro, Porto Lilás"). Sem rua, fica
 * "{bairro}, {cidade}". Os cartões da lista continuam só com o bairro (D11).
 */
export function enderecoCompleto(p: Pick<PontoApoio, 'rua' | 'numero' | 'bairro' | 'cidade'>): string {
  const rua = p.rua ? (p.numero ? `${p.rua}, ${p.numero}` : p.rua) : null;
  return [rua, p.bairro, p.cidade].filter(Boolean).join(', ');
}

export function comBanheiro(pontos: readonly PontoApoio[]): PontoApoio[] {
  return pontos.filter((p) => p.banheiro.possui === true);
}