/**
 * Textos e decisões da tela de reserva (docs/telas/reserva.md, seção 10:
 * D24 a D32 decididas pela usuária em 17/12). Todos neutros nos dois modos; o
 * único texto que muda no modo discreto é o título (`reserva.confirmada` em
 * src/discreto/termos.ts). Para mudar um texto, mude só aqui.
 */

/** Aviso único quando faltarem 5 minutos (pedido do coordenador; sem anúncio a cada segundo). */
export const AVISO_MINUTOS = 5;

export const TEXTOS_RESERVA = {
  codigoTitulo: 'Código de retirada',
  codigoOcultoSr: 'Código oculto',
  validoAte: 'Válido até',
  usoUnico: 'Uso único',
  instrucao: 'Mostre o código na recepção',
  // M6 (briefing §3.4): limite do código. Neutro nos dois modos. Aprovado pela usuária em 18/12.
  limiteDemo: 'Código válido só nesta demonstração. Sem vínculo com o Meu SUS Digital ou programas públicos.',
  mostrar: 'Mostrar código',
  ocultar: 'Ocultar código',
  cancelar: 'Cancelar reserva',

  // D26: confirmação antes de cancelar. Neutro: "kit" vale nos dois modos.
  dialogoTitulo: 'Cancelar a reserva?',
  dialogoTexto: 'O kit volta a ficar disponível para outras pessoas.',
  dialogoConfirmar: 'Sim, cancelar',
  dialogoManter: 'Não, manter reserva',
  // Integração com a API (18/12): falha de rede ou do servidor ao cancelar.
  erroCancelar: 'Não foi possível cancelar agora. A reserva continua ativa. Tente de novo.',

  // Estados sem reserva ativa (D27 e D28).
  expiradaTitulo: 'Reserva expirada',
  expiradaTexto: 'O código não vale mais. O kit voltou para o ponto.',
  canceladaTitulo: 'Reserva cancelada',
  canceladaTexto: 'O kit voltou para o ponto.',
  // 404 codigo_invalido na consulta de status (19/12).
  invalidaTitulo: 'Código não vale mais',
  invalidaTexto: 'Este código não é mais válido. Se precisar, faça uma nova reserva.',
  vazioTitulo: 'Nenhuma reserva aberta',
  vazioTexto: 'Não há reserva aberta nesta página. Ao recarregar, a reserva some deste aparelho.',
  reservarDeNovo: 'Reservar de novo',
  verPonto: 'Ver o ponto',
  irInicio: 'Ir para o início',

  // Anúncios (aria-live polite). O contador visível (D29) não é anunciado.
  jaExistia: 'Você já tem uma reserva aberta. Esta é a mesma reserva.',
  anuncioFaltam: 'Faltam 5 minutos para a reserva expirar.',
  anuncioExpirou: 'A reserva expirou. O kit voltou para o ponto.',
  anuncioCancelada: 'Reserva cancelada. O kit voltou para o ponto.',
  anuncioInvalida: 'O código não é mais válido.',
  anuncioVisivel: 'Código visível.',
  anuncioOculto: 'Código oculto.',
} as const;
