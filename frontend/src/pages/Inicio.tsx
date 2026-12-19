import { useEffect, useRef, useState } from 'react';
import { LinkPrimario } from '../components/Botoes';
import { ItemMenu } from '../components/ItemMenu';
import { TituloTela } from '../components/TituloTela';
import { useModoDiscreto } from '../discreto/useModoDiscreto';
import { useReserva } from '../reserva/useReserva';
import { useVerificarReserva } from '../reserva/useVerificarReserva';
import { ROTAS } from '../rotas';
import { MENU_INICIO } from './menuInicio';

/**
 * Home: título e menu principal com 5 itens. O botão "Escolher ponto de apoio"
 * saiu a pedido da usuária (18/12). O item 1 abre sempre a busca de kits
 * (/kits); não há mais ponto escolhido (hershield.ponto saiu em 18/12).
 * Com reserva aberta, um atalho "Ver minha reserva" logo abaixo do título leva a
 * /reserva para ver o código ou cancelar (pedido da usuária, 18/12). O código
 * nunca aparece no atalho.
 */
export function Inicio() {
  const { t, icone } = useModoDiscreto();
  const { estado } = useReserva();
  const reservaAberta = estado?.situacao === 'ativa' && estado.reserva.expiraEm > Date.now();

  // Retirada no balcão (19/12): consulta ao abrir e ao voltar para a aba. Se a
  // retirada for detectada com o Início aberto, o atalho some e um aviso curto aparece.
  useVerificarReserva(false);
  const anterior = useRef(estado?.situacao);
  const [retirouAgora, setRetirouAgora] = useState(false);
  useEffect(() => {
    if (anterior.current === 'ativa' && estado?.situacao === 'retirada') setRetirouAgora(true);
    anterior.current = estado?.situacao;
  }, [estado?.situacao]);

  return (
    <>
      <section aria-labelledby="titulo-home" className="mt-6 rounded-bloco bg-lilas-100 px-4 py-8">
        <TituloTela id="titulo-home" tituloDocumento="Início" className="text-center text-titulo-tela text-tinta">
          Como podemos ajudar?
        </TituloTela>
      </section>

      <div aria-live="polite" data-regiao="aviso-retirada">
        {retirouAgora && (
          <p className="mt-4 rounded-cartao bg-disponivel-fundo px-4 py-3 text-center text-lg font-bold text-disponivel-texto">
            {t('inicio.retirada-aviso')}
          </p>
        )}
      </div>

      {reservaAberta && (
        <div className="mt-4 flex flex-col">
          <LinkPrimario to={ROTAS.reserva} state={{ origem: 'inicio' }}>
            {t('inicio.minha-reserva')}
          </LinkPrimario>
        </div>
      )}

      <nav aria-labelledby="titulo-home" className="mt-6">
        <ul className="flex flex-col gap-4">
          {MENU_INICIO.map((item) => (
            <li key={item.rota}>
              <ItemMenu
                to={item.rota}
                rotulo={t(item.chave)}
                icone={'chave' in item.icone ? icone(item.icone.chave) : item.icone.fixo}
              />
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
