import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import iconeConfirmada from '../assets/reserva-confirmada.svg';
import { BotaoPrimario, LinkPrimario, LinkTexto } from '../components/Botoes';
import { DialogoConfirmacao } from '../components/DialogoConfirmacao';
import { IconeMostrarCodigo, IconeOcultarCodigo, IconeRelogio } from '../components/IconesTela';
import { LinkVoltar } from '../components/LinkVoltar';
import { PinoLocalizacao } from '../components/PinoLocalizacao';
import { RegiaoAnuncio, useAnuncio } from '../components/RegiaoAnuncio';
import { TituloTela } from '../components/TituloTela';
import { enderecoCompleto } from '../dados/pontos';
import { usePontos } from '../dados/usePontos';
import { useModoDiscreto } from '../discreto/useModoDiscreto';
import { podeReservar } from '../reserva/podeReservar';
import { formatarCodigo, type Reserva as DadosReserva } from '../reserva/servicoReserva';
import type { EstadoNavegacaoReserva } from '../reserva/useIrParaReserva';
import { useIrParaReserva } from '../reserva/useIrParaReserva';
import { useReserva } from '../reserva/useReserva';
import { useVerificarReserva } from '../reserva/useVerificarReserva';
import { ROTAS, rotaPonto } from '../rotas';
import { AVISO_MINUTOS, TEXTOS_RESERVA as T } from './reserva/decisoes';
import { formatarRestante, formatarValidade, proximaMudanca } from './reserva/validade';

const ID_TITULO = 'titulo-reserva';
const DOCUMENTO = 'Reserva';

function lerEstado(state: unknown): (EstadoNavegacaoReserva & { jaExistia?: boolean }) | null {
  if (typeof state !== 'object' || state === null) return null;
  const origem = (state as { origem?: unknown }).origem;
  return origem === 'inicio' || origem === 'ponto' ? (state as EstadoNavegacaoReserva & { jaExistia?: boolean }) : null;
}

/**
 * Tela "Kit reservado" (/reserva). Especificação: docs/telas/reserva.md;
 * visual: Screens/Kit reserved.png.
 *
 * A reserva vem do ReservaProvider (só memória). Sem reserva (por exemplo,
 * depois de recarregar), mostra um estado vazio neutro: nunca redireciona,
 * então não há laço de navegação.
 */
export function Reserva() {
  const { state } = useLocation();
  const { t } = useModoDiscreto();
  const { estado, cancelar, codigoVisivel, definirCodigoVisivel } = useReserva();
  const { pontos } = usePontos();
  const irParaReserva = useIrParaReserva();
  const { anuncio, anunciar } = useAnuncio();
  const nav = lerEstado(state);
  // Retirada no balcão: consulta ao abrir, ao voltar para a aba e a cada 30 s.
  useVerificarReserva(true);

  const reserva = estado?.reserva ?? null;
  const situacao = estado?.situacao ?? null;
  const ponto = reserva ? pontos?.find((p) => p.id === reserva.pontoId) : undefined;

  const voltar =
    nav?.origem === 'ponto' && reserva
      ? { to: rotaPonto(reserva.pontoId), state: nav.origemPonto ? { origem: nav.origemPonto } : undefined }
      : { to: ROTAS.inicio, state: undefined };

  // Chegou com uma reserva já aberta: diz que é a mesma (uma por vez).
  useEffect(() => {
    if (nav?.jaExistia && situacao === 'ativa') anunciar(T.jaExistia);
    // Só ao abrir a tela.
  }, []);

  // Expirou ou foi cancelada com a tela aberta: anuncia e leva o foco ao título novo.
  const situacaoAnterior = useRef(situacao);
  useEffect(() => {
    const antes = situacaoAnterior.current;
    situacaoAnterior.current = situacao;
    if (antes !== 'ativa' || situacao === 'ativa') return;
    if (situacao === 'expirada') anunciar(T.anuncioExpirou);
    if (situacao === 'cancelada') anunciar(T.anuncioCancelada);
    if (situacao === 'retirada') anunciar(`${t('reserva.retirada')} ${t('reserva.retirada-texto')}`);
    if (situacao === 'invalida') anunciar(T.anuncioInvalida);
    document.getElementById(ID_TITULO)?.focus();
    // t: só o texto do momento da mudança.
  }, [situacao, anunciar]);

  // Contagem regressiva sem anunciar a cada segundo: só aos 5 minutos (e ao expirar, acima).
  useEffect(() => {
    if (situacao !== 'ativa' || !reserva) return;
    const falta = reserva.expiraEm - AVISO_MINUTOS * 60_000 - Date.now();
    if (falta <= 0) return;
    const id = window.setTimeout(() => anunciar(T.anuncioFaltam), falta);
    return () => window.clearTimeout(id);
  }, [situacao, reserva, anunciar]);

  let titulo: string;
  let corpo: ReactNode;
  if (!reserva || !situacao) {
    titulo = T.vazioTitulo;
    corpo = (
      <>
        <p className="mt-4 text-center text-lg text-tinta">{T.vazioTexto}</p>
        <div className="mt-8">
          <LinkPrimario to={ROTAS.inicio}>{T.irInicio}</LinkPrimario>
        </div>
      </>
    );
  } else if (situacao === 'ativa') {
    titulo = t('reserva.confirmada');
    corpo = (
      <ReservaAtiva
        // B9: chave sem o código (o código não vai a key, id, data-* nem aria-*).
        key={reserva.criadaEm}
        reserva={reserva}
        visivel={codigoVisivel}
        definirVisivel={definirCodigoVisivel}
        nomePonto={ponto?.nome}
        localizacao={ponto ? enderecoCompleto(ponto) : undefined}
        anunciar={anunciar}
        aoCancelar={cancelar}
      />
    );
  } else if (situacao === 'retirada') {
    titulo = t('reserva.retirada');
    corpo = (
      <>
        <p className="mt-4 text-center text-lg text-tinta">{t('reserva.retirada-texto')}</p>
        <div className="mt-8 flex flex-col">
          <LinkPrimario to={ROTAS.inicio}>{T.irInicio}</LinkPrimario>
        </div>
      </>
    );
  } else if (situacao === 'invalida') {
    titulo = T.invalidaTitulo;
    corpo = (
      <>
        <p className="mt-4 text-center text-lg text-tinta">{T.invalidaTexto}</p>
        <div className="mt-8 flex flex-col">
          <LinkPrimario to={ROTAS.inicio}>{T.irInicio}</LinkPrimario>
        </div>
      </>
    );
  } else {
    const expirada = situacao === 'expirada';
    const podeDeNovo = expirada && ponto !== undefined && podeReservar(ponto, new Date());
    titulo = expirada ? T.expiradaTitulo : T.canceladaTitulo;
    corpo = (
      <>
        <p className="mt-4 text-center text-lg text-tinta">{expirada ? T.expiradaTexto : T.canceladaTexto}</p>
        <div className="mt-8 flex flex-col items-center gap-4">
          {podeDeNovo ? (
            <BotaoPrimario
              grande
              onClick={() => void irParaReserva(reserva.pontoId, { origem: nav?.origem ?? 'inicio' })}
            >
              {T.reservarDeNovo}
            </BotaoPrimario>
          ) : (
            <LinkPrimario to={rotaPonto(reserva.pontoId)}>{T.verPonto}</LinkPrimario>
          )}
          <LinkTexto to={ROTAS.inicio} destaque>
            {T.irInicio}
          </LinkTexto>
        </div>
      </>
    );
  }

  // Check ao lado do título só quando a reserva está ativa ("Kit reservado!").
  const mostrarCheck = (situacao === 'ativa' || situacao === 'retirada') && reserva !== null;

  return (
    <div className="mt-2 flex flex-col">
      <LinkVoltar to={voltar.to} state={voltar.state} />
      <div className="mt-4 flex flex-col items-center justify-center gap-3">
        {mostrarCheck && (
          <img src={iconeConfirmada} alt="" width={88} height={88} className="shrink-0" />
        )}
        <TituloTela
          id={ID_TITULO}
          tituloDocumento={DOCUMENTO}
          className="text-center text-[2.25rem] leading-[2.625rem] font-extrabold text-tinta"
        >
          {titulo}
        </TituloTela>
      </div>
      {corpo}
      <RegiaoAnuncio anuncio={anuncio} papel="status" />
    </div>
  );
}

type PropsAtiva = {
  reserva: DadosReserva;
  /** D32: vem do ReservaProvider, não do modo atual. */
  visivel: boolean;
  definirVisivel: (visivel: boolean) => void;
  nomePonto?: string;
  localizacao?: string;
  anunciar: (texto: string) => void;
  /** `false` = não foi possível cancelar (rede ou servidor); a reserva continua. */
  aoCancelar: () => Promise<boolean>;
};

/**
 * Contador visível (D29). role="timer" já é aria-live="off"; o off explícito
 * deixa claro que o leitor de tela não ouve cada mudança (os anúncios ficam
 * só nos 5 minutos e na expiração). Um timer por mudança de texto, sem animação.
 */
function Contador({ expiraEm }: { expiraEm: number }) {
  const [agora, setAgora] = useState(() => Date.now());
  const restante = expiraEm - agora;
  useEffect(() => {
    if (restante <= 0) return;
    const id = window.setTimeout(() => setAgora(Date.now()), proximaMudanca(restante));
    return () => window.clearTimeout(id);
  }, [restante]);
  return (
    <span role="timer" aria-live="off" id="contador-reserva" className="font-bold">
      {formatarRestante(restante)}
    </span>
  );
}

/** Ticket com o código, o ponto, a instrução, "Mostrar/Ocultar código" e "Cancelar reserva". */
function ReservaAtiva({ reserva, visivel, definirVisivel, nomePonto, localizacao, anunciar, aoCancelar }: PropsAtiva) {
  // D26: "Cancelar reserva" abre a confirmação. Ao fechar com "Não" ou Esc, o
  // foco volta ao botão; com "Sim", a tela troca e o foco vai para o título.
  const [confirmando, setConfirmando] = useState(false);
  const botaoCancelar = useRef<HTMLButtonElement>(null);
  const devolverFoco = useRef(false);
  useEffect(() => {
    if (confirmando || !devolverFoco.current) return;
    devolverFoco.current = false;
    botaoCancelar.current?.focus();
  }, [confirmando]);

  function manter() {
    devolverFoco.current = true;
    setConfirmando(false);
  }

  const [erroCancelar, setErroCancelar] = useState(false);

  function confirmar() {
    setConfirmando(false);
    setErroCancelar(false);
    void aoCancelar().then((ok) => {
      if (ok) return;
      // A reserva continua: avisa e devolve o foco a "Cancelar reserva".
      setErroCancelar(true);
      anunciar(T.erroCancelar);
      botaoCancelar.current?.focus();
    });
  }

  function alternar() {
    const novo = !visivel;
    definirVisivel(novo);
    anunciar(novo ? T.anuncioVisivel : T.anuncioOculto);
  }

  const digitos = reserva.codigo.split('').join(' ');

  return (
    <>
      <section
        aria-labelledby="titulo-codigo"
        className="relative mt-4 rounded-bloco border border-borda-cartao bg-lilas-50 px-4 pt-3 pb-4 text-center text-tinta"
      >
        {/* Recortes do ticket (decorativos), na altura do código, como no layout. */}
        <span
          aria-hidden="true"
          className="absolute top-[5.25rem] -left-px h-9 w-4.5 rounded-r-full border border-l-0 border-borda-cartao bg-fundo"
        />
        <span
          aria-hidden="true"
          className="absolute top-[5.25rem] -right-px h-9 w-4.5 rounded-l-full border border-r-0 border-borda-cartao bg-fundo"
        />

        <h2 id="titulo-codigo" className="text-xl font-bold">
          {T.codigoTitulo}
        </h2>
        <p
          id="codigo-retirada"
          data-codigo={visivel ? 'visivel' : 'oculto'}
          className="mt-1 text-[3.5rem] leading-[4.5rem] font-extrabold tracking-wide"
        >
          {visivel ? (
            <>
              <span aria-hidden="true">{formatarCodigo(reserva.codigo)}</span>
              {/* Lido caractere por caractere. */}
              <span className="sr-only">{digitos}</span>
            </>
          ) : (
            <>
              <span aria-hidden="true">••• •••</span>
              <span className="sr-only">{T.codigoOcultoSr}</span>
            </>
          )}
        </p>
        <hr aria-hidden="true" className="mx-4 mt-2 border-0 border-t-2 border-dashed border-roxo-300" />
        <div className="mt-3 flex items-center justify-center gap-4 text-left">
          <IconeRelogio tamanho={34} className="shrink-0 text-icone" />
          <p className="text-[1.0625rem] leading-6">
            <span className="block text-lg">
              {T.validoAte} <strong className="font-extrabold">{formatarValidade(reserva.expiraEm)}</strong>
            </span>
            {/* D29: contador no mesmo bloco de "Válido até" (o mock não tem lugar próprio). */}
            <span className="block">
              <Contador expiraEm={reserva.expiraEm} />
              <span aria-hidden="true"> · </span>
              <span className="sr-only">. </span>
              {T.usoUnico}
            </span>
          </p>
        </div>
      </section>

      {nomePonto && (
        <section aria-labelledby="nome-ponto-reserva" className="mt-6 flex gap-4 px-1 text-tinta">
          <PinoLocalizacao tamanho={24} />
          <div className="min-w-0 flex-1">
            <h2 id="nome-ponto-reserva" className="text-rotulo-menu break-words">
              {nomePonto}
            </h2>
            {localizacao && <p className="mt-2 text-[1.0625rem] leading-6">{localizacao}</p>}
          </div>
        </section>
      )}

      <p className="mt-6 flex min-h-[3.125rem] items-center justify-center rounded-xl bg-superficie px-4 py-2 text-center text-lg text-tinta">
        {T.instrucao}
      </p>
      {/* M6 (briefing §3.4): limite do código. text-tinta-suave #5C4A60 sobre o fundo #F2E2E0. */}
      <p className="mt-3 px-2 text-center text-base leading-6 text-tinta-suave">{T.limiteDemo}</p>

      {/* Nos dois modos: sempre que o código estiver oculto, "Mostrar código" existe (D32). */}
      <BotaoPrimario grande className="mt-9 gap-3" aria-controls="codigo-retirada" onClick={alternar}>
        {visivel ? (
          <IconeOcultarCodigo tamanho={32} className="shrink-0" />
        ) : (
          <IconeMostrarCodigo tamanho={32} className="shrink-0" />
        )}
        <span>{visivel ? T.ocultar : T.mostrar}</span>
      </BotaoPrimario>

      <div className="mt-5 flex justify-center">
        <button
          ref={botaoCancelar}
          type="button"
          aria-haspopup="dialog"
          onClick={() => setConfirmando(true)}
          className="foco inline-flex min-h-toque items-center justify-center rounded-lg px-3 text-xl font-bold text-destaque underline underline-offset-4 transition-colors duration-150 hover:bg-lilas-100 motion-reduce:transition-none"
        >
          {T.cancelar}
        </button>
      </div>
      {erroCancelar && (
        <p className="mt-3 rounded-xl bg-indisponivel-fundo p-4 text-center text-lg text-indisponivel-texto">
          {T.erroCancelar}
        </p>
      )}

      {confirmando && (
        <DialogoConfirmacao
          id="dialogo-cancelar"
          titulo={T.dialogoTitulo}
          texto={T.dialogoTexto}
          rotuloManter={T.dialogoManter}
          rotuloConfirmar={T.dialogoConfirmar}
          aoManter={manter}
          aoConfirmar={confirmar}
        />
      )}
    </>
  );
}