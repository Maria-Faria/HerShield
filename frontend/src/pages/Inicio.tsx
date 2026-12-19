import { LinkPrimario } from '../components/Botoes';
import { ItemMenu } from '../components/ItemMenu';
import { TituloTela } from '../components/TituloTela';
import { useModoDiscreto } from '../discreto/useModoDiscreto';
import { useReserva } from '../reserva/useReserva';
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

  return (
    <>
      <section aria-labelledby="titulo-home" className="mt-6 rounded-bloco bg-lilas-100 px-4 py-8">
        <TituloTela id="titulo-home" tituloDocumento="Início" className="text-center text-titulo-tela text-tinta">
          Como podemos ajudar?
        </TituloTela>
      </section>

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
