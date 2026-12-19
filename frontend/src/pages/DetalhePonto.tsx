import { useEffect, useRef } from 'react';
import { useLocation, useParams } from 'react-router';
import { BlocoTitulo } from '../components/BlocoTitulo';
import { BotaoPrimario, LinkPrimario } from '../components/Botoes';
import { IconeRelogio, IconeStatusIndisponivel } from '../components/IconesTela';
import { LinkVoltar } from '../components/LinkVoltar';
import { AvisoReserva, type MotivoSemReserva } from '../components/ponto/AvisoReserva';
import { CaixaInfo } from '../components/ponto/CaixaInfo';
import { CartaoProduto } from '../components/ponto/CartaoProduto';
import { ListaRecursos } from '../components/ponto/ListaRecursos';
import { PassosRetirada } from '../components/ponto/PassosRetirada';
import { ResumoPonto } from '../components/ponto/ResumoPonto';
import { TabelaHorarios } from '../components/ponto/TabelaHorarios';
import { RegiaoAnuncio, useAnuncio } from '../components/RegiaoAnuncio';
import { TTL_RESERVA_MIN } from '../config/reserva';
import { enderecoCompleto, type PontoApoio } from '../dados/pontos';
import { usePontos } from '../dados/usePontos';
import { useAtualizarPontos } from '../dados/useAtualizarPontos';
import { motivoNaoReserva, podeReservar } from '../reserva/podeReservar';
import { ehMotivoRecusa, TEXTO_RECUSA } from '../reserva/textosRecusa';
import { AVISO_NAO_RESERVOU, useIrParaReserva } from '../reserva/useIrParaReserva';
import { destinoVoltarPonto, ROTAS, type OrigemPonto } from '../rotas';
import { D12_HORARIO } from './kits/decisoes';
import { horariosDaSemana, situacaoHorario, type SituacaoHorario } from './kits/horario';
import { useAgora } from './kits/useAgora';

const PASSOS = ['Reserve um kit nesta tela', 'Mostre o código na recepção'] as const;
const DOCUMENTO = 'Ponto de apoio';

/** Título no tamanho do layout (34 px, bloco de 84 px de altura). */
const CLASSE_BLOCO_TITULO = 'px-5 py-[1.3125rem] min-[400px]:px-9';
const CLASSE_TITULO = 'text-[2.125rem] leading-[2.625rem] font-extrabold';

/**
 * Por que não dá para reservar agora (detalhe-ponto.md 5.2 a 5.4, mais "fecha em
 * breve" de 18/12). Mesma regra do podeReservar. Falta de kit vem antes do horário.
 */
function motivoSemReserva(ponto: PontoApoio, horario: SituacaoHorario, agora: Date): MotivoSemReserva {
  const motivo = motivoNaoReserva(ponto, agora);
  if (motivo === 'nao-informado') return { tipo: 'nao-informado' };
  if (motivo === 'fecha-em-breve') return { tipo: 'fecha-em-breve', detalhe: horario.detalhe };
  if (motivo === 'fechado') {
    return {
      tipo: 'fechado',
      detalhe: horario.detalhe,
      previsto: horario.detalhe !== D12_HORARIO.fechadoSemPrevisao.detalhe,
    };
  }
  return { tipo: 'sem-kits' };
}

/**
 * Detalhe do ponto de apoio (/pontos/:id). Especificação:
 * docs/telas/detalhe-ponto.md; visual: Screens/Support Place details.png.
 *
 * Ordem (posições de D21 e D22 alteradas pela usuária em 17/12): título,
 * resumo, kits, "Banheiro" (D21), "Horários" (D22), como retirar, validade,
 * reservar (ou o aviso).
 *
 * Privacidade: abrir a tela não grava nada (D17). A origem do "Voltar" vem do
 * state do roteador, nunca da URL nem do armazenamento. "Reservar 1 kit" cria a
 * reserva simulada (só memória) e abre /reserva (docs/telas/reserva.md).
 */
/**
 * Recusa da API (limite, servidor ocupado, saldo ou horário que mudou). Visível
 * além do anúncio aria-live. #8A1C1C sobre #FDE4E4: 7.68:1 (AA), com ícone e texto.
 */
function AvisoRecusa({ texto }: { texto: string }) {
  return (
    <p
      data-recusa
      className="mt-6 mb-6 flex items-start gap-3 rounded-xl bg-indisponivel-fundo p-4 text-lg text-indisponivel-texto"
    >
      <IconeStatusIndisponivel tamanho={24} className="mt-0.5 shrink-0" />
      <span>{texto}</span>
    </p>
  );
}

export function DetalhePonto() {
  const { id } = useParams();
  const { state } = useLocation();
  const pontos = usePontos();
  useAtualizarPontos();
  const { anuncio, anunciar } = useAnuncio();
  const agora = useAgora();
  const irParaReserva = useIrParaReserva();

  const lista = pontos.status === 'pronto' ? pontos.pontos : null;
  const ponto = lista?.find((p) => p.id === id);
  const voltar = destinoVoltarPonto(state);
  const origemPonto = (state as { origem?: OrigemPonto } | null)?.origem;

  // Veio de um toque que não pôde reservar (item 1 da Home ou "Reservar 1 kit"):
  // o AvisoReserva abaixo diz o motivo; o anúncio avisa que nada foi reservado.
  const avisoNaoReservou = (state as { aviso?: unknown } | null)?.aviso === AVISO_NAO_RESERVOU;
  // Motivo dado pela API, quando foi ela que recusou (state do roteador, nunca a URL).
  const recusa = (state as { recusa?: unknown } | null)?.recusa;
  const textoRecusa = avisoNaoReservou && ehMotivoRecusa(recusa) ? TEXTO_RECUSA[recusa] : null;
  useEffect(() => {
    if (avisoNaoReservou) anunciar(textoRecusa ?? 'Não foi possível reservar agora. Veja o motivo nesta tela.');
  }, [avisoNaoReservou, textoRecusa, anunciar]);

  const horario = ponto ? situacaoHorario(ponto.horario, agora) : null;
  const pode = ponto ? podeReservar(ponto, agora) : false;

  const reservarRef = useRef<HTMLButtonElement>(null);
  const avisoRef = useRef<HTMLDivElement>(null);
  const tentarDeNovoRef = useRef<HTMLButtonElement>(null);

  // 5.9: o estado muda com a tela aberta (relógio de 1 min). Se o botão de
  // reservar some com o foco nele, o foco vai para o aviso. O foco é lido
  // enquanto o botão ainda está no DOM (na renderização em que ele vai sumir).
  const podeAnterior = useRef(pode);
  const focoNoReservar = useRef(false);
  if (podeAnterior.current && !pode) {
    focoNoReservar.current = reservarRef.current !== null && document.activeElement === reservarRef.current;
  }
  const idAnterior = useRef(ponto?.id);
  useEffect(() => {
    const mesmoPonto = idAnterior.current === ponto?.id;
    idAnterior.current = ponto?.id;
    if (podeAnterior.current === pode || !mesmoPonto) {
      podeAnterior.current = pode;
      return;
    }
    podeAnterior.current = pode;
    if (pode) {
      anunciar('O ponto abriu. Já é possível reservar.');
    } else {
      // Com a lista atualizada em segundo plano (19/12), os kits também podem acabar.
      const motivo = ponto ? motivoNaoReserva(ponto, agora) : null;
      anunciar(
        motivo === 'fecha-em-breve'
          ? 'O ponto fecha em breve. Não é possível reservar agora.'
          : motivo === 'sem-kits'
            ? 'Os kits deste ponto acabaram. Não é possível reservar agora.'
            : 'O ponto fechou. Não é possível reservar agora.',
      );
      if (focoNoReservar.current) avisoRef.current?.focus();
    }
    focoNoReservar.current = false;
  }, [pode, ponto?.id, anunciar]);

  useEffect(() => {
    if (pontos.status === 'erro') tentarDeNovoRef.current?.focus();
  }, [pontos.status]);

  const topo = <LinkVoltar to={voltar} />;

  if (pontos.status === 'carregando') {
    return (
      <div className="mt-2 flex flex-col" aria-busy="true">
        {topo}
        <div className="mt-3">
          <BlocoTitulo
            id="titulo-ponto"
            tituloDocumento={DOCUMENTO}
            alinhamento="esquerda"
            classeBloco={CLASSE_BLOCO_TITULO}
            classeTitulo={CLASSE_TITULO}
          >
            Ponto de apoio
          </BlocoTitulo>
        </div>
        <p role="status" className="mt-4 text-lg text-tinta">
          Carregando ponto…
        </p>
      </div>
    );
  }

  if (pontos.status === 'erro') {
    return (
      <div className="mt-2 flex flex-col">
        {topo}
        <div className="mt-3">
          <BlocoTitulo
            id="titulo-ponto"
            tituloDocumento={DOCUMENTO}
            alinhamento="esquerda"
            classeBloco={CLASSE_BLOCO_TITULO}
            classeTitulo={CLASSE_TITULO}
          >
            Ponto de apoio
          </BlocoTitulo>
        </div>
        <div role="alert" className="mt-4 text-lg font-bold text-tinta">
          Não foi possível carregar o ponto.
        </div>
        <BotaoPrimario ref={tentarDeNovoRef} className="mt-3" onClick={pontos.recarregar}>
          Tentar de novo
        </BotaoPrimario>
      </div>
    );
  }

  if (!ponto || !horario) {
    return (
      <div className="mt-2 flex flex-col">
        {topo}
        <div className="mt-3">
          <BlocoTitulo
            id="titulo-ponto"
            tituloDocumento="Ponto não encontrado"
            alinhamento="esquerda"
            classeBloco={CLASSE_BLOCO_TITULO}
            classeTitulo={CLASSE_TITULO}
          >
            Ponto não encontrado
          </BlocoTitulo>
        </div>
        <p className="mt-4 text-lg text-tinta">Este ponto não existe ou saiu da lista.</p>
        <div className="mt-6">
          <LinkPrimario to={ROTAS.kits}>Ver pontos de apoio</LinkPrimario>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-2 flex flex-col">
      {topo}

      <div className="mt-3">
        <BlocoTitulo
          id="titulo-ponto"
          tituloDocumento={DOCUMENTO}
          alinhamento="esquerda"
          classeBloco={CLASSE_BLOCO_TITULO}
          classeTitulo={CLASSE_TITULO}
        >
          Ponto de apoio<span className="sr-only">: {ponto.nome}</span>
        </BlocoTitulo>
      </div>

      <div className="mt-4">
        <ResumoPonto
          id="nome-ponto"
          nome={ponto.nome}
          localizacao={enderecoCompleto(ponto)}
          horario={horario}
        />
      </div>

      <div className="mt-4">
        <CartaoProduto id="titulo-kits-ponto" kits={ponto.kitsDisponiveis} />
      </div>

      {/* D21, posição alterada pela usuária em 17/12: logo abaixo do cartão de kits. */}
      <div className="mt-6">
        <ListaRecursos id="titulo-banheiro" banheiro={ponto.banheiro} />
      </div>

      <div className="mt-6">
        <TabelaHorarios id="titulo-horarios" linhas={horariosDaSemana(ponto.horario, agora)} />
      </div>

      {pode ? (
        <section aria-labelledby="titulo-retirar" className="mt-6 flex flex-col">
          <h2 id="titulo-retirar" className="text-2xl font-bold text-tinta">
            Como retirar
          </h2>
          <div className="mt-3">
            <PassosRetirada passos={PASSOS} />
          </div>
          <div className="mt-7.5">
            <CaixaInfo icone={<IconeRelogio tamanho={24} className="shrink-0 text-icone" />}>
              Reserva válida por {TTL_RESERVA_MIN} minutos
            </CaixaInfo>
          </div>
          {textoRecusa && <AvisoRecusa texto={textoRecusa} />}
          <BotaoPrimario
            ref={reservarRef}
            grande
            className="mt-7.5"
            onClick={() => void irParaReserva(ponto.id, { origem: 'ponto', origemPonto })}
          >
            Reservar 1 kit
          </BotaoPrimario>
        </section>
      ) : (
        <div className="mt-6">
          {textoRecusa && <AvisoRecusa texto={textoRecusa} />}
          <AvisoReserva ref={avisoRef} motivo={motivoSemReserva(ponto, horario, agora)} />
        </div>
      )}

      <RegiaoAnuncio anuncio={anuncio} papel="status" />
    </div>
  );
}
