import type { ReactNode } from 'react';
import { useParams } from 'react-router';
import { AvisoSaude } from '../../components/AvisoSaude';
import { BlocoTitulo } from '../../components/BlocoTitulo';
import { LinkVoltar } from '../../components/LinkVoltar';
import sintomas from '../../data/sintomas-publico.json';
import { SINAIS_ALERTA, SINTOMAS } from '../../dados/sintomas';
import { useModoDiscreto } from '../../discreto/useModoDiscreto';
import { ROTAS } from '../../rotas';
import { EmConstrucao } from '../EmConstrucao';
import informacao from '../../assets/cuidados/informacao.svg';
import lampada from '../../assets/cuidados/lampada.svg';

/**
 * Cartão de sintoma (/saude/01 a /saude/10). Visual: Screens/symptoms-article.png.
 * Texto exatamente como no catálogo (no discreto, a versão da tabela
 * scripts/trocas-discretas.mjs).
 *
 * Os três níveis são seções fixas de leitura, cada uma com rótulo em texto e
 * marcador (não só cor): Urgência (caixa rosa, "Quando é emergência?"),
 * Autocuidado (caixa lilás, "O que pode ajudar?") e Atenção ("Quando procurar
 * atendimento?"). O app não escolhe o nível: nada de pergunta, pontuação ou
 * triagem (skill conteudo-saude-seguro).
 *
 * Fora da arte, encaixados no estilo dela: os rótulos dos níveis, o link do
 * SAMU 192 na caixa de emergência, a caixa "Fontes" (mesmo estilo de
 * "Possíveis causas", aberta) e o aviso de limite fixo no pé da tela, como na
 * lista de sintomas.
 */
const TODOS = [...SINTOMAS, SINAIS_ALERTA];

/** Rótulo do nível em texto + marcador. */
function RotuloNivel({ marcador, children }: { marcador: string; children: ReactNode }) {
  return (
    <span className="mb-0.5 flex items-center gap-1.5 text-[14px] font-bold uppercase leading-5 tracking-wide text-tinta">
      <span aria-hidden="true" className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-current text-[12px] leading-none">
        {marcador}
      </span>
      {children}
    </span>
  );
}

function Seta() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="absolute right-4 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none">
      <path d="M5 9L12 16L19 9" />
    </svg>
  );
}

const CAIXA_ABRIR = 'group mt-4 rounded-[16px] border-[1.5px] border-[#A65BC0] bg-white';
const RESUMO_ABRIR =
  'foco relative flex min-h-12 cursor-pointer list-none items-center justify-center rounded-[16px] px-12 text-[20px] font-bold text-tinta [&::-webkit-details-marker]:hidden';

export function Sintoma() {
  const { id } = useParams();
  const { t, discreto } = useModoDiscreto();
  const item = TODOS.find((s) => s.id === id);
  const cartao = sintomas.find((c) => c.id === id);
  if (!item || !cartao) {
    return <EmConstrucao titulo={{ neutro: 'Página não encontrada' }} tituloDocumento="Página não encontrada" />;
  }
  const corpo = discreto ? cartao.discreto : cartao;

  return (
    <div className="mt-2 flex flex-col">
      <LinkVoltar to={ROTAS.saude} />

      <div className="mt-3">
        <BlocoTitulo
          id="titulo-sintoma"
          tituloDocumento="Saúde"
          classeBloco="px-5 py-5"
          classeTitulo="text-[34px] leading-[40px] font-extrabold"
        >
          {item.chaveTitulo ? t(item.chaveTitulo) : item.titulo}
        </BlocoTitulo>
      </div>

      <section aria-labelledby="o-que-e" className="mt-3 text-tinta">
        <h2 id="o-que-e" className="text-[24px] font-extrabold leading-7">
          {/* "Dor nesses dias" (discreto do 01) é singular. */}
          {item.plural && !(discreto && item.chaveTitulo) ? 'O que são?' : 'O que é?'}
        </h2>
        <p className="text-[16px] leading-5">{corpo.o_que_e}</p>
      </section>

      <section aria-labelledby="nivel-urgencia" className="mt-4 flex gap-3 rounded-[16px] bg-[#FDE4E4] px-4 py-3 text-tinta">
        <img src={informacao} alt="" aria-hidden="true" className="mt-1 h-9 w-9 shrink-0" />
        <div>
          <RotuloNivel marcador="!">Urgência</RotuloNivel>
          <h2 id="nivel-urgencia" className="text-[20px] font-extrabold leading-6">
            Quando é emergência?
          </h2>
          <p className="text-[16px] leading-5">{corpo.urgencia}</p>
          <a
            href="tel:192"
            className="foco mt-2 inline-flex min-h-11 items-center rounded-lg font-bold text-[#8A1C1C] underline underline-offset-2"
          >
            Ligar para o SAMU 192
          </a>
        </div>
      </section>

      <details className={CAIXA_ABRIR}>
        <summary className={RESUMO_ABRIR}>
          Possíveis causas
          <Seta />
        </summary>
        <ul className="flex list-disc flex-col gap-2 px-4 pb-4 pl-9 text-[16px] leading-[22px] text-tinta">
          {corpo.possiveis_causas.map((c, i) => (
            <li key={i}>{c}</li>
          ))}
        </ul>
      </details>

      <section aria-labelledby="nivel-autocuidado" className="mt-4 flex gap-3 rounded-[16px] bg-lilas-100 px-4 py-3 text-tinta">
        <img src={lampada} alt="" aria-hidden="true" className="mt-1 h-9 w-9 shrink-0" />
        <div>
          <RotuloNivel marcador="✓">Autocuidado</RotuloNivel>
          <h2 id="nivel-autocuidado" className="text-[20px] font-extrabold leading-6">
            O que pode ajudar?
          </h2>
          <ul className="flex flex-col gap-1 text-[16px] leading-5">
            {corpo.o_que_fazer.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="nivel-atencao" className="mt-4 text-tinta">
        <RotuloNivel marcador="i">Atenção</RotuloNivel>
        <h2 id="nivel-atencao" className="text-[24px] font-extrabold leading-7">
          Quando procurar atendimento?
        </h2>
        <p className="text-[16px] leading-5">{corpo.quando_procurar_atendimento}</p>
      </section>

      <details open className={CAIXA_ABRIR}>
        <summary className={RESUMO_ABRIR}>
          Fontes
          <Seta />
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

      <AvisoSaude rodape />
    </div>
  );
}
