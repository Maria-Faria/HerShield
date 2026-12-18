import type { PontoApoio } from '../../dados/pontos';
import { useModoDiscreto } from '../../discreto/useModoDiscreto';
import { rotuloKits } from '../../pages/kits/busca';
import { BadgeStatus } from '../BadgeStatus';
import { IconeStatusIndisponivel } from '../IconesTela';

/**
 * "Kits neste ponto" (D20) + cartão do produto (design system 4.15).
 * Quadro de 92 x 92 px com o ícone do produto e, à direita, a descrição do kit
 * em cima e a quantidade embaixo (pedido da usuária em 17/12):
 *
 * - com kits: "Kit com 4 absorventes" (discreto: "Kit com 4 itens") + badge verde;
 * - 0 kits: "Indisponível" + "0 kits disponíveis" em vermelho (token perigo),
 *   com o ícone de indisponível: o estado nunca depende só da cor;
 * - não informado (null): só o badge cinza "Kits: não informado", sem vermelho.
 *
 * O ícone do produto é decorativo e troca pelo modo discreto (absorvente → caixa).
 */
export function CartaoProduto({ id, kits }: { id: string; kits: PontoApoio['kitsDisponiveis'] }) {
  const { icone, t } = useModoDiscreto();
  const Icone = icone('icone.produto-reserva');

  let conteudo;
  if (kits === null) {
    conteudo = <BadgeStatus variante="nao_informado">{rotuloKits(kits)}</BadgeStatus>;
  } else if (kits > 0) {
    conteudo = (
      <>
        <p data-kit="descricao" className="text-lg font-bold text-tinta">
          {t('ponto.kit.conteudo')}
        </p>
        <BadgeStatus variante="disponivel">{rotuloKits(kits)}</BadgeStatus>
      </>
    );
  } else {
    conteudo = (
      <>
        <p data-kit="descricao" className="text-lg font-bold text-tinta">
          Indisponível
        </p>
        <p data-status="indisponivel" className="flex items-center gap-1.5 text-corpo font-bold text-perigo">
          <IconeStatusIndisponivel tamanho={20} className="shrink-0" />
          <span>0 kits disponíveis</span>
        </p>
      </>
    );
  }

  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="text-2xl font-bold text-tinta">
        Kits neste ponto
      </h2>
      <div className="mt-3 flex min-h-23 rounded-cartao bg-superficie">
        <span className="flex w-23 shrink-0 items-center justify-center rounded-cartao bg-lilas-200 text-icone">
          <Icone tamanho={56} />
        </span>
        {/* Descrição em cima; a quantidade fica embaixo (12 px da borda), como no layout. */}
        <div className="flex min-w-0 flex-1 flex-col justify-end gap-2 px-4 py-3">{conteudo}</div>
      </div>
    </section>
  );
}
