import { formatarHora } from '../kits/horario';

const formatoSP = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** Hora de expiração em São Paulo, no formato do layout: "10h11", "9h05", "18h". */
export function formatarValidade(expiraEm: number): string {
  const p = Object.fromEntries(formatoSP.formatToParts(new Date(expiraEm)).map((x) => [x.type, x.value]));
  return formatarHora(`${p.hour}:${p.minute}`);
}

/**
 * Texto curto do contador (D29, decidida pela usuária em 17/12): "Faltam 12 min"
 * e, no último minuto, "Faltam 0:45". Minutos arredondados para cima, para
 * nunca mostrar menos tempo do que resta.
 */
export function formatarRestante(restanteMs: number): string {
  const ms = Math.max(0, restanteMs);
  if (ms > 60_000) return `Faltam ${Math.ceil(ms / 60_000)} min`;
  const s = Math.ceil(ms / 1000);
  return `Faltam ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Milissegundos até o texto de `formatarRestante` mudar (um timer só por mudança). */
export function proximaMudanca(restanteMs: number): number {
  if (restanteMs <= 0) return 1000;
  const passo = restanteMs > 60_000 ? 60_000 : 1000;
  return ((restanteMs - 1) % passo) + 1;
}
