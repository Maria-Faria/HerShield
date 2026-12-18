import { useLayoutEffect, useRef, type KeyboardEvent } from 'react';
import { BotaoPrimario } from './Botoes';

type Props = {
  /** Prefixo dos ids do título e do texto (aria-labelledby / aria-describedby). */
  id: string;
  titulo: string;
  texto: string;
  /** Opção segura: recebe o foco ao abrir e é o que Esc faz. */
  rotuloManter: string;
  rotuloConfirmar: string;
  aoManter: () => void;
  aoConfirmar: () => void;
};

const CLASSE_SECUNDARIO =
  'foco flex min-h-toque w-full items-center justify-center rounded-xl border-2 border-borda-secundario bg-white px-4 py-2 text-center text-botao text-tinta transition-colors duration-150 hover:bg-superficie active:bg-lilas-100 motion-reduce:transition-none';

/**
 * Diálogo de confirmação (D26, decidida pela usuária em 17/12). Montado só
 * enquanto está aberto: o pai decide quando abrir e para onde o foco volta.
 *
 * - `<dialog>` nativo com `showModal()`: o resto da página fica inerte e o
 *   fundo escurece. Sem `showModal` (jsdom), abre com o atributo `open`.
 * - role="alertdialog", aria-modal, aria-labelledby e aria-describedby.
 * - Foco inicial na opção segura; Tab e Shift+Tab ficam presos entre os botões;
 *   Esc equivale a "manter".
 */
export function DialogoConfirmacao({ id, titulo, texto, rotuloManter, rotuloConfirmar, aoManter, aoConfirmar }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const manterRef = useRef<HTMLButtonElement>(null);

  // Layout effect: fecha o modal nativo antes de o nó sair do DOM.
  useLayoutEffect(() => {
    const dialogo = ref.current!;
    if (typeof dialogo.showModal === 'function') {
      if (!dialogo.open) dialogo.showModal();
    } else {
      dialogo.setAttribute('open', '');
    }
    manterRef.current?.focus();
    return () => {
      if (dialogo.open && typeof dialogo.close === 'function') dialogo.close();
    };
  }, []);

  function aoTeclar(e: KeyboardEvent<HTMLDialogElement>) {
    if (e.key === 'Escape') {
      e.preventDefault();
      aoManter();
      return;
    }
    if (e.key !== 'Tab') return;
    const botoes = Array.from(ref.current!.querySelectorAll<HTMLButtonElement>('button:not([disabled])'));
    const primeiro = botoes[0];
    const ultimo = botoes[botoes.length - 1];
    if (!primeiro || !ultimo) return;
    if (e.shiftKey && document.activeElement === primeiro) {
      e.preventDefault();
      ultimo.focus();
    } else if (!e.shiftKey && document.activeElement === ultimo) {
      e.preventDefault();
      primeiro.focus();
    }
  }

  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={`${id}-titulo`}
      aria-describedby={`${id}-texto`}
      onKeyDown={aoTeclar}
      // Esc nativo do navegador (evento cancel): mesmo efeito de "manter".
      onCancel={(e) => {
        e.preventDefault();
        aoManter();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-bloco border border-borda-cartao bg-white p-6 text-tinta backdrop:bg-tinta/60"
    >
      <h2 id={`${id}-titulo`} className="text-rotulo-menu">
        {titulo}
      </h2>
      <p id={`${id}-texto`} className="mt-3 text-corpo">
        {texto}
      </p>
      <div className="mt-6 flex flex-col gap-3">
        <BotaoPrimario ref={manterRef} onClick={aoManter}>
          {rotuloManter}
        </BotaoPrimario>
        <button type="button" onClick={aoConfirmar} className={CLASSE_SECUNDARIO}>
          {rotuloConfirmar}
        </button>
      </div>
    </dialog>
  );
}
