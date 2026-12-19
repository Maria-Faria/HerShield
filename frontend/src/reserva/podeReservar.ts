/**
 * Regra de reserva da interface (botão "Reservar 1 kit" e item 1 da Home).
 *
 * Só aceita se:
 * - houver kits disponíveis > 0 (`null`, "não informado", nunca conta);
 * - o ponto estiver aberto agora (America/Sao_Paulo), decidido em 17/12;
 * - faltarem mais de TTL_RESERVA_MIN minutos para fechar ("fecha em breve",
 *   decidido pela usuária em 18/12; ponto 24 h não entra na regra);
 * - a API, quando é a fonte, não tiver dito `aceita_reserva: false` (teto por ponto).
 *
 * A lista de "Encontrar kit" continua mostrando pontos fechados; esta regra
 * vale só para reservar. A API continua sendo a fonte de verdade
 * (disponível = saldo_fisico − reservas_ativas, checado na transação).
 */
import { TTL_RESERVA_MIN } from '../config/reserva';
import type { PontoApoio } from '../dados/pontos';
import { temKits } from '../pages/kits/busca';
import { recusaHorario } from '../pages/kits/horario';

export type MotivoNaoReserva = 'nao-informado' | 'sem-kits' | 'fechado' | 'fecha-em-breve';

/** Por que não dá para reservar agora; `null` = dá. Falta de kit vem antes do horário. */
export function motivoNaoReserva(ponto: PontoApoio, agora: Date): MotivoNaoReserva | null {
  if (ponto.kitsDisponiveis === null) return 'nao-informado';
  if (!temKits(ponto)) return 'sem-kits';
  const horario = recusaHorario(ponto.horario, agora, TTL_RESERVA_MIN);
  if (horario) return horario;
  // Aberto, com kits e longe do fechamento, mas a API recusa (teto por ponto): mesma
  // resposta neutra da API (sem_estoque).
  if (ponto.aceitaReserva === false) return 'sem-kits';
  return null;
}

export function podeReservar(ponto: PontoApoio, agora: Date): boolean {
  return motivoNaoReserva(ponto, agora) === null;
}
