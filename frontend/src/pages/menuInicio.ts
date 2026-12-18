import { IconeAtendimento, IconeCuidados, IconeSintomas, type ComponenteIcone } from '../components/IconesMenu';
import type { ChaveIconeComponente } from '../discreto/icones';
import type { ChaveTermo } from '../discreto/termos';
import { ROTAS } from '../rotas';

export type ItemMenuInicio = {
  chave: ChaveTermo;
  rota: string;
  /**
   * Destino quando já há ponto de apoio escolhido. Item 1: a tela de reserva
   * (regra da usuária de 17/12, substitui a P1; reserva.md seção 1). O href
   * aponta para lá, e o toque recalcula se dá para reservar (Inicio.tsx).
   */
  rotaComPonto?: (pontoId: string) => string;
  /** Com ponto escolhido, o toque cria (ou mostra) a reserva em vez de só navegar. */
  reservaComPonto?: boolean;
  /** Ícone que troca com o modo (chave do dicionário) ou fixo (componente). */
  icone: { chave: ChaveIconeComponente } | { fixo: ComponenteIcone };
};

/**
 * Os 5 itens do menu inicial, na ordem do layout. Iguais nos dois modos.
 * D6 (decidida pela usuária em 17/12): nenhum item tem destaque fixo; os 5
 * ficam roxos só em hover, toque e foco pelo teclado (ver ItemMenu).
 */
export const MENU_INICIO: readonly ItemMenuInicio[] = [
  { chave: 'menu.absorvente', rota: ROTAS.kits, rotaComPonto: () => ROTAS.reserva, reservaComPonto: true, icone: { chave: 'icone.produto' } },
  { chave: 'menu.higiene', rota: ROTAS.banheiros, icone: { chave: 'icone.higiene' } },
  { chave: 'menu.cuidados', rota: ROTAS.cuidados, icone: { fixo: IconeCuidados } },
  { chave: 'menu.sintomas', rota: ROTAS.saude, icone: { fixo: IconeSintomas } },
  { chave: 'menu.barreira', rota: ROTAS.relatar, icone: { fixo: IconeAtendimento } },
];
