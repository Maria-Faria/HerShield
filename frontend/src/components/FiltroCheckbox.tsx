import { IconeVisto } from './IconesTela';

type Props = { rotulo: string; marcado: boolean; aoMudar: (marcado: boolean) => void };

/** Checkbox real dentro do <label>; a linha inteira é o alvo (design system 4.9). */
export function FiltroCheckbox({ rotulo, marcado, aoMudar }: Props) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl bg-lilas-50 px-4 py-3 has-[input:focus-visible]:outline-[3px] has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-foco has-[input:focus-visible]:outline-solid">
      <span className="relative flex size-6 shrink-0">
        <input
          type="checkbox"
          checked={marcado}
          onChange={(e) => aoMudar(e.target.checked)}
          className="peer size-6 cursor-pointer appearance-none rounded-[5px] border-[2.5px] border-roxo-700 bg-white checked:bg-roxo-700 focus:outline-none"
        />
        <IconeVisto
          tamanho={24}
          className="pointer-events-none absolute inset-0 hidden text-white peer-checked:block"
        />
      </span>
      <span className="text-botao font-medium text-tinta">{rotulo}</span>
    </label>
  );
}
