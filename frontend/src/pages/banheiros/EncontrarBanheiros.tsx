import { useEffect, useMemo, useRef, useState } from 'react';
import { BlocoTitulo } from '../../components/BlocoTitulo';
import { BotaoPrimario } from '../../components/Botoes';
import { CampoBusca } from '../../components/CampoBusca';
import { CartaoPonto } from '../../components/CartaoPonto';
import { LinkVoltar } from '../../components/LinkVoltar';
import { comBanheiro } from '../../dados/pontos';
import { usePontos } from '../../dados/usePontos';
import { useAtualizarPontos } from '../../dados/useAtualizarPontos';
import { ROTAS, rotaBanheiro } from '../../rotas';
import { buscarPontos } from '../kits/busca';
import { D11_LINHA_ENDERECO, ROTULO_BUSCA } from '../kits/decisoes';
import { useAgora } from '../kits/useAgora';

const ESPERA_BUSCA_MS = 300;

export function EncontrarBanheiros() {
  const pontos = usePontos();
  useAtualizarPontos();
  const agora = useAgora();

  const [texto, setTexto] = useState('');
  const [termo, setTermo] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const lista = useMemo(
    () => (pontos.status === 'pronto' ? comBanheiro(pontos.pontos) : null),
    [pontos],
  );

  const resultado = useMemo(
    () => (lista ? buscarPontos(lista, termo, false, agora, []) : null),
    [lista, termo, agora],
  );

  useEffect(() => {
    if (texto === termo) return;
    const id = window.setTimeout(() => setTermo(texto), ESPERA_BUSCA_MS);
    return () => window.clearTimeout(id);
  }, [texto, termo]);

  function limparBusca() {
    setTexto('');
    setTermo('');
    inputRef.current?.focus();
  }

  const itens = resultado && 'itens' in resultado ? resultado.itens : [];

  function conteudo() {
    if (pontos.status === 'carregando') {
      return <p role="status" className="mt-6 text-corpo text-tinta">Buscando pontos…</p>;
    }
    if (pontos.status === 'erro' || !resultado) {
      return (
        <section className="mt-6 flex flex-col gap-3">
          <p role="alert" className="text-corpo font-bold text-tinta">
            Não foi possível carregar os pontos.
          </p>
          <BotaoPrimario onClick={pontos.recarregar}>Tentar de novo</BotaoPrimario>
        </section>
      );
    }
    return (
      <section aria-labelledby="titulo-resultados" className="mt-6">
        <h2 id="titulo-resultados" className="text-botao text-tinta" aria-live="polite">
          {itens.length === 0
            ? 'Nenhum ponto com banheiro encontrado.'
            : `${itens.length} ${itens.length === 1 ? 'ponto' : 'pontos'} com banheiro`}
        </h2>
        <ul className="lista-pontos mt-4 flex flex-col gap-4">
          {itens.map(({ ponto, horario }) => (
            <li key={ponto.id}>
              <CartaoPonto
                ponto={ponto}
                linhaEndereco={D11_LINHA_ENDERECO(ponto.bairro)}
                horario={horario}
                hrefDetalhes={rotaBanheiro(ponto.id)}
              />
            </li>
          ))}
        </ul>
      </section>
    );
  }

  return (
    <div className="mt-2 flex flex-col">
      <LinkVoltar to={ROTAS.inicio} />
      <div className="mt-3">
        <BlocoTitulo id="titulo-banheiros" tituloDocumento="Banheiros" alinhamento="esquerda">
          Encontrar banheiros
        </BlocoTitulo>
      </div>
      <div className="mt-6">
        <CampoBusca
          id="busca"
          rotulo={ROTULO_BUSCA}
          valor={texto}
          aoMudar={setTexto}
          aoLimpar={limparBusca}
          aoConfirmar={() => setTermo(texto)}
          inputRef={inputRef}
        />
      </div>
      {conteudo()}
    </div>
  );
}