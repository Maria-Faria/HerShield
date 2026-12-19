import { useRef, useState } from 'react';
import { Link } from 'react-router';

import { BlocoTitulo } from '../components/BlocoTitulo';
import { LinkVoltar } from '../components/LinkVoltar';
import { AvisoSaude } from '../components/AvisoSaude';

import {
  ARTIGOS,
  type CategoriaArtigo,
} from '../dados/artigos';

import { rotaArtigo } from '../rotas';
import { useModoDiscreto } from '../discreto/useModoDiscreto';

const DOCUMENTO = 'Cuidados';

const CLASSE_BLOCO_TITULO =
  'px-5 py-1 min-[400px]:px-9';

const CLASSE_TITULO =
  'text-[34px] leading-[40px] font-extrabold';

const CATEGORIAS = [
  'Todos',
  'Produtos',
  'Higiene',
  'Dia a dia',
] as const;

type FiltroCategoria = 'Todos' | CategoriaArtigo;

function normalizarTexto(texto: string) {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function Cuidados() {
  const [busca, setBusca] = useState('');
  const { t } = useModoDiscreto();

  const [categoria, setCategoria] =
    useState<FiltroCategoria>('Todos');

  const inputRef = useRef<HTMLInputElement>(null);

  const buscaNormalizada = normalizarTexto(busca);

  const artigosFiltrados = ARTIGOS.filter((artigo) => {
    const correspondeCategoria =
      categoria === 'Todos' ||
      artigo.categoria === categoria;

    const correspondeBusca = normalizarTexto(
      artigo.chaveTitulo ? t(artigo.chaveTitulo) : artigo.titulo
    ).includes(buscaNormalizada);

    return correspondeCategoria && correspondeBusca;
  });

  function limparBusca() {
    setBusca('');
    inputRef.current?.focus();
  }

  return (
    <div className="mt-2 flex flex-col">

      {/* Voltar */}
      <LinkVoltar to="/" />

      {/* Banner */}
      <div className="mt-3">
        <BlocoTitulo
          id="titulo-duvidas"
          tituloDocumento={DOCUMENTO}
          alinhamento="esquerda"
          classeBloco={CLASSE_BLOCO_TITULO}
          classeTitulo={CLASSE_TITULO}
        >
          {t('menu.cuidados')}
        </BlocoTitulo>
      </div>

      <AvisoSaude />

      {/* Campo de pesquisa */}
      <div
        className="
          mt-5 flex h-12 w-full
          items-center gap-3
          rounded-[16px] border-[1.5px]
          border-[#C6A3D5] bg-white
          pl-3.5 pr-1
          focus-within:border-[#79218F]
        "
      >
        {/* Ícone de pesquisa */}
        <svg
          width="26"
          height="26"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="shrink-0 text-tinta"
        >
          <circle cx="10.5" cy="10.5" r="7.5" />
          <path d="M16 16L21 21" />
        </svg>

        <input
          ref={inputRef}
          type="text"
          value={busca}
          onChange={(event) => setBusca(event.target.value)}
          placeholder="Buscar por assunto"
          aria-label="Buscar por assunto"
          autoComplete="off"
          className="
            min-w-0 flex-1
            bg-transparent
            text-[16px] font-normal text-tinta
            outline-none
            placeholder:italic
            placeholder:text-[#777177]
          "
        />

        {/* Limpar pesquisa */}
        <button
          type="button"
          onClick={limparBusca}
          aria-label="Limpar pesquisa"
          className="
            flex h-11 w-11 shrink-0
            items-center justify-center
            rounded-full text-tinta
            transition-colors
            hover:bg-[#F4E6FA]
            focus-visible:outline-2
            focus-visible:outline-[#79218F]
          "
        >
          <svg
            width="26"
            height="26"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M5 5L19 19" />
            <path d="M19 5L5 19" />
          </svg>
        </button>
      </div>

      {/* Categorias */}
      <div
        role="group"
        aria-label="Filtrar por categoria"
        className="
          mt-[14px] grid grid-cols-4
          gap-[10px]
          max-[359px]:grid-cols-2
          max-[399px]:gap-2
        "
      >
        {CATEGORIAS.map((item) => {
          const selecionado = categoria === item;

          return (
            <button
              key={item}
              type="button"
              onClick={() => setCategoria(item)}
              aria-pressed={selecionado}
              className={`
                flex h-9 items-center justify-center
                rounded-[16px] border
                px-1 text-[16px]
                leading-5 whitespace-nowrap
                transition-colors duration-150
                max-[399px]:text-[14px]
                focus-visible:outline-2
                focus-visible:outline-offset-2
                focus-visible:outline-[#79218F]
                ${
                  selecionado
                    ? 'border-[#79218F] bg-[#79218F] font-bold text-white'
                    : 'border-[#BC87CE] bg-white font-normal text-tinta hover:bg-[#F4E6FA]'
                }
              `}
            >
              {item}
            </button>
          );
        })}
      </div>

      {/* Quantidade de artigos */}
      <p
        aria-live="polite"
        aria-atomic="true"
        className="
          mt-[10px] px-2
          text-[20px] font-extrabold
          leading-6 text-tinta
        "
      >
        {artigosFiltrados.length}{' '}
        {artigosFiltrados.length === 1
          ? 'artigo'
          : 'artigos'}
      </p>

      {/* Lista de artigos */}
      {artigosFiltrados.length > 0 ? (
        <ul
          className="
            mt-2 ml-3
            divide-y divide-[#DDCDE1]
          "
        >
          {artigosFiltrados.map((artigo) => (
            <li key={artigo.id}>
              <Link
                to={rotaArtigo(artigo.id)}
                className="
                  flex min-h-[68px] w-full
                  items-center justify-between
                  gap-4 py-3 pr-1
                  text-tinta
                  transition-colors duration-150
                  hover:text-[#79218F]
                  focus-visible:outline-2
                  focus-visible:outline-offset-2
                  focus-visible:outline-[#79218F]
                "
              >
                <span
                  className="
                    min-w-0 flex-1
                    text-[20px] font-extrabold
                    leading-[22px]
                    max-[359px]:text-[18px]
                  "
                >
                  {artigo.chaveTitulo ? t(artigo.chaveTitulo) : artigo.titulo}
                </span>

                {/* Seta para a direita */}
                <svg
                  width="32"
                  height="36"
                  viewBox="0 0 32 36"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className="shrink-0"
                >
                  <path d="M9 3L24 18L9 33" />
                </svg>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div
          className="
            mt-8 flex flex-col
            items-center gap-3 px-4
            text-center
          "
        >
          <p className="text-[20px] font-bold text-tinta">
            Nenhum artigo encontrado
          </p>

          <p className="text-[16px] text-tinta">
            Tente buscar outro assunto ou selecionar
            uma categoria diferente.
          </p>

          <button
            type="button"
            onClick={() => {
              setCategoria('Todos');
              limparBusca();
            }}
            className="
              mt-2 min-h-12
              text-[18px] font-bold
              text-[#79218F] underline
            "
          >
            Limpar filtros
          </button>
        </div>
      )}

    </div>
  );
}