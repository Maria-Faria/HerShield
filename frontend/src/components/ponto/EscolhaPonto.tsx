import type { Ref } from 'react';
import { BotaoSecundario } from '../BotaoSecundario';
import { BotaoTexto } from '../Botoes';
import { IconeStatusDisponivel } from '../IconesTela';
import { PinoLocalizacao } from '../PinoLocalizacao';

type Props = {
  escolhido: boolean;
  /** Nome do ponto escolhido antes, quando é outro. */
  outroEscolhido?: string;
  aoEscolher: () => void;
  aoLimpar: () => void;
  refEscolher?: Ref<HTMLButtonElement>;
  refLimpar?: Ref<HTMLButtonElement>;
};

/**
 * Escolha do ponto (design system 4.19, D17 e D23). Ação explícita: abrir a
 * tela não escolhe nada. Sem aria-pressed: o estado aparece como texto.
 */
export function EscolhaPonto({ escolhido, outroEscolhido, aoEscolher, aoLimpar, refEscolher, refLimpar }: Props) {
  if (escolhido) {
    return (
      <div className="flex flex-col items-center gap-1">
        <p className="flex items-center gap-2 text-lg font-bold text-tinta">
          <IconeStatusDisponivel tamanho={24} className="shrink-0 text-disponivel-texto" />
          <span>Este é o seu ponto escolhido</span>
        </p>
        <BotaoTexto ref={refLimpar} onClick={aoLimpar}>
          Limpar escolha
        </BotaoTexto>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center gap-2">
      <BotaoSecundario ref={refEscolher} onClick={aoEscolher} icone={<PinoLocalizacao tamanho={24} />}>
        Escolher este ponto
      </BotaoSecundario>
      {outroEscolhido && <p className="text-corpo text-tinta-suave">Seu ponto agora: {outroEscolhido}</p>}
    </div>
  );
}
