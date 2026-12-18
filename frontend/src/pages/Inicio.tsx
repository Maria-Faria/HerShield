import { useEffect, useRef, useState } from 'react';
import { BotaoSecundario } from '../components/BotaoSecundario';
import { BotaoTexto } from '../components/Botoes';
import { ItemMenu } from '../components/ItemMenu';
import { PinoLocalizacao } from '../components/PinoLocalizacao';
import { RegiaoAnuncio, useAnuncio } from '../components/RegiaoAnuncio';
import { TituloTela } from '../components/TituloTela';
import { usePontos } from '../dados/usePontos';
import { useModoDiscreto } from '../discreto/useModoDiscreto';
import { usePontoEscolhido } from '../ponto/usePontoEscolhido';
import { useIrParaReserva } from '../reserva/useIrParaReserva';
import { ROTAS } from '../rotas';
import { MENU_INICIO } from './menuInicio';

/**
 * Home: título, menu principal com 5 itens e o botão de ponto de apoio.
 * Com ponto escolhido (docs/telas/home.md, seção 9), o item 1 leva direto à
 * reserva (reserva.md, seção 1) e o botão de baixo vira "Trocar ponto de apoio" + "Limpar escolha".
 */
export function Inicio() {
  const { t, icone } = useModoDiscreto();
  const { pontoId, limpar } = usePontoEscolhido();
  const { pontos } = usePontos();
  const { anuncio, anunciar } = useAnuncio();
  const irParaReserva = useIrParaReserva();

  const nomePonto = pontoId ? pontos?.find((p) => p.id === pontoId)?.nome : undefined;

  // "Limpar escolha" some depois do toque; o foco vai para "Escolher ponto de apoio".
  const botaoPontoRef = useRef<HTMLAnchorElement>(null);
  const [focarBotaoPonto, setFocarBotaoPonto] = useState(0);
  useEffect(() => {
    if (focarBotaoPonto) botaoPontoRef.current?.focus();
  }, [focarBotaoPonto]);

  function limparEscolha() {
    limpar();
    anunciar('Escolha de ponto removida.');
    setFocarBotaoPonto((n) => n + 1);
  }

  return (
    <>
      <section aria-labelledby="titulo-home" className="mt-6 rounded-bloco bg-lilas-100 px-4 py-8">
        <TituloTela id="titulo-home" tituloDocumento="Início" className="text-center text-titulo-tela text-tinta">
          Como podemos ajudar?
        </TituloTela>
      </section>

      <nav aria-labelledby="titulo-home" className="mt-6">
        <ul className="flex flex-col gap-4">
          {MENU_INICIO.map((item) => (
            <li key={item.rota}>
              <ItemMenu
                to={pontoId && item.rotaComPonto ? item.rotaComPonto(pontoId) : item.rota}
                // Regra da usuária (17/12, substitui a P1): com ponto escolhido, o item 1
                // cria ou mostra a reserva. Recalcula no toque; se não der, abre o detalhe.
                onClick={
                  pontoId && item.reservaComPonto
                    ? (e) => {
                        e.preventDefault();
                        void irParaReserva(pontoId, { origem: 'inicio' });
                      }
                    : undefined
                }
                rotulo={t(item.chave)}
                icone={'chave' in item.icone ? icone(item.icone.chave) : item.icone.fixo}
              />
            </li>
          ))}
        </ul>
      </nav>

      {/* D10 (decidido pela usuária em 17/12): leva à busca por cidade ou bairro
          (/pontos). Nunca pede a localização do aparelho. */}
      <div className="mt-15 flex flex-col items-center gap-2">
        <BotaoSecundario ref={botaoPontoRef} to={ROTAS.pontos} icone={<PinoLocalizacao />}>
          {pontoId ? (
            <span className="flex flex-col">
              <span>Trocar ponto de apoio</span>{' '}
              {nomePonto && <span className="text-corpo font-normal">Escolhido: {nomePonto}</span>}
            </span>
          ) : (
            'Escolher ponto de apoio'
          )}
        </BotaoSecundario>
        {pontoId && <BotaoTexto onClick={limparEscolha}>Limpar escolha</BotaoTexto>}
      </div>

      <RegiaoAnuncio anuncio={anuncio} />
    </>
  );
}
