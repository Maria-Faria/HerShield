import { useParams } from 'react-router';
import { AvisoSaude } from '../../components/AvisoSaude';
import { BlocoTitulo } from '../../components/BlocoTitulo';
import { LinkVoltar } from '../../components/LinkVoltar';
import { ARTIGOS } from '../../dados/artigos';
import cuidados from '../../data/cuidados-publico.json';
import { useModoDiscreto } from '../../discreto/useModoDiscreto';
import { ROTAS } from '../../rotas';
import { EmConstrucao } from '../EmConstrucao';
import informacao from '../../assets/cuidados/informacao.svg';
import lampada from '../../assets/cuidados/lampada.svg';

/**
 * Página de um artigo de /cuidados (/cuidados/01 a /cuidados/10).
 * Visual: Screens/Answers.png. Mostra o cartão do catálogo exatamente como
 * está (skill conteudo-saude-seguro): descrição, passo a passo, dicas,
 * alertas (sempre visíveis) e fontes. O título passa pelo
 * dicionário do modo discreto; no discreto, o corpo usa a versão com os termos
 * explícitos trocados (scripts/trocas-discretas.mjs, pedido da usuária em 18/12).
 * Sem ícone no título (pedido da usuária, 18/12). A aba mostra só "Cuidados".
 *
 * Fora do design, encaixados no estilo dele: a descrição (abaixo do título),
 * o aviso de limite com o SAMU 192 (logo abaixo, visível sem rolar) e a
 * caixa de fontes aberta por padrão (é a caixa com a seta no fim da arte).
 */
type Cartao = (typeof cuidados)[number];

const IMG = 'h-9 w-9 shrink-0';

export function Artigo() {
  const { id } = useParams();
  const { t, discreto } = useModoDiscreto();
  const artigo = ARTIGOS.find((a) => a.id === id);
  const cartao: Cartao | undefined = cuidados.find((c) => c.id === id);
  if (!artigo || !cartao) {
    return <EmConstrucao titulo={{ neutro: 'Página não encontrada' }} tituloDocumento="Página não encontrada" />;
  }

  const titulo = artigo.chaveTitulo ? t(artigo.chaveTitulo) : artigo.titulo;
  // Modo discreto: o corpo vem da versão gerada com a tabela de scripts/trocas-discretas.mjs.
  const corpo = discreto ? cartao.discreto : cartao;

  return (
    <div className="mt-2 flex flex-col pb-8">
      <LinkVoltar to={ROTAS.cuidados} />

      <div className="mt-3">
        <BlocoTitulo
          id="titulo-artigo"
          tituloDocumento="Cuidados"
          alinhamento="esquerda"
          classeBloco="px-5 py-1 min-[400px]:px-9"
          classeTitulo="text-[34px] leading-[40px] font-extrabold"
        >
          {titulo}
        </BlocoTitulo>
      </div>

      <p className="mt-3 px-1 text-[18px] leading-6 text-tinta">{corpo.descricao}</p>

      <AvisoSaude />

      <section aria-labelledby="passo-a-passo" className="mt-5">
        <h2 id="passo-a-passo" className="text-[24px] font-extrabold leading-7 text-tinta">
          Passo a passo
        </h2>
        <ol className="mt-3 flex flex-col gap-4">
          {corpo.orientacoes_praticas.map((passo, i) => (
            <li key={i} className="flex items-start gap-3 text-[18px] leading-6 text-tinta">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-lilas-100 text-[20px] font-extrabold"
              >
                {i + 1}
              </span>
              <span className="pt-1.5">{passo}</span>
            </li>
          ))}
        </ol>
      </section>

      {corpo.dicas_adicionais.length > 0 && (
        <section aria-label="Dicas" className="mt-6 rounded-[16px] bg-lilas-100 px-4 py-4">
          <img src={lampada} alt="" aria-hidden="true" className={IMG} />
          <ul className="mt-2 flex flex-col gap-2 text-[16px] leading-[22px] text-tinta">
            {corpo.dicas_adicionais.map((dica, i) => (
              <li key={i}>{dica}</li>
            ))}
          </ul>
        </section>
      )}

      {corpo.alertas.length > 0 && (
        <section aria-label="Alertas" className="mt-4 flex flex-col gap-3">
          {corpo.alertas.map((alerta, i) => (
            <p key={i} className="flex items-start gap-3 rounded-[16px] bg-[#FDE4E4] px-4 py-4 text-[16px] leading-[22px] text-tinta">
              <img src={informacao} alt="" aria-hidden="true" className="h-8 w-8 shrink-0" />
              <span>{alerta}</span>
            </p>
          ))}
        </section>
      )}

      <details open className="group mt-6 rounded-[16px] border-[1.5px] border-[#C6A3D5] bg-white">
        <summary className="foco flex min-h-12 cursor-pointer list-none items-center justify-between rounded-[16px] px-4 text-[18px] font-bold text-tinta [&::-webkit-details-marker]:hidden">
          Fontes
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none"
          >
            <path d="M5 9L12 16L19 9" />
          </svg>
        </summary>
        <ul className="flex flex-col gap-3 px-4 pb-4 text-[16px] leading-[22px] text-tinta">
          {cartao.fontes.map((f) => (
            <li key={f.url}>
              <span className="font-bold">{f.instituicao}</span>:{' '}
              <a href={f.url} target="_blank" rel="noopener noreferrer" className="foco rounded text-[#79218F] underline underline-offset-2">
                {f.titulo}
                {' '}
                <span className="sr-only">(abre em nova aba)</span>
              </a>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
