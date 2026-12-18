/**
 * Camada de reserva, no mesmo padrão de src/dados/pontos.ts: as telas só usam
 * os tipos e funções deste arquivo. A API ainda não existe, então a reserva é
 * SIMULADA no navegador, sem rede. Quando a API existir, troque o serviço aqui:
 *
 *   usarServicoReserva({
 *     criar: async ({ pontoId }) => mapear(await post('/api/reservas', { ponto_id: pontoId })),
 *     cancelar: async (r) => del('/api/reservas', { codigo: r.codigo }), // código no corpo, nunca na URL
 *   });
 *
 * Privacidade (skill privacidade-dados-minimos): o código fica só em memória
 * (ReservaProvider). Nunca vai para URL, query string, sessionStorage,
 * localStorage, cookie, console ou analytics. Recarregar a página perde a
 * reserva; na demonstração isso é aceito.
 */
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

export type MotivoRecusa = 'sem-kits';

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

export type ServicoReserva = {
  criar: (pedido: PedidoReserva, agora: Date) => Promise<Reserva>;
  cancelar: (reserva: Reserva) => Promise<void>;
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
};

let servico: ServicoReserva = servicoLocal;

export const servicoReserva = (): ServicoReserva => servico;

/** Troca o serviço (API no futuro; dublês nos testes). */
export function usarServicoReserva(novo: ServicoReserva) {
  servico = novo;
}

/** Volta ao serviço local (usado pelos testes). */
export function usarServicoLocal() {
  servico = servicoLocal;
}
