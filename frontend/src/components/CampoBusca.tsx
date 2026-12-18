import type { KeyboardEvent, Ref } from 'react';
import { IconeBuscar, IconeLimpar } from './IconesTela';

type Props = {
  id: string;
  rotulo: string;
  /** D18: rótulo visível ou só para leitor de tela (padrão). */
  rotuloVisivel?: boolean;
  valor: string;
  aoMudar: (valor: string) => void;
  aoLimpar: () => void;
  aoConfirmar: () => void;
  inputRef?: Ref<HTMLInputElement>;
};

/**
 * Campo de busca por cidade, bairro ou local (design system 4.8).
 * Sem autofocus, sem sugestão do navegador e sem localização do aparelho.
 * O texto fica só no estado da tela.
 */
export function CampoBusca({ id, rotulo, rotuloVisivel = false, valor, aoMudar, aoLimpar, aoConfirmar, inputRef }: Props) {
  function teclas(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Escape' && valor) {
      e.preventDefault();
      aoLimpar();
    }
  }

  return (
    <search>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          aoConfirmar();
        }}
      >
        <label htmlFor={id} className={rotuloVisivel ? 'mb-1 block text-corpo font-bold text-tinta' : 'sr-only'}>
          {rotulo}
        </label>
        {/* Foco colado na borda (pedido da usuária): a borda de 2 px vira #411942
            e um contorno de 1 px sem afastamento completa 3 px. O contorno fica
            por fora, então a altura não muda; ele também aparece em modo de alto
            contraste do Windows. 14.56:1 sobre o branco do campo e 11.60:1 sobre
            o fundo #F2E2E0. Só este campo; os demais mantêm o anel afastado. */}
        <div
          data-testid="campo-busca-moldura"
          className="flex min-h-12 items-center rounded-[0.875rem] border-2 border-borda-campo bg-white pl-4 has-[input:focus-visible]:border-foco has-[input:focus-visible]:outline-1 has-[input:focus-visible]:outline-offset-0 has-[input:focus-visible]:outline-foco has-[input:focus-visible]:outline-solid"
        >
          <IconeBuscar tamanho={24} className="shrink-0 text-icone" />
          <input
            ref={inputRef}
            id={id}
            type="search"
            value={valor}
            onChange={(e) => aoMudar(e.target.value)}
            onKeyDown={teclas}
            placeholder={rotulo}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
            className="min-w-0 flex-1 bg-transparent py-2 pr-2 pl-3 text-corpo text-tinta outline-none placeholder:text-placeholder placeholder:italic [&::-webkit-search-cancel-button]:appearance-none"
          />
          {valor && (
            <button
              type="button"
              aria-label="Limpar busca"
              onClick={aoLimpar}
              className="foco mr-0.5 flex size-toque shrink-0 items-center justify-center rounded-full text-icone transition-colors duration-150 hover:bg-superficie motion-reduce:transition-none"
            >
              <IconeLimpar tamanho={24} />
            </button>
          )}
        </div>
      </form>
    </search>
  );
}
