import type { Ref } from 'react';
import { TTL_RESERVA_MIN } from '../../config/reserva';
import { IconeRelogio, IconeStatusIndisponivel, IconeStatusNaoInformado } from '../IconesTela';

export type MotivoSemReserva =
  | { tipo: 'fechado'; detalhe: string; previsto: boolean }
  /** Decisão da usuária (18/12): menos de TTL_RESERVA_MIN minutos para fechar. `detalhe` = "fecha às 19h". */
  | { tipo: 'fecha-em-breve'; detalhe: string }
  | { tipo: 'sem-kits' }
  | { tipo: 'nao-informado' };

/** Textos do aviso (detalhe-ponto.md §3). A primeira parte vai em negrito. */
export function textoAviso(motivo: MotivoSemReserva): { destaque: string; resto: string } {
  switch (motivo.tipo) {
    case 'fechado':
      return motivo.previsto
        ? { destaque: 'Fechado agora', resto: ` · ${motivo.detalhe}. A reserva fica disponível quando o ponto abrir.` }
        : { destaque: 'Fechado agora', resto: ` · ${motivo.detalhe}. Não é possível reservar neste ponto agora.` };
    case 'fecha-em-breve':
      return {
        destaque: 'Fecha em breve',
        resto: ` · ${motivo.detalhe}. A reserva vale ${TTL_RESERVA_MIN} minutos e terminaria com o ponto fechado. Escolha outro ponto ou volte quando ele abrir de novo.`,
      };
    case 'sem-kits':
      return { destaque: 'Sem kits agora.', resto: ' Escolha outro ponto ou volte mais tarde.' };
    case 'nao-informado':
      return { destaque: 'Este ponto não informou os kits.', resto: ' Escolha outro ponto ou volte mais tarde.' };
  }
}

/**
 * Aviso de reserva indisponível (design system 4.18). Entra NO LUGAR de
 * "Como retirar" + validade + "Reservar 1 kit": nada de botão desabilitado.
 * tabIndex -1 só para receber o foco quando o botão some com o foco nele.
 */
export function AvisoReserva({ motivo, ref }: { motivo: MotivoSemReserva; ref?: Ref<HTMLDivElement> }) {
  const { destaque, resto } = textoAviso(motivo);
  const icone =
    motivo.tipo === 'fechado' || motivo.tipo === 'fecha-em-breve' ? (
      <IconeRelogio tamanho={24} className="mt-0.5 shrink-0 text-icone" />
    ) : motivo.tipo === 'sem-kits' ? (
      <IconeStatusIndisponivel tamanho={24} className="mt-0.5 shrink-0 text-indisponivel-texto" />
    ) : (
      <IconeStatusNaoInformado tamanho={24} className="mt-0.5 shrink-0 text-nao-informado-texto" />
    );

  return (
    <div
      ref={ref}
      id="aviso-reserva"
      tabIndex={-1}
      data-motivo={motivo.tipo}
      className="foco flex items-start gap-3 rounded-xl bg-superficie p-4 text-lg text-tinta"
    >
      {icone}
      <p>
        <strong className={`font-bold ${destaque === 'Fechado agora' ? 'text-perigo' : ''}`}>{destaque}</strong>
        {resto}
      </p>
    </div>
  );
}
