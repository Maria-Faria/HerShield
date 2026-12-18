import { LinkPrimario } from './Botoes';
import { IconeStatusIndisponivel } from './IconesTela';

type Props = {
  id: string;
  titulo: string;
  texto: string;
  canal: { titulo: string; texto: string; botao: string };
  hrefBotao: string;
};

/** Aviso "nenhum ponto serve" com o canal de apoio simulado (design system 4.13, D15). */
export function AvisoSemOpcao({ id, titulo, texto, canal, hrefBotao }: Props) {
  return (
    <section
      aria-labelledby={id}
      className="flex flex-col gap-3 rounded-cartao border-2 border-borda-cartao bg-superficie p-4 text-corpo text-tinta"
    >
      <h2 id={id} tabIndex={-1} className="flex items-start gap-2 text-botao focus:outline-hidden">
        <IconeStatusIndisponivel tamanho={24} className="shrink-0 text-indisponivel-texto" />
        <span>{titulo}</span>
      </h2>
      <p>{texto}</p>
      <h3 className="mt-2 text-botao">{canal.titulo}</h3>
      <p>{canal.texto}</p>
      <LinkPrimario to={hrefBotao}>{canal.botao}</LinkPrimario>
    </section>
  );
}
