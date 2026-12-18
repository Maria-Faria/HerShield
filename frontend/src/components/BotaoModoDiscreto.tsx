import { useModoDiscreto } from '../discreto/useModoDiscreto';
import { Icone } from './Icone';

/**
 * Mostra a AÇÃO, não o estado:
 * modo normal → olho riscado + "Modo discreto"; modo discreto → olho aberto + "Modo normal".
 * Troca na hora, sem recarregar e sem confirmação; o foco fica no botão.
 * D5 (decidido pela usuária em 17/12): sem aria-pressed; a troca é anunciada
 * numa região aria-live (ANUNCIO_TROCA_MODO em src/discreto/decisoes.ts).
 */
export function BotaoModoDiscreto() {
  const { alternar, t, icone } = useModoDiscreto();

  return (
    <button
      type="button"
      onClick={alternar}
      className="foco inline-flex min-h-toque items-center gap-2 rounded-full px-3 text-cabecalho text-tinta transition-colors duration-150 hover:bg-lilas-100 active:bg-lilas-200 motion-reduce:transition-none"
    >
      <Icone src={icone('icone.botao-modo')} tamanho={24} className="shrink-0" />
      <span className="whitespace-nowrap">{t('cabecalho.botao')}</span>
    </button>
  );
}
