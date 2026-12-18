/**
 * Fonte única do vocabulário do modo discreto (README, "Modo discreto";
 * docs/design-system.md, seção 8.1).
 *
 * Regra: todo texto visível ou nome acessível da área pública que cite
 * absorvente, menstruação, fluxo, cólica etc. precisa de uma chave aqui.
 * String explícita escrita direto no JSX é bug.
 */
import { ABSORVENTES_POR_KIT } from '../config/kit';

export const termos = {
  // Botão do cabeçalho: mostra a AÇÃO que acontece ao tocar, não o estado.
  'cabecalho.botao': { normal: 'Modo discreto', discreto: 'Modo normal' },

  'menu.absorvente': { normal: 'Preciso de absorvente', discreto: 'Preciso de um kit' },
  'menu.higiene': { normal: 'Preciso me higienizar', discreto: 'Encontrar banheiro' },
  'menu.cuidados': { normal: 'Dúvidas sobre cuidados', discreto: 'Cuidados pessoais' },
  'menu.sintomas': { normal: 'Tenho dúvidas sobre sintomas', discreto: 'Informações de saúde' },
  'menu.barreira': { normal: 'Não consegui atendimento', discreto: 'Relatar dificuldade' },

  // Tela Encontrar kit (/kits): só o <h1> é explícito (docs/telas/encontrar-kit.md, seção 3).
  'kits.titulo': { normal: 'Encontrar absorventes', discreto: 'Encontrar kits' },

  // Detalhe do ponto, cartão "Kits neste ponto" (pedido da usuária em 17/12).
  // Versão discreta "Kit com N itens" decidida pela usuária em 17/12.
  'ponto.kit.conteudo': {
    normal: `Kit com ${ABSORVENTES_POR_KIT} absorventes`,
    discreto: `Kit com ${ABSORVENTES_POR_KIT} itens`,
  },

  // D24 (decidida pela usuária em 17/12): "Kit reservado!", como no mock.
  // O README ainda cita "Kit menstrual reservado" na tabela do modo discreto.
  'reserva.confirmada': { normal: 'Kit reservado!', discreto: 'Reserva confirmada' },

  // Nome acessível de ícone de produto quando ele aparecer sozinho, sem texto ao lado.
  'icone.produto': { normal: 'absorvente', discreto: 'caixa' },
} as const satisfies Record<string, { normal: string; discreto: string }>;

export type ChaveTermo = keyof typeof termos;
