<?php
declare(strict_types=1);

namespace HerShield;

use PDO;

final class Db
{
    /** @param array<string,mixed> $cfg */
    public static function conectar(array $cfg): PDO
    {
        $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $cfg['db_host'], $cfg['db_port'], $cfg['db_name']);
        $pdo = new PDO($dsn, $cfg['db_user'], $cfg['db_pass'], [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_EMULATE_PREPARES   => false,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_STRINGIFY_FETCHES  => false,
        ]);
        // UTC em toda conexão: NOW() e os DATETIME do banco falam UTC.
        $pdo->exec("SET time_zone = '+00:00'");
        // Modo estrito: negativo em UNSIGNED vira erro, não 0.
        $pdo->exec("SET SESSION sql_mode = 'STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION'");
        return $pdo;
    }

    /** Código de erro do servidor MySQL (1062, 1213...), ou null. */
    public static function codigoMysql(\Throwable $e): ?int
    {
        if ($e instanceof \PDOException && isset($e->errorInfo[1])) {
            return (int) $e->errorInfo[1];
        }
        return null;
    }

    /** "2026-12-18 14:30:00" (UTC do banco) → "2026-12-18T14:30:00Z". */
    public static function isoUtc(string $datetime): string
    {
        return (new \DateTimeImmutable($datetime, new \DateTimeZone('UTC')))->format('Y-m-d\TH:i:s\Z');
    }
}
