import { TTL_RESERVA_MIN } from '../config/reserva';
import type { MotivoRecusa } from './servicoReserva';

/**
 * Mensagens quando a API recusa a reserva (integração de 18/12). Neutras nos
 * dois modos: "kit" e "ponto" não são termos explícitos (skill modo-discreto),
 * então ficam fora do dicionário. Nenhuma cita o código nem dados da pessoa.
 * Aparecem no detalhe do ponto, num aviso visível e na região aria-live.
 */
export const TEXTO_RECUSA: Record<MotivoRecusa | 'erro', string> = {
  'sem-kits': 'Não foi possível reservar: este ponto ficou sem kits agora.',
  fechado: 'Não foi possível reservar: este ponto está fechado agora.',
  'fecha-em-breve': `Não foi possível reservar: este ponto fecha em menos de ${TTL_RESERVA_MIN} minutos.`,
  limite: 'Muitas tentativas em pouco tempo. Espere alguns minutos e tente de novo.',
  'tente-novamente': 'Não foi possível reservar agora. Tente de novo em instantes.',
  erro: 'Não foi possível reservar agora. Verifique a conexão e tente de novo.',
};

export const ehMotivoRecusa = (v: unknown): v is MotivoRecusa | 'erro' =>
  typeof v === 'string' && Object.hasOwn(TEXTO_RECUSA, v);
