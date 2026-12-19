import { useEffect, useId, useRef, useState, type KeyboardEvent, type Ref } from 'react';
import type { PontoApoio } from '../../dados/pontos';
import { D11_LINHA_ENDERECO } from '../kits/decisoes';
import localizacao from '../../assets/relato/localizacao.svg';

/**
 * Campo "Escolher ponto de apoio" do relato (Screens/complaining.png): a seta
 * abre ali mesmo a lista de todos os pontos (nome e bairro); escolher fecha a
 * lista e preenche o campo (decisão da usuária, 18/12).
 *
 * Padrão botão + listbox (WAI-ARIA APG): o botão tem aria-haspopup="listbox"
 * e aria-expanded; aberta, a lista recebe o foco e usa aria-activedescendant.
 * Teclado: Enter, Espaço ou seta para baixo abrem; setas, Home e End movem;
 * Enter ou Espaço escolhem; Esc ou Tab fecham sem mudar a escolha.
 */
type Props = {
  pontos: readonly PontoApoio[];
  valor: PontoApoio | undefined;
  aoEscolher: (p: PontoApoio) => void;
  idRotulo: string;
  invalido?: boolean;
  idErro?: string;
  botaoRef?: Ref<HTMLButtonElement>;
};

export function SeletorPonto({ pontos, valor, aoEscolher, idRotulo, invalido, idErro, botaoRef }: Props) {
  const base = useId();
  const idLista = `${base}-lista`;
  const idValor = `${base}-valor`;
  const idOpcao = (i: number) => `${base}-op-${i}`;
  const [aberta, setAberta] = useState(false);
  const [ativa, setAtiva] = useState(0);
  const listaRef = useRef<HTMLUListElement>(null);
  const botaoInterno = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!aberta) return;
    listaRef.current?.focus();
    document.getElementById(idOpcao(ativa))?.scrollIntoView?.({ block: 'nearest' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberta, ativa]);

  function abrir() {
    const i = valor ? pontos.findIndex((p) => p.id === valor.id) : 0;
    setAtiva(Math.max(0, i));
    setAberta(true);
  }

  function fechar(devolverFoco: boolean) {
    setAberta(false);
    if (devolverFoco) botaoInterno.current?.focus();
  }

  function escolher(i: number) {
    aoEscolher(pontos[i]);
    fechar(true);
  }

  function teclaBotao(e: KeyboardEvent) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      abrir();
    }
  }

  function teclaLista(e: KeyboardEvent) {
    const ultimo = pontos.length - 1;
    const mover: Record<string, () => number> = {
      ArrowDown: () => Math.min(ultimo, ativa + 1),
      ArrowUp: () => Math.max(0, ativa - 1),
      Home: () => 0,
      End: () => ultimo,
    };
    if (mover[e.key]) {
      e.preventDefault();
      setAtiva(mover[e.key]());
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      escolher(ativa);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      fechar(true);
    } else if (e.key === 'Tab') {
      fechar(false);
    }
  }

  return (
    <div className="relative mt-3">
      <button
        ref={(el) => {
          botaoInterno.current = el;
          if (typeof botaoRef === 'function') botaoRef(el);
          else if (botaoRef) (botaoRef as { current: HTMLButtonElement | null }).current = el;
        }}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={aberta}
        aria-controls={aberta ? idLista : undefined}
        aria-labelledby={`${idRotulo} ${idValor}`}
        aria-invalid={invalido || undefined}
        aria-describedby={invalido ? idErro : undefined}
        onClick={() => (aberta ? fechar(true) : abrir())}
        onKeyDown={teclaBotao}
        className="foco flex min-h-14 w-full items-center justify-center gap-3 rounded-[16px] border-[1.5px] border-[#A65BC0] bg-white px-4 py-2 text-[18px] font-bold text-tinta aria-[invalid=true]:border-[#8A1C1C]"
      >
        <img src={localizacao} alt="" aria-hidden="true" className="h-8 w-8 shrink-0" />
        <span id={idValor} className="min-w-0 flex-1 text-center">
          {valor ? valor.nome : 'Escolher ponto de apoio'}
        </span>
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`shrink-0 transition-transform motion-reduce:transition-none ${aberta ? 'rotate-180' : ''}`}>
          <path d="M5 9L12 16L19 9" />
        </svg>
      </button>

      {aberta && (
        <ul
          ref={listaRef}
          id={idLista}
          role="listbox"
          tabIndex={-1}
          aria-labelledby={idRotulo}
          aria-activedescendant={idOpcao(ativa)}
          onKeyDown={teclaLista}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setAberta(false);
          }}
          className="foco mt-2 max-h-80 overflow-y-auto rounded-[16px] border-[1.5px] border-[#A65BC0] bg-white py-1"
        >
          {pontos.map((p, i) => (
            <li
              key={p.id}
              id={idOpcao(i)}
              role="option"
              aria-selected={valor?.id === p.id}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => escolher(i)}
              className={`flex min-h-12 cursor-pointer flex-col justify-center px-4 py-2 text-tinta ${
                i === ativa ? 'bg-lilas-100 outline-2 -outline-offset-2 outline-[#411942]' : ''
              }`}
            >
              <span className="text-[16px] font-bold leading-5">{p.nome}</span>
              <span className="text-[14px] leading-5">{D11_LINHA_ENDERECO(p.bairro)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
