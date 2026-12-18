import type { PontoApoio } from '../dados/pontos';

/** Reservas ativas por id de ponto. */
export type ReservasAtivas = Readonly<Record<string, number>>;

/**
 * Invariante 1 (skill regras-estoque): disponivel = saldo_fisico − reservas_ativas,
 * nunca abaixo de 0. Na simulação, `kitsDisponiveis` do catálogo é o saldo
 * físico. `null` (não informado) continua `null`: nunca vira número.
 */
export function aplicarReservas(pontos: readonly PontoApoio[], ativas: ReservasAtivas): readonly PontoApoio[] {
  if (Object.keys(ativas).length === 0) return pontos;
  return pontos.map((p) => {
    const reservadas = ativas[p.id] ?? 0;
    if (!reservadas || p.kitsDisponiveis === null) return p;
    return { ...p, kitsDisponiveis: Math.max(0, p.kitsDisponiveis - reservadas) };
  });
}
