/**
 * Configuração da reserva compartilhada com a API.
 *
 * TTL_RESERVA_MIN: quantos minutos uma reserva segura o kit. Tem de ser o
 * mesmo valor da variável TTL_RESERVA_MIN do .env da API (hoje 30). As telas
 * usam só esta constante, nunca um "30" escrito no JSX: se a API mudar, muda
 * aqui e a tela continua dizendo a verdade. Quando o endpoint de reserva
 * existir, este valor pode passar a vir da resposta da API.
 */
export const TTL_RESERVA_MIN = 30;
