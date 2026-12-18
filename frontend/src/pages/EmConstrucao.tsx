import { Link } from 'react-router';
import { TituloTela } from '../components/TituloTela';
import { useModoDiscreto } from '../discreto/useModoDiscreto';
import type { ChaveTermo } from '../discreto/termos';
import { ROTAS } from '../rotas';

type Props = {
  /** Título visível: chave do dicionário (se puder ser explícito) ou texto já neutro. */
  titulo: { chave: ChaveTermo } | { neutro: string };
  /** Texto de document.title, neutro nos dois modos. */
  tituloDocumento: string;
};

/** Tela provisória para as rotas que ainda não foram implementadas. */
export function EmConstrucao({ titulo, tituloDocumento }: Props) {
  const { t } = useModoDiscreto();
  const texto = 'chave' in titulo ? t(titulo.chave) : titulo.neutro;

  return (
    <div className="mt-6 flex flex-col gap-6">
      <TituloTela tituloDocumento={tituloDocumento} className="text-titulo-tela text-tinta">
        {texto}
      </TituloTela>
      <p className="text-corpo">Esta tela ainda está em construção.</p>
      <Link
        to={ROTAS.inicio}
        className="foco inline-flex min-h-toque items-center self-start rounded-lg text-botao text-tinta underline underline-offset-4"
      >
        Voltar ao início
      </Link>
    </div>
  );
}
