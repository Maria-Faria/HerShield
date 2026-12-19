import type { SituacaoHorario } from '../../pages/kits/horario';
import { PinoLocalizacao } from '../PinoLocalizacao';

type Props = {
  id: string;
  nome: string;
  /** "{bairro}, {cidade}" (D11 + D19). Nunca rua inventada nem distância. */
  localizacao: string;
  horario: Pick<SituacaoHorario, 'destaque' | 'detalhe'>;
};

/**
 * Resumo do ponto (design system 4.14), com as medidas de
 * Screens/Support Place details.png: bloco de 96 px, fundo lilás, pino à
 * esquerda, nome em 20 px e as duas linhas de baixo em 17 px.
 */
export function ResumoPonto({ id, nome, localizacao, horario }: Props) {
  return (
    <section aria-labelledby={id} className="flex gap-4 rounded-bloco bg-lilas-50 px-4 py-3">
      <PinoLocalizacao tamanho={24} />
      <div className="min-w-0 flex-1 text-[1.0625rem] leading-6 text-tinta">
        <h2 id={id} className="text-rotulo-menu break-words">
          {nome}
        </h2>
        <p>{localizacao}</p>
        {/* D12: o estado em negrito e o próximo horário em peso normal. */}
        <p>
          <strong className={`font-bold ${horario.destaque === 'Fechado agora' ? 'text-perigo' : ''}`}>{horario.destaque}</strong>{' '}
          <span className="whitespace-nowrap">· {horario.detalhe}</span>
        </p>
      </div>
    </section>
  );
}
