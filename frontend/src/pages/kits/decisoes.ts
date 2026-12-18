/**
 * Decisões da tela "Encontrar kit" (docs/telas/encontrar-kit.md, seção 11),
 * todas decididas pela usuária em 17/12: D11 a D18 confirmam os padrões da
 * especificação. Para mudar uma decisão, mude só aqui.
 *
 * Nenhum texto deste arquivo é explícito: todos valem nos dois modos.
 * O único texto da tela que muda no modo discreto é o <h1> (`kits.titulo`
 * em src/discreto/termos.ts).
 */

/** D11 (decidido pela usuária em 17/12): o catálogo só tem nome e bairro. Mostra o nome e "Bairro {bairro}" (sem rua inventada). */
export const D11_LINHA_ENDERECO = (bairro: string) => `Bairro ${bairro}`;

/**
 * D12 (decidido pela usuária em 17/12): "Aberto agora · fecha às 18h". O briefing pede "Aberto agora" / "Fechado agora" e o
 * próximo horário. `destaque` vai em negrito; `detalhe` em peso normal.
 */
export const D12_HORARIO = {
  aberto: (fecha: string) => ({ destaque: 'Aberto agora', detalhe: `fecha às ${fecha}` }),
  // A especificação sugere "Aberto 24 horas"; mantemos "Aberto agora" na frente
  // para cumprir a regra do briefing de sempre dizer "Aberto agora".
  aberto24h: { destaque: 'Aberto agora', detalhe: '24 horas' },
  fechado: (quando: string, abre: string) => ({ destaque: 'Fechado agora', detalhe: `abre ${quando} às ${abre}` }),
  fechadoSemPrevisao: { destaque: 'Fechado agora', detalhe: 'sem horário previsto' },
} as const;

/**
 * D13 (decidido pela usuária em 17/12): por que o ponto aparece na lista
 * (linha curta abaixo do horário). `cidade` ("Na cidade buscada") cobre a
 * busca pelo nome da cidade, em que "Em outro bairro" soaria errado; também
 * aprovado pela usuária em 17/12.
 */
export const D13_MOTIVO = {
  bairro: 'No bairro buscado',
  nome: 'Nome parecido com a busca',
  cidade: 'Na cidade buscada',
  outroBairro: 'Em outro bairro',
  semBuscaAbertoComKits: 'Aberto agora e com kits',
} as const;

/**
 * D14 (decidido pela usuária em 17/12): lista ao abrir e proximidade simulada. Sem busca, mostra todos os pontos
 * que passam pelo filtro. Com busca, ordena por nível de proximidade (bairro,
 * nome, cidade/outros), depois aberto antes de fechado, mais kits antes de
 * menos e nome. Nunca mostra distância: o app não sabe onde a pessoa está.
 */
export const D14_NIVEL = { bairro: 0, nome: 1, cidade: 2, outroBairro: 3 } as const;

/** D15 (decidido pela usuária em 17/12): aviso + "Relatar dificuldade". Canal de apoio simulado, sem telefone ou e-mail inventados. */
export const D15_CANAL_APOIO = {
  titulo: 'Canal de apoio (simulado)',
  texto: 'Este canal é fictício e existe só para a demonstração.',
  botao: 'Relatar dificuldade',
} as const;

/**
 * D16 (decidido pela usuária em 17/12): contagem agregada da barreira "sem
 * opção" (nenhum ponto tem kits). Conta SÓ o número de tentativas, sem o texto
 * da busca e sem o bairro. Chamada uma vez por visita à tela nesse estado.
 *
 * Hoje NÃO faz nada: a API ainda não existe e esta tela não faz chamada de
 * rede. Endpoint proposto (pendente com backend-php e orquestrador):
 *   POST /api/tentativas-sem-opcao   corpo: { "necessidade": "kit" }
 * Sem o texto da busca, sem bairro e sem identificador de aparelho.
 */
export function registrarTentativaSemOpcao(): void {
  // no-op até existir o endpoint.
}

/**
 * D17 (decidido pela usuária em 17/12): "Ver detalhes" NÃO escolhe o ponto
 * (ver não é escolher). A escolha é a ação "Escolher este ponto" na tela do
 * ponto.
 */
export const D17_VER_DETALHES_ESCOLHE = false;

/**
 * D18 (decidido pela usuária em 17/12): sem título visível acima do campo; o
 * rótulo fica visualmente oculto (sr-only), igual ao placeholder.
 */
export const D18_ROTULO_BUSCA_VISIVEL = false;
export const ROTULO_BUSCA = 'Cidade, bairro ou local';
