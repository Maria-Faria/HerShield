import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { AvisoSaude } from '../../components/AvisoSaude';
import { BlocoTitulo } from '../../components/BlocoTitulo';
import { LinkVoltar } from '../../components/LinkVoltar';
import { SINAIS_ALERTA, SINTOMAS, type Sintoma } from '../../dados/sintomas';
import { useModoDiscreto } from '../../discreto/useModoDiscreto';
import { rotaSintoma } from '../../rotas';
import informacao from '../../assets/cuidados/informacao.svg';

/**
 * Lista de sintomas (/saude). Visual: Screens/symptoms.png. Só leitura:
 * nenhuma pergunta, pontuação ou triagem (skill conteudo-saude-seguro).
 * A busca filtra só os títulos na memória; não vai para URL, rede nem armazenamento.
 */
const normalizar = (t: string) =>
  t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

function Seta() {
  return (
    <svg width="32" height="36" viewBox="0 0 32 36" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      <path d="M9 3L24 18L9 33" />
    </svg>
  );
}

export function Sintomas() {
  const { t } = useModoDiscreto();
  const [busca, setBusca] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const titulo = (s: Sintoma) => (s.chaveTitulo ? t(s.chaveTitulo) : s.titulo);
  const filtrados = SINTOMAS.filter((s) => normalizar(titulo(s)).includes(normalizar(busca)));

  return (
    <div className="mt-2 flex flex-col">
      <LinkVoltar to="/" />

      <div className="mt-3">
        <BlocoTitulo
          id="titulo-sintomas"
          tituloDocumento="Saúde"
          alinhamento="esquerda"
          classeBloco="px-5 py-1 min-[400px]:px-9"
          classeTitulo="text-[34px] leading-[40px] font-extrabold"
        >
          {t('saude.titulo')}
        </BlocoTitulo>
      </div>

      <div className="mt-5 flex h-12 w-full items-center gap-3 rounded-[16px] border-[1.5px] border-[#A65BC0] bg-white pl-3.5 pr-1 focus-within:border-[#411942] focus-within:outline-1 focus-within:outline-[#411942]">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 text-tinta">
          <circle cx="10.5" cy="10.5" r="7.5" />
          <path d="M16 16L21 21" />
        </svg>
        <input
          ref={inputRef}
          type="text"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar por sintoma"
          aria-label="Buscar por sintoma"
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent text-[16px] text-tinta outline-none placeholder:italic placeholder:text-[#6E676F]"
        />
        <button
          type="button"
          onClick={() => {
            setBusca('');
            inputRef.current?.focus();
          }}
          aria-label="Limpar busca"
          className="foco flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-tinta hover:bg-[#F4E6FA]"
        >
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
            <path d="M5 5L19 19" />
            <path d="M19 5L5 19" />
          </svg>
        </button>
      </div>

      <Link
        to={rotaSintoma(SINAIS_ALERTA.id)}
        className="foco mt-4 flex items-center gap-3 rounded-[16px] bg-[#FDE4E4] px-4 py-3 text-tinta"
      >
        <img src={informacao} alt="" aria-hidden="true" className="h-8 w-8 shrink-0" />
        <span className="flex flex-col">
          <span className="text-[20px] font-extrabold leading-6">{SINAIS_ALERTA.titulo}</span>
          <span className="text-[16px] leading-5">Quando procurar atendimento?</span>
        </span>
      </Link>

      <p role="status" className="sr-only">
        {busca ? `${filtrados.length} ${filtrados.length === 1 ? 'sintoma encontrado' : 'sintomas encontrados'}` : ''}
      </p>

      {filtrados.length > 0 ? (
        <ul className="mt-2 divide-y divide-[#DDCDE1]">
          {filtrados.map((s) => (
            <li key={s.id}>
              <Link
                to={rotaSintoma(s.id)}
                className="foco flex min-h-[68px] w-full items-center justify-between gap-4 py-3 pr-1 text-tinta hover:text-[#79218F]"
              >
                <span className="min-w-0 flex-1 text-[20px] font-extrabold leading-[22px] max-[359px]:text-[18px]">
                  {titulo(s)}
                </span>
                <Seta />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-8 text-center text-[18px] font-bold text-tinta">Nenhum sintoma encontrado</p>
      )}

      <AvisoSaude rodape />
    </div>
  );
}
