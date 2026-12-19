/**
 * "Aberto agora" / "Fechado agora" e o próximo horário, calculados com a hora
 * de America/Sao_Paulo (não a do aparelho). Funções puras: recebem `agora`.
 */
import type { HorarioSemana, Intervalo } from '../../dados/pontos';
import { D12_HORARIO } from './decisoes';

export const FUSO = 'America/Sao_Paulo';

/** 0 = domingo … 6 = sábado. */
type DiaSemana = 0 | 1 | 2 | 3 | 4 | 5 | 6;

const NOMES_DIA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'] as const;
const DIA_POR_SIGLA: Record<string, DiaSemana> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

const formatoSP = new Intl.DateTimeFormat('en-US', {
  timeZone: FUSO,
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

/** Dia da semana e minutos desde a meia-noite em São Paulo. */
export function relogioSP(agora: Date): { dia: DiaSemana; minutos: number; segundos: number } {
  const partes = Object.fromEntries(formatoSP.formatToParts(agora).map((p) => [p.type, p.value]));
  return { dia: DIA_POR_SIGLA[partes.weekday], minutos: Number(partes.hour) * 60 + Number(partes.minute), segundos: Number(partes.second) };
}

function intervaloDoDia(horario: HorarioSemana, dia: DiaSemana): Intervalo | null {
  if (dia === 0) return horario.domingo;
  if (dia === 6) return horario.sabado;
  return horario.segunda_a_sexta;
}

function minutosDe(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

/** "18:00" → "18h"; "22:30" → "22h30". */
export function formatarHora(hhmm: string): string {
  const [h, m] = hhmm.split(':');
  return `${Number(h)}h${m === '00' ? '' : m}`;
}

const eh24h = (i: Intervalo) => i.abre === '00:00' && i.fecha === '23:59';

export type SituacaoHorario = { aberto: boolean; destaque: string; detalhe: string };

export function situacaoHorario(horario: HorarioSemana, agora: Date): SituacaoHorario {
  const { dia, minutos } = relogioSP(agora);
  const hoje = intervaloDoDia(horario, dia);

  if (hoje) {
    if (eh24h(hoje)) return { aberto: true, ...D12_HORARIO.aberto24h };
    // 23:59 vale até o fim do minuto (inclusivo).
    const fecha = minutosDe(hoje.fecha) + (hoje.fecha === '23:59' ? 1 : 0);
    if (minutos >= minutosDe(hoje.abre) && minutos < fecha) {
      return { aberto: true, ...D12_HORARIO.aberto(formatarHora(hoje.fecha)) };
    }
    if (minutos < minutosDe(hoje.abre)) {
      return { aberto: false, ...D12_HORARIO.fechado('hoje', formatarHora(hoje.abre)) };
    }
  }

  for (let passo = 1; passo <= 7; passo++) {
    const proximo = ((dia + passo) % 7) as DiaSemana;
    const intervalo = intervaloDoDia(horario, proximo);
    if (intervalo) {
      const quando = passo === 1 ? 'amanhã' : NOMES_DIA[proximo];
      return { aberto: false, ...D12_HORARIO.fechado(quando, formatarHora(intervalo.abre)) };
    }
  }
  return { aberto: false, ...D12_HORARIO.fechadoSemPrevisao };
}

/**
 * Regra de horário da reserva (decisão da usuária, 18/12), igual à da API
 * (api/src/Horario.php, recusaReserva), em segundos: só reserva com o ponto
 * aberto agora (abre <= agora < fecha; "23:59" conta como 24:00) e com pelo
 * menos `ttlMin` minutos até fechar. Virada do dia: enquanto o fechamento da
 * cadeia for "23:59" e faltar menos que o TTL, se o dia seguinte abre às
 * "00:00", soma o horário dele e segue. 24 h seguido de 24 h nunca recusa.
 */
export function recusaHorario(horario: HorarioSemana, agora: Date, ttlMin: number): null | 'fechado' | 'fecha-em-breve' {
  const { dia, minutos, segundos } = relogioSP(agora);
  const hoje = intervaloDoDia(horario, dia);
  if (!hoje) return 'fechado';
  const fimEmSeg = (i: Intervalo) => (minutosDe(i.fecha) + (i.fecha === '23:59' ? 1 : 0)) * 60;
  const agoraSeg = minutos * 60 + segundos;
  const fecha = fimEmSeg(hoje);
  if (agoraSeg < minutosDe(hoje.abre) * 60 || agoraSeg >= fecha) return 'fechado';
  const ttl = ttlMin * 60;
  let restante = fecha - agoraSeg;
  let fim = hoje.fecha;
  for (let passo = 1; fim === '23:59' && restante < ttl && passo <= 7; passo++) {
    const prox = intervaloDoDia(horario, ((dia + passo) % 7) as DiaSemana);
    if (!prox || prox.abre !== '00:00') break;
    restante += fimEmSeg(prox);
    fim = prox.fecha;
  }
  return restante < ttl ? 'fecha-em-breve' : null;
}

export type LinhaHorario = { dia: string; valor: string; hoje: boolean };

function textoIntervalo(i: Intervalo | null): string {
  if (!i) return 'Fechado';
  if (eh24h(i)) return '24 horas';
  return `${formatarHora(i.abre)} às ${formatarHora(i.fecha)}`;
}

/**
 * Horários da semana (detalhe-ponto.md 5.6, D22): três linhas, com a de hoje
 * (em São Paulo) marcada. "24 horas" para 00:00–23:59; dia `null` = "Fechado".
 */
export function horariosDaSemana(horario: HorarioSemana, agora: Date): LinhaHorario[] {
  const { dia } = relogioSP(agora);
  return [
    { dia: 'Segunda a sexta', valor: textoIntervalo(horario.segunda_a_sexta), hoje: dia >= 1 && dia <= 5 },
    { dia: 'Sábado', valor: textoIntervalo(horario.sabado), hoje: dia === 6 },
    { dia: 'Domingo', valor: textoIntervalo(horario.domingo), hoje: dia === 0 },
  ];
}
