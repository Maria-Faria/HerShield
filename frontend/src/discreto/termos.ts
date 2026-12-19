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
  // Retirada no balcão detectada pela consulta POST /api/reservas/status (pedido da usuária, 19/12).
  'reserva.retirada': { normal: 'Kit retirado!', discreto: 'Retirada concluída' },
  'reserva.retirada-texto': { normal: 'Obrigada por usar o HerShield.', discreto: 'O código não vale mais.' },
  'inicio.retirada-aviso': { normal: 'Kit retirado! Obrigada por usar o HerShield.', discreto: 'Retirada concluída.' },

  // Títulos dos artigos de /cuidados (src/dados/artigos.ts, página nova da usuária, 18/12).
  // O título é como um item de menu: segue o dicionário. Versões revisadas pelo curador (aprovadas em 18/12).
  'artigo.como-usar': { normal: 'Como usar um absorvente?', discreto: 'Como usar o produto?' },
  'artigo.como-descartar': { normal: 'Como descartar produtos menstruais?', discreto: 'Como descartar o produto?' },
  'artigo.quando-trocar': { normal: 'Quando trocar o absorvente?', discreto: 'Quando trocar o produto?' },
  'artigo.roupas': { normal: 'Que roupas usar durante a menstruação?', discreto: 'Que roupas usar nesses dias?' },
  'artigo.higiene': { normal: 'Como cuidar da higiene íntima?', discreto: 'Como cuidar da higiene?' },
  'artigo.tipos': { normal: 'Tipos de produtos menstruais', discreto: 'Tipos de produto' },
  'artigo.evitar': { normal: 'O que evitar durante a menstruação', discreto: 'O que evitar nesses dias?' },
  'artigo.alimentacao': { normal: 'Alimentação durante a menstruação', discreto: 'Alimentação nesses dias' },
  'artigo.ciclo': { normal: 'Como monitorar seu ciclo menstrual', discreto: 'Como acompanhar o ciclo?' },

  // Início: atalho para a reserva aberta (pedido da usuária, 18/12). Já é neutro nos dois modos.
  'inicio.minha-reserva': { normal: 'Ver minha reserva', discreto: 'Ver minha reserva' },

  // Tela de sintomas (/saude, Screens/symptoms.png). Versões discretas pendentes de revisão do curador.
  'saude.titulo': { normal: 'Dúvidas sobre sintomas', discreto: 'Informações de saúde' },
  'sintoma.colicas': { normal: 'Cólicas menstruais', discreto: 'Dor nesses dias' },
  'sintoma.sangramento-intenso': { normal: 'Sangramento intenso', discreto: 'Perda de sangue intensa' },
  'sintoma.escape': { normal: 'Sangramento de escape', discreto: 'Escape fora do período' },
  'sintoma.irregular': { normal: 'Menstruação irregular', discreto: 'Ciclo irregular' },

  // Nome acessível de ícone de produto quando ele aparecer sozinho, sem texto ao lado.
  'icone.produto': { normal: 'absorvente', discreto: 'caixa' },
} as const satisfies Record<string, { normal: string; discreto: string }>;

export type ChaveTermo = keyof typeof termos;
