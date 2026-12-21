import { useEffect, useMemo, useRef, useState } from 'react';
import { AvisoSemOpcao } from '../../components/AvisoSemOpcao';
import { BlocoTitulo } from '../../components/BlocoTitulo';
import { BotaoPrimario } from '../../components/Botoes';
import { CampoBusca } from '../../components/CampoBusca';
import { CartaoPonto } from '../../components/CartaoPonto';
import { FiltroCheckbox } from '../../components/FiltroCheckbox';
import { LinkVoltar } from '../../components/LinkVoltar';
import { RegiaoAnuncio, useAnuncio } from '../../components/RegiaoAnuncio';
import { bairrosDe, registrarTentativaSemOpcao } from '../../dados/pontos';
import { usePontos } from '../../dados/usePontos';
import { useAtualizarPontos } from '../../dados/useAtualizarPontos';
import { useModoDiscreto } from '../../discreto/useModoDiscreto';
import { ROTAS, rotaPonto } from '../../rotas';
import { anuncioDoResultado, buscarPontos, contagemPontos, rotuloKits, type ItemResultado } from './busca';
import {
  D11_LINHA_ENDERECO,
  D15_CANAL_APOIO,
  D18_ROTULO_BUSCA_VISIVEL,
  ROTULO_BUSCA,
} from './decisoes';
import { useAgora } from './useAgora';
import { useBuscaKits } from './useBuscaKits';

const ESPERA_BUSCA_MS = 300;
const ID_RESULTADOS = 'titulo-resultados';

/**
 * Tela "Encontrar kit" (/kits): busca por cidade, bairro ou local, sem GPS.
 * Especificação: docs/telas/encontrar-kit.md.
 *
 * Privacidade: o texto da busca e o filtro vivem só na memória do
 * BuscaKitsProvider (acima das rotas), para continuarem iguais ao voltar de
 * "Ver detalhes". Não vão para a URL, o armazenamento, cookies, logs nem a
 * rede; recarregar a página zera a busca.
 */
export function EncontrarKit() {
  const { t } = useModoDiscreto();
  const pontos = usePontos();
  useAtualizarPontos();
  const agora = useAgora();

  const { texto, setTexto, termo, setTermo, apenasComEstoque, setApenasComEstoque } = useBuscaKits();
  // Anúncio pedido por uma ação da pessoa; o texto sai do resultado já atualizado.
  const [pedido, setPedido] = useState<{ prefixo: string; n: number } | null>(null);
  const [focarResultados, setFocarResultados] = useState(0);
  const { anuncio, anunciar } = useAnuncio();

  const inputRef = useRef<HTMLInputElement>(null);
  const tentarDeNovoRef = useRef<HTMLButtonElement>(null);
  /** D16: última busca já contada (o termo fica só em memória, nunca vai à rede). */
  const semOpcaoRegistrada = useRef<string | null>(null);

  const lista = pontos.status === 'pronto' ? pontos.pontos : null;
  const bairros = useMemo(() => (lista ? bairrosDe(lista) : []), [lista]);
  const resultado = useMemo(
    () => (lista ? buscarPontos(lista, termo, apenasComEstoque, agora, bairros) : null),
    [lista, termo, apenasComEstoque, agora, bairros],
  );

  const pedirAnuncio = (prefixo = '') => setPedido((p) => ({ prefixo, n: (p?.n ?? 0) + 1 }));

  // Filtra 300 ms depois da última tecla.
  useEffect(() => {
    if (texto === termo) return;
    const id = window.setTimeout(() => {
      setTermo(texto);
      pedirAnuncio();
    }, ESPERA_BUSCA_MS);
    return () => window.clearTimeout(id);
  }, [texto, termo, setTermo]);

  // Anuncia só depois de uma ação (nunca ao abrir a tela).
  const resultadoRef = useRef(resultado);
  resultadoRef.current = resultado;
  useEffect(() => {
    if (pedido && resultadoRef.current) anunciar(pedido.prefixo + anuncioDoResultado(resultadoRef.current));
  }, [pedido, anunciar]);

  useEffect(() => {
    if (focarResultados) document.getElementById(ID_RESULTADOS)?.focus();
  }, [focarResultados]);

  // D16: conta a barreira "sem opção" uma vez por busca. Vai só `{}`: nem o termo nem o bairro.
  useEffect(() => {
    if (resultado?.tipo === 'sem-opcao' && semOpcaoRegistrada.current !== termo) {
      semOpcaoRegistrada.current = termo;
      registrarTentativaSemOpcao();
    }
  }, [resultado, termo]);

  useEffect(() => {
    if (pontos.status === 'erro') tentarDeNovoRef.current?.focus();
  }, [pontos.status]);

  function limparBusca() {
    setTexto('');
    setTermo('');
    pedirAnuncio('Busca limpa. ');
    inputRef.current?.focus();
  }

  function confirmarBusca() {
    if (texto !== termo) {
      setTermo(texto);
      pedirAnuncio();
    }
  }

  function escolherBairro(bairro: string) {
    setTexto(bairro);
    setTermo(bairro);
    pedirAnuncio();
    setFocarResultados((n) => n + 1);
  }

  function mudarFiltro(marcado: boolean) {
    setApenasComEstoque(marcado);
    pedirAnuncio();
  }

  const cartoes = (itens: ItemResultado[]) => (
    <ul className="lista-pontos mt-4 flex flex-col gap-4">
      {itens.map(({ ponto, horario }) => (
        <li key={ponto.id}>
          <CartaoPonto
            ponto={ponto}
            linhaEndereco={D11_LINHA_ENDERECO(ponto.bairro)}
            horario={horario}
            rotuloKits={rotuloKits(ponto.kitsDisponiveis)}
            hrefDetalhes={rotaPonto(ponto.id)}
          />
        </li>
      ))}
    </ul>
  );

  const tituloResultados = (textoTitulo: string) => (
    <h2 id={ID_RESULTADOS} tabIndex={-1} className="text-botao text-tinta focus:outline-hidden">
      {textoTitulo}
    </h2>
  );

  function resultados() {
    if (pontos.status === 'carregando') {
      return (
        <section aria-labelledby={ID_RESULTADOS} aria-busy="true" className="mt-6">
          {tituloResultados('Buscando pontos…')}
          <p role="status" className="sr-only">
            Carregando os pontos de apoio.
          </p>
        </section>
      );
    }
    if (pontos.status === 'erro' || !resultado) {
      return (
        <section className="mt-6 flex flex-col gap-3">
          <p role="alert" className="text-corpo font-bold text-tinta">
            Não foi possível carregar os pontos.
          </p>
          <BotaoPrimario ref={tentarDeNovoRef} onClick={pontos.recarregar}>
            Tentar de novo
          </BotaoPrimario>
        </section>
      );
    }

    switch (resultado.tipo) {
      case 'lista':
        return (
          <section aria-labelledby={ID_RESULTADOS} className="mt-6">
            {tituloResultados(contagemPontos(resultado.itens.length))}
            {cartoes(resultado.itens)}
          </section>
        );
      case 'sem-resultado':
        return (
          <section aria-labelledby={ID_RESULTADOS} className="mt-6 text-corpo text-tinta">
            {tituloResultados(`Nenhum ponto encontrado para "${termo.trim()}".`)}
            <p className="mt-2">Confira o nome ou escolha um bairro:</p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {resultado.bairros.map((b) => (
                <li key={b}>
                  <button
                    type="button"
                    onClick={() => escolherBairro(b)}
                    className="foco min-h-toque rounded-full border-2 border-borda-campo bg-white px-4 text-corpo font-medium text-tinta transition-colors duration-150 hover:bg-lilas-100 motion-reduce:transition-none"
                  >
                    {b}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      case 'sem-kits-na-busca':
        return (
          <section aria-labelledby={ID_RESULTADOS} className="mt-6">
            <p className="mb-3 text-corpo text-tinta">Os pontos encontrados estão sem kits agora.</p>
            {tituloResultados('Pontos com kits em outros bairros')}
            {cartoes(resultado.sugestoes)}
          </section>
        );
      case 'sem-opcao':
        return (
          <div className="mt-6 flex flex-col gap-6">
            <AvisoSemOpcao
              id={ID_RESULTADOS}
              titulo="Nenhum ponto tem kits agora."
              texto="Volte mais tarde ou fale com o canal de apoio."
              canal={D15_CANAL_APOIO}
              hrefBotao={ROTAS.relatar}
            />
            {resultado.itens.length > 0 && (
              <section aria-labelledby="titulo-pontos-sem-kits">
                <h2 id="titulo-pontos-sem-kits" className="text-botao text-tinta">
                  {contagemPontos(resultado.itens.length)}
                </h2>
                {cartoes(resultado.itens)}
              </section>
            )}
          </div>
        );
    }
  }

  return (
    <div className="mt-2 flex flex-col">
      <LinkVoltar to={ROTAS.inicio} />

      <div className="mt-3">
        <BlocoTitulo id="titulo-kits" tituloDocumento="Kits" alinhamento="esquerda">
          {t('kits.titulo')}
        </BlocoTitulo>
      </div>

      <div className="mt-6 flex flex-col gap-3">
        <CampoBusca
          id="busca"
          rotulo={ROTULO_BUSCA}
          rotuloVisivel={D18_ROTULO_BUSCA_VISIVEL}
          valor={texto}
          aoMudar={setTexto}
          aoLimpar={limparBusca}
          aoConfirmar={confirmarBusca}
          inputRef={inputRef}
        />
        <FiltroCheckbox rotulo="Apenas locais com estoque" marcado={apenasComEstoque} aoMudar={mudarFiltro} />
      </div>

      {resultados()}

      <RegiaoAnuncio anuncio={anuncio} papel="status" />
    </div>
  );
}
