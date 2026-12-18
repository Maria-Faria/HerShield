/**
 * Regra de reserva para a futura tela de reserva (decidido pela usuária em
 * 17/12: ponto fechado não aceita reserva).
 *
 * Só aceita se o ponto estiver aberto agora (horário de America/Sao_Paulo) E
 * tiver kits disponíveis > 0. `kitsDisponiveis` null ("não informado") nunca
 * conta como disponível. A lista de "Encontrar kit" continua mostrando pontos
 * fechados; esta regra vale só para o botão de reservar.
 *
 * É só a regra da interface: a API continua sendo a fonte de verdade
 * (disponível = saldo_fisico − reservas_ativas, checado na transação).
 */
import type { PontoApoio } from '../dados/pontos';
import { temKits } from '../pages/kits/busca';
import { situacaoHorario } from '../pages/kits/horario';

export function podeReservar(ponto: PontoApoio, agora: Date): boolean {
  return temKits(ponto) && situacaoHorario(ponto.horario, agora).aberto;
}
