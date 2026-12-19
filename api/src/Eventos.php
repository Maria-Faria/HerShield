<?php
declare(strict_types=1);

namespace HerShield;

use PDO;

/**
 * Eventos agregáveis do painel. Só tipo, ponto (quando faz sentido) e data:
 * sem texto de busca, bairro, IP ou aparelho (D16). criado_em na hora cheia.
 */
final class Eventos
{
    public const TIPOS = ['busca_sem_opcao', 'reserva_sem_estoque'];

    public static function registrar(PDO $pdo, string $tipo, ?int $pontoId = null): void
    {
        if (!in_array($tipo, self::TIPOS, true)) {
            throw new \InvalidArgumentException('tipo_evento_invalido');
        }
        // Hora cheia em UTC, como relatos.criado_em: o minuto exato, cruzado com o
        // access log (IP e horário), ligaria o evento a quem buscou.
        $pdo->prepare("INSERT INTO eventos (tipo, ponto_id, criado_em)
                       VALUES (?, ?, DATE_FORMAT(UTC_TIMESTAMP(), '%Y-%m-%d %H:00:00'))")
            ->execute([$tipo, $pontoId]);
    }
}
