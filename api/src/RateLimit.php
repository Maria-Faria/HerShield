<?php
declare(strict_types=1);

namespace HerShield;

use HerShield\Http\ErroHttp;
use PDO;

/**
 * Rate limit por ação em `tentativas_codigo` (ip_hash, acao, janela).
 * Conta ANTES de qualquer outra consulta, inclusive com corpo malformado.
 * Os limites são os da skill privacidade-dados-minimos; não afrouxe para um
 * teste passar (os testes usam IPs de loopback diferentes).
 */
final class RateLimit
{
    /**
     * acao => [limite, janela em segundos]
     * - reserva: só reservas CRIADAS (decisão da usuária, 18/12: CGNAT). É
     *   conferida e incrementada dentro da transação da reserva (Reservas::criar),
     *   então uma recusa (409, 404, 400) faz rollback e não gasta a cota.
     * - reserva_tentativa: toda tentativa de POST /api/reservas, antes de tudo,
     *   para segurar abuso.
     */
    public const LIMITES = [
        'reserva'      => [2, 30 * 60],
        'reserva_tentativa' => [10, 10 * 60],
        // POST /api/reservas/status: o app consulta ao abrir telas, ao voltar à aba
        // e a cada 30 s na tela da reserva (~20 em 10 min); 30 ainda impede varrer códigos.
        'status'       => [30, 10 * 60],
        'cancelamento' => [5, 10 * 60],
        'validacao'    => [20, 10 * 60],
        'relato'       => [5, 10 * 60],
        'login'        => [10, 10 * 60],
        'evento'       => [10, 10 * 60],
    ];

    public function __construct(private PDO $pdo, private string $ipHash)
    {
    }

    /** Registra a tentativa e lança 429 `limite` se passou do limite. */
    public function registrar(string $acao, ?int $agora = null): void
    {
        [$limite, $segundos] = self::LIMITES[$acao];
        $agora ??= time();
        $inicio = intdiv($agora, $segundos) * $segundos;
        $janela = gmdate('Y-m-d H:i:s', $inicio);

        $this->pdo->prepare(
            'INSERT INTO tentativas_codigo (ip_hash, acao, janela, contagem) VALUES (?, ?, ?, 1)
             ON DUPLICATE KEY UPDATE contagem = contagem + 1'
        )->execute([$this->ipHash, $acao, $janela]);

        // Leitura com lock (a linha já está travada pelo upsert): não fixa snapshot
        // quando roda dentro da transação da reserva.
        $st = $this->pdo->prepare('SELECT contagem FROM tentativas_codigo WHERE ip_hash = ? AND acao = ? AND janela = ? FOR UPDATE');
        $st->execute([$this->ipHash, $acao, $janela]);
        $contagem = (int) $st->fetchColumn();

        if ($contagem > $limite) {
            $restante = max(1, $inicio + $segundos - $agora);
            throw new ErroHttp(429, 'limite', ['Retry-After' => (string) $restante]);
        }
    }
}
