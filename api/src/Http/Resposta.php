<?php
declare(strict_types=1);

namespace HerShield\Http;

/**
 * Saída JSON com os headers de segurança da skill privacidade-dados-minimos.
 * Os headers ficam SÓ aqui (não no .htaccess), para não saírem duplicados.
 */
final class Resposta
{
    /**
     * @param array<string,mixed>|null $corpo
     * @param array<string,string> $headers
     */
    public static function json(int $status, ?array $corpo, array $headers = []): void
    {
        http_response_code($status);
        self::headersSeguranca();
        foreach ($headers as $nome => $valor) {
            header($nome . ': ' . $valor);
        }
        if ($corpo === null) {
            return;
        }
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($corpo, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    }

    public static function erro(int $status, string $codigo, array $headers = [], array $extra = []): void
    {
        self::json($status, ['erro' => $codigo] + $extra, $headers);
    }

    private static function headersSeguranca(): void
    {
        header_remove('X-Powered-By');
        header('X-Content-Type-Options: nosniff');
        header('Referrer-Policy: no-referrer');
        header('X-Frame-Options: DENY');
        header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'; base-uri 'none'");
        // Disponível muda a cada reserva, e a resposta da reserva leva o código.
        header('Cache-Control: no-store');
        if (\HerShield\Seguranca::viaHttps($_SERVER)) {
            header('Strict-Transport-Security: max-age=31536000');
        }
    }
}
