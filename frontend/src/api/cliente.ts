/**
 * Cliente HTTP mínimo da API pública (api/src/App.php).
 *
 * Privacidade (skill privacidade-dados-minimos): nada da usuária vai na URL ou
 * em query string. Os caminhos são fixos; dados (ponto_id, código) vão só no
 * corpo JSON dos POST. Nada é gravado em storage nem escrito no console.
 */

/** Erro HTTP com o código neutro da API (ex.: 409 `sem_estoque`). */
export class ErroApi extends Error {
  constructor(
    readonly status: number,
    /** Campo `erro` do corpo; `null` se a resposta não for JSON (ex.: proxy fora do ar). */
    readonly erro: string | null,
    /** Segundos do cabeçalho Retry-After (429), quando houver. */
    readonly esperaSeg: number | null = null,
  ) {
    super(`HTTP ${status}`);
  }
}

/** Caminhos aceitos: só fixos, sem query string (a API recusa com 400). */
type Caminho =
  | '/api/pontos'
  | '/api/reservas'
  | '/api/reservas/cancelamento'
  | '/api/reservas/status'
  | '/api/tentativas-sem-opcao'
  | '/api/relatos';

async function ler<T>(resposta: Response): Promise<T> {
  let corpo: unknown = null;
  try {
    corpo = await resposta.json();
  } catch {
    // Sem corpo JSON (204, HTML de erro do proxy).
  }
  if (!resposta.ok) {
    const erro =
      corpo && typeof corpo === 'object' && typeof (corpo as { erro?: unknown }).erro === 'string'
        ? (corpo as { erro: string }).erro
        : null;
    const seg = Number(resposta.headers?.get?.('Retry-After'));
    throw new ErroApi(resposta.status, erro, Number.isFinite(seg) && seg > 0 ? seg : null);
  }
  return corpo as T;
}

export async function getJson<T>(caminho: Caminho): Promise<T> {
  const r = await fetch(caminho, { method: 'GET', headers: { Accept: 'application/json' }, cache: 'no-store' });
  return ler<T>(r);
}

/** POST com JSON. A API exige `Content-Type: application/json` (415 sem ele). */
export async function postJson<T>(caminho: Caminho, corpo: Record<string, unknown>): Promise<T> {
  const r = await fetch(caminho, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(corpo),
    cache: 'no-store',
  });
  return ler<T>(r);
}

/**
 * Fonte dos dados: `VITE_FONTE_DADOS=api|local`. Padrão: `api` no dev e no
 * build; `local` nos testes (Vitest roda com MODE=test), que mockam o fetch
 * quando querem testar a API.
 */
export function fonteDados(): 'api' | 'local' {
  const v = import.meta.env.VITE_FONTE_DADOS as string | undefined;
  if (v === 'api' || v === 'local') return v;
  return import.meta.env.MODE === 'test' ? 'local' : 'api';
}
