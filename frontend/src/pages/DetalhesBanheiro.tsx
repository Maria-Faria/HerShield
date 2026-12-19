import { useEffect, useRef } from 'react';
import { useParams } from 'react-router';

import { BlocoTitulo } from '../components/BlocoTitulo';
import { BotaoPrimario } from '../components/Botoes';
import { LinkVoltar } from '../components/LinkVoltar';
import { ListaRecursos } from '../components/ponto/ListaRecursos';
import { ResumoPonto } from '../components/ponto/ResumoPonto';
import { TabelaHorarios } from '../components/ponto/TabelaHorarios';

import { enderecoCompleto } from '../dados/pontos';
import { usePontos } from '../dados/usePontos';

import { ROTAS } from '../rotas';

import { horariosDaSemana, situacaoHorario } from './kits/horario';
import { useAgora } from './kits/useAgora';

const DOCUMENTO = 'Detalhes do banheiro';

const CLASSE_BLOCO_TITULO =
  'px-5 py-[1.3125rem] min-[400px]:px-9';

const CLASSE_TITULO =
  'text-[2.125rem] leading-[2.625rem] font-extrabold';

export function DetalhesBanheiro() {
  const { id } = useParams();

  const pontos = usePontos();
  const agora = useAgora();

  const tentarDeNovoRef = useRef<HTMLButtonElement>(null);

  const lista =
    pontos.status === 'pronto' ? pontos.pontos : null;

  const ponto = lista?.find((p) => p.id === id);

  const horario = ponto
    ? situacaoHorario(ponto.horario, agora)
    : null;

  useEffect(() => {
    if (pontos.status === 'erro') {
      tentarDeNovoRef.current?.focus();
    }
  }, [pontos.status]);

  const topo = <LinkVoltar to={ROTAS.banheiros} />;

  const titulo = (
    <div className="mt-3">
      <BlocoTitulo
        id="titulo-detalhes-banheiro"
        tituloDocumento={DOCUMENTO}
        alinhamento="esquerda"
        classeBloco={CLASSE_BLOCO_TITULO}
        classeTitulo={CLASSE_TITULO}
      >
        Detalhes

        {ponto && (
          <span className="sr-only">
            : {ponto.nome}
          </span>
        )}
      </BlocoTitulo>
    </div>
  );

  // Carregamento
  if (pontos.status === 'carregando') {
    return (
      <div
        className="mt-2 flex flex-col"
        aria-busy="true"
      >
        {topo}
        {titulo}

        <p
          role="status"
          className="mt-4 text-lg text-tinta"
        >
          Carregando informações…
        </p>
      </div>
    );
  }

  // Erro ao carregar os dados
  if (pontos.status === 'erro') {
    return (
      <div className="mt-2 flex flex-col">
        {topo}
        {titulo}

        <p
          role="alert"
          className="mt-4 text-lg text-tinta"
        >
          Não foi possível carregar as informações
          deste ponto de apoio.
        </p>

        <BotaoPrimario
          ref={tentarDeNovoRef}
          className="mt-3"
          onClick={pontos.recarregar}
        >
          Tentar novamente
        </BotaoPrimario>

      </div>
    );
  }

  // Ponto inexistente ou sem banheiro
  if (
    !ponto ||
    !horario ||
    ponto.banheiro.possui !== true
  ) {
    return (
      <div className="mt-2 flex flex-col">
        {topo}
        {titulo}

        <p
          role="status"
          className="mt-4 text-lg text-tinta"
        >
          Não foi possível encontrar um banheiro
          neste ponto de apoio.
        </p>

      </div>
    );
  }

  // Página de detalhes do banheiro
  return (
    <div className="mt-2 flex flex-col">

      {/* Voltar */}
      {topo}

      {/* Banner de detalhes */}
      {titulo}

      {/* Informações do estabelecimento */}
      <div className="mt-4">
        <ResumoPonto
          id="nome-ponto"
          nome={ponto.nome}
          localizacao={enderecoCompleto(ponto)}
          horario={horario}
        />
      </div>

      {/* Recursos do banheiro */}
      <div className="mt-6">
        <ListaRecursos
          id="titulo-banheiro"
          banheiro={ponto.banheiro}
        />
      </div>

      {/* Horários de funcionamento */}
      <div className="mt-6">
        <TabelaHorarios
          id="titulo-horarios"
          linhas={horariosDaSemana(
            ponto.horario,
            agora
          )}
        />
      </div>

    </div>
  );
}