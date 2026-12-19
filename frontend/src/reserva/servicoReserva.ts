/**
 * Camada de reserva, no mesmo padrão de src/dados/pontos.ts: as telas só usam
 * os tipos e funções deste arquivo. A fonte segue `VITE_FONTE_DADOS`
 * (src/api/cliente.ts):
 *
 * - `api`: POST /api/reservas `{ponto_id}` e POST /api/reservas/cancelamento
 *   `{codigo}`. O código vai só no corpo JSON, nunca na URL (achado D1: não há
 *   DELETE com o código no caminho).
 * - `local`: reserva SIMULADA no navegador, sem rede (fallback da demonstração
 *   e dos testes), com a mesma regra de disponível > 0.
 *
 * Privacidade (skill privacidade-dados-minimos): o código fica só em memória
 * (ReservaProvider). Nunca vai para URL, query string, sessionStorage,
 * localStorage, cookie, console ou analytics. Recarregar a página perde a
 * reserva; na demonstração isso é aceito.
 */
import { ErroApi, fonteDados, postJson } from '../api/cliente';
import { TTL_RESERVA_MIN } from '../config/reserva';

/** Dígitos do código de retirada (o mock mostra "492 816"). */
export const DIGITOS_CODIGO = 6;

export type Reserva = {
  pontoId: string;
  /** Só dígitos, sem espaço (ex.: "492816"). Uso único. */
  codigo: string;
  /** Epoch em ms. */
  criadaEm: number;
  expiraEm: number;
};

/**
 * Por que a reserva foi recusada. Os da API: 409 sem_estoque / fechado /
 * fecha_em_breve, 429 limite e 503 tente_novamente. Erro de rede, 5xx ou
 * qualquer outro caso vira 'erro' no ReservaProvider (mensagem genérica).
 */
export type MotivoRecusa = 'sem-kits' | 'fechado' | 'fecha-em-breve' | 'limite' | 'tente-novamente';

export class ErroReserva extends Error {
  constructor(readonly motivo: MotivoRecusa) {
    super('Reserva recusada');
  }
}

export type PedidoReserva = {
  pontoId: string;
  /** disponivel = saldo_fisico − reservas_ativas (já calculado). `null` = não informado. */
  disponivel: number | null;
};

/** Situação da reserva no servidor (POST /api/reservas/status); 'invalida' = 404 codigo_invalido. */
export type StatusServidor = 'ativa' | 'retirada' | 'cancelada' | 'expirada' | 'invalida';

export type ServicoReserva = {
  criar: (pedido: PedidoReserva, agora: Date) => Promise<Reserva>;
  cancelar: (reserva: Reserva) => Promise<void>;
  /** Consulta a situação no servidor. Rede ou 429: lança (a tela não muda nada). */
  consultar: (reserva: Reserva) => Promise<StatusServidor>;
};

type FonteAleatoria = { getRandomValues: <T extends Uint32Array>(a: T) => T };

/**
 * Código de N dígitos com CSPRNG (`crypto.getRandomValues`, nunca Math.random).
 * Rejeição para não enviesar: só aceita valores abaixo do maior múltiplo de 10^N.
 */
export function gerarCodigo(fonte: FonteAleatoria = globalThis.crypto, digitos = DIGITOS_CODIGO): string {
  const modulo = 10 ** digitos;
  const limite = Math.floor(2 ** 32 / modulo) * modulo;
  const buf = new Uint32Array(1);
  for (;;) {
    fonte.getRandomValues(buf);
    if (buf[0]! < limite) return String(buf[0]! % modulo).padStart(digitos, '0');
  }
}

/** "492816" → "492 816" (só para exibir). */
export const formatarCodigo = (codigo: string) => codigo.replace(/^(\d{3})(\d{3})$/, '$1 $2');

/** Serviço local: a mesma regra que a API vai aplicar (disponivel > 0), sem rede. */
const servicoLocal: ServicoReserva = {
  async criar({ pontoId, disponivel }, agora) {
    if (disponivel === null || disponivel <= 0) throw new ErroReserva('sem-kits');
    const criadaEm = agora.getTime();
    return { pontoId, codigo: gerarCodigo(), criadaEm, expiraEm: criadaEm + TTL_RESERVA_MIN * 60_000 };
  },
  async cancelar() {
    // Local: liberar a reserva é só tirá-la do estado (ReservaProvider).
  },
  // Local: não há balcão; a retirada só é simulada nos testes (usarServicoReserva).
  async consultar() {
    return 'ativa';
  },
};

/** Código neutro da API → motivo da interface. `null` = erro genérico. */
export function motivoDoErroApi(e: unknown): MotivoRecusa | null {
  if (!(e instanceof ErroApi)) return null;
  if (e.status === 409 && e.erro === 'sem_estoque') return 'sem-kits';
  if (e.status === 409 && e.erro === 'fechado') return 'fechado';
  if (e.status === 409 && e.erro === 'fecha_em_breve') return 'fecha-em-breve';
  // 404 ponto_inexistente: o ponto saiu da lista; para a pessoa, é um ponto sem kit.
  if (e.status === 404 && e.erro === 'ponto_inexistente') return 'sem-kits';
  if (e.status === 429) return 'limite';
  if (e.status === 503) return 'tente-novamente';
  return null;
}

type RespostaReserva = { codigo: string; ponto_id: string; criada_em: string; expira_em: string };

/** Converte a resposta 201 do POST /api/reservas. O código chega como "482913" ou "482 913". */
export function reservaDaApi(r: RespostaReserva): Reserva {
  const codigo = typeof r?.codigo === 'string' ? r.codigo.replace(/\D/g, '') : '';
  const criadaEm = Date.parse(r?.criada_em);
  const expiraEm = Date.parse(r?.expira_em);
  if (codigo.length !== DIGITOS_CODIGO || typeof r.ponto_id !== 'string' || Number.isNaN(criadaEm) || Number.isNaN(expiraEm)) {
    throw new Error('resposta_invalida');
  }
  return { pontoId: r.ponto_id, codigo, criadaEm, expiraEm };
}

/** Serviço da API pública. Nada de código em URL, storage ou console. */
const servicoApi: ServicoReserva = {
  async criar({ pontoId }) {
    try {
      return reservaDaApi(await postJson<RespostaReserva>('/api/reservas', { ponto_id: pontoId }));
    } catch (e) {
      const motivo = motivoDoErroApi(e);
      throw motivo ? new ErroReserva(motivo) : e;
    }
  },
  async cancelar(reserva) {
    try {
      await postJson('/api/reservas/cancelamento', { codigo: reserva.codigo });
    } catch (e) {
      // 404 codigo_invalido: a reserva já não está ativa (venceu, foi usada ou
      // cancelada). Para a tela, o resultado é o mesmo: o código não vale mais.
      if (e instanceof ErroApi && e.status === 404) return;
      throw e;
    }
  },
  async consultar(reserva) {
    try {
      const r = await postJson<{ status?: unknown }>('/api/reservas/status', { codigo: reserva.codigo });
      const s = r?.status;
      if (s === 'ativa' || s === 'retirada' || s === 'cancelada' || s === 'expirada') return s;
      throw new Error('resposta_invalida');
    } catch (e) {
      if (e instanceof ErroApi && e.status === 404) return 'invalida';
      throw e;
    }
  },
};

let servico: ServicoReserva = fonteDados() === 'api' ? servicoApi : servicoLocal;

export const servicoReserva = (): ServicoReserva => servico;

/** Troca o serviço (API no futuro; dublês nos testes). */
export function usarServicoReserva(novo: ServicoReserva) {
  servico = novo;
}

/** Volta ao serviço local (usado pelos testes). */
export function usarServicoLocal() {
  servico = servicoLocal;
}

/** Usa a API (os testes chamam com fetch mockado). */
export function usarServicoApi() {
  servico = servicoApi;
}
