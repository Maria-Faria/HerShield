import type { PontoApoio } from '../dados/pontos';
import { estadoOrigem } from '../rotas';
import { BadgeStatus } from './BadgeStatus';
import { LinkPrimario } from './Botoes';
import { IconeRelogio } from './IconesTela';
import { PinoLocalizacao } from './PinoLocalizacao';

type Props = {
  ponto: PontoApoio;
  linhaEndereco: string;
  horario: { destaque: string; detalhe: string };
  motivo: string | null;
  rotuloKits: string;
  hrefDetalhes: string;
  aoVerDetalhes?: () => void;
};

/**
 * Cartão de um ponto de apoio (design system 4.10). O cartão não é clicável:
 * a única ação é "Ver detalhes", com o nome do ponto no nome acessível.
 */
export function CartaoPonto({ ponto, linhaEndereco, horario, motivo, rotuloKits, hrefDetalhes, aoVerDetalhes }: Props) {
  const idTitulo = `ponto-${ponto.id}`;
  const k = ponto.kitsDisponiveis;
  const variante = k === null ? 'nao_informado' : k > 0 ? 'disponivel' : 'indisponivel';

  return (
    <article
      aria-labelledby={idTitulo}
      className="flex flex-col gap-3 rounded-cartao border-2 border-borda-cartao bg-white p-4"
    >
      <div className="flex gap-3">
        <span className="pt-0.5">
          <PinoLocalizacao tamanho={24} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1 text-corpo text-tinta">
          <h3 id={idTitulo} className="text-rotulo-menu text-tinta">
            {ponto.nome}
          </h3>
          <p>{linhaEndereco}</p>
          <p className="flex items-start gap-1.5">
            <IconeRelogio tamanho={20} className="mt-0.5 shrink-0 text-icone" />
            <span>
              <strong className="font-bold">{horario.destaque}</strong>{' '}
              <span className="whitespace-nowrap">· {horario.detalhe}</span>
            </span>
          </p>
          {motivo && <p className="text-tinta-suave">{motivo}</p>}
          <div className="mt-1 flex">
            <BadgeStatus variante={variante}>{rotuloKits}</BadgeStatus>
          </div>
        </div>
      </div>
      <LinkPrimario to={hrefDetalhes} state={estadoOrigem('kits')} onClick={aoVerDetalhes}>
        Ver detalhes<span className="sr-only">: {ponto.nome}</span>
      </LinkPrimario>
    </article>
  );
}
