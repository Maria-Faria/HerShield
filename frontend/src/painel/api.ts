/**
 * Cliente da API do painel (/api/admin/*, api/src/App.php).
 *
 * - Cookie de sessão same-origin (proxy do Vite em dev; mesmo domínio em produção).
 * - Código, e-mail, senha e texto vão só no corpo JSON; na URL, só ids internos.
 * - Nada vai para storage nem para o console.
 * - Qualquer 401 (fora do próprio login) avisa a sessão, que leva ao login.
 */

export type Sessao = { ponto_id: string | null; ponto_nome: string | null };

export type Situacao = { ponto_id: string; saldo_fisico: number; reservas_ativas: number; kits_disponiveis: number };
export type EstoquePonto = Situacao & { nome: string };

export type StatusRecursoApi = 'disponivel' | 'indisponivel' | 'nao_informado';

export type Relato = {
  id: number;
  ponto_id: string;
  ponto_nome: string;
  criado_em: string;
  categorias: { id: string; nome: string }[];
  descricao: string | null;
  especificar_outros: string | null;
  status_moderacao: 'pendente' | 'aprovado' | 'rejeitado';
  moderado_em: string | null;
};

/** Valor protegido da API: número ou a marca "<5". */
export type Valor = number | string;
export type Fracao = { valor: Valor; de: number };
export type Indicadores = {
  dados_simulados: boolean;
  gerado_em: string;
  escopo: { ponto_id: string | null };
  observacoes: string[];
  estoque: {
    pontos: number;
    saldo_fisico: number;
    reservas_ativas: Fracao;
    kits_disponiveis: Fracao;
    pontos_sem_kit: Fracao;
  };
  reservas_7_dias: {
    criadas: number;
    retiradas: Fracao;
    canceladas: Fracao;
    expiradas: Fracao;
    ativas: Fracao;
    recusadas_sem_estoque: Fracao;
  };
  movimentacoes_30_dias: { retiradas: number; kits_repostos: number };
  buscas_sem_opcao_30_dias: number | null;
  relatos: null | {
    aprovados: Fracao;
    pendentes: Fracao;
    rejeitados: Fracao;
    por_categoria: (Fracao & { id: string; nome: string })[];
    por_ponto: (Fracao & { ponto_id: string; nome: string })[];
  };
};

export class ErroPainel extends Error {
  constructor(
    /** 0 = sem conexão. */
    readonly status: number,
    readonly erro: string | null,
    readonly corpo: Record<string, unknown> | null,
    /** Minutos de espera (Retry-After arredondado para cima), quando houver. */
    readonly minutos: number | null,
  ) {
    super(`HTTP ${status}`);
  }
}

let aoExpirar: (() => void) | null = null;
/** A sessão registra aqui o que fazer num 401. */
export function definirAoExpirar(f: (() => void) | null) {
  aoExpirar = f;
}

const LOGIN = '/api/admin/login';

async function chamar<T>(metodo: 'GET' | 'POST' | 'PATCH', caminho: string, corpo?: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch(caminho, {
      method: metodo,
      headers:
        corpo === undefined ? { Accept: 'application/json' } : { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
      credentials: 'same-origin',
      cache: 'no-store',
    });
  } catch {
    throw new ErroPainel(0, null, null, null);
  }
  let dados: unknown = null;
  try {
    dados = await r.json();
  } catch {
    // Sem JSON (proxy fora do ar).
  }
  if (!r.ok) {
    const obj = dados && typeof dados === 'object' ? (dados as Record<string, unknown>) : null;
    const erro = obj && typeof obj.erro === 'string' ? obj.erro : null;
    const seg = Number(r.headers.get('Retry-After'));
    const minutos = Number.isFinite(seg) && seg > 0 ? Math.ceil(seg / 60) : null;
    if (r.status === 401 && caminho !== LOGIN) aoExpirar?.();
    throw new ErroPainel(r.status, erro, obj, minutos);
  }
  return dados as T;
}

const id = (v: string | number) => encodeURIComponent(String(v));

export const apiPainel = {
  sessao: () => chamar<Sessao>('GET', '/api/admin/sessao'),
  login: (email: string, senha: string) => chamar<Sessao>('POST', LOGIN, { email, senha }),
  logout: () => chamar<unknown>('POST', '/api/admin/logout', {}),
  retirar: (codigo: string) => chamar<Situacao & { status: 'retirada' }>('POST', '/api/admin/retiradas', { codigo }),
  movimentar: (ponto_id: string, tipo: 'reposicao' | 'ajuste', quantidade: number) =>
    chamar<Situacao & { tipo: string; quantidade: number }>('POST', '/api/admin/reposicoes', { ponto_id, tipo, quantidade }),
  estoque: () => chamar<{ pontos: EstoquePonto[] }>('GET', '/api/admin/estoque'),
  recursos: (pontoId: string, recursos: Record<string, StatusRecursoApi>) =>
    chamar<{ ponto_id: string; recursos: { id: string; nome: string; status: StatusRecursoApi }[] | null }>(
      'PATCH',
      `/api/admin/pontos/${id(pontoId)}/recursos`,
      { recursos },
    ),
  relatos: () => chamar<{ relatos: Relato[]; total: number }>('GET', '/api/admin/relatos'),
  moderar: (relatoId: number, status: 'aprovado' | 'rejeitado') =>
    chamar<{ id: number; status_moderacao: 'aprovado' | 'rejeitado' }>('PATCH', `/api/admin/relatos/${id(relatoId)}`, { status }),
  indicadores: () => chamar<Indicadores>('GET', '/api/admin/indicadores'),
};

/** Mensagem dos estados comuns (painel.md §9) para erros sem texto próprio. */
export function mensagemComum(e: unknown, semConexao = 'Sem conexão com o servidor. Tente de novo em instantes.'): string {
  if (!(e instanceof ErroPainel) || e.status === 0 || e.status >= 500) return semConexao;
  if (e.status === 429) return `Muitas tentativas. Espere ${e.minutos ? `${e.minutos} minutos` : 'alguns minutos'}.`;
  if (e.status === 403) return 'Não foi possível concluir. Atualize a página e tente de novo.';
  return semConexao;
}
