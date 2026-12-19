<?php
declare(strict_types=1);

namespace HerShield;

/**
 * Código de retirada e chave do IP (skills regras-estoque e
 * privacidade-dados-minimos). Os peppers chegam já validados pelo Config:
 * nada aqui lê getenv().
 */
final class Seguranca
{
    public const DIGITOS_CODIGO = 6;

    /** IPs fixos do proxy reverso, se houver (confirmar no plano). Vazio = sem proxy. */
    public const PROXIES_CONFIAVEIS = [];

    /** CSPRNG. Nunca rand, mt_rand, uniqid nem microtime. */
    public static function gerarCodigo(): string
    {
        return str_pad((string) random_int(0, 999999), self::DIGITOS_CODIGO, '0', STR_PAD_LEFT);
    }

    /** Aceita "482913", "482 913" ou "482-913"; null se não forem 6 dígitos. */
    public static function normalizarCodigo(mixed $entrada): ?string
    {
        if (!is_string($entrada) || strlen($entrada) > 32) {
            return null;
        }
        $c = preg_replace('/[\s-]/', '', $entrada);
        return is_string($c) && preg_match('/^\d{6}$/D', $c) ? $c : null;
    }

    public static function hashCodigo(string $codigoNormalizado, string $pepperHex): string
    {
        return hash_hmac('sha256', $codigoNormalizado, (string) hex2bin($pepperHex));
    }

    /** IP do cliente: só REMOTE_ADDR (X-Forwarded-For só atrás de proxy confiável). */
    public static function ipCliente(): string
    {
        $remoto = (string) ($_SERVER['REMOTE_ADDR'] ?? '');
        if ($remoto !== '' && in_array($remoto, self::PROXIES_CONFIAVEIS, true)) {
            $lista = array_map('trim', explode(',', (string) ($_SERVER['HTTP_X_FORWARDED_FOR'] ?? '')));
            $ultimo = end($lista);
            if (is_string($ultimo) && filter_var($ultimo, FILTER_VALIDATE_IP)) {
                return $ultimo;
            }
        }
        return $remoto;
    }

    /** 127.0.0.0/8, ::1 ou IPv4 de loopback mapeado em IPv6. */
    public static function ehLoopback(string $ip): bool
    {
        if (!filter_var($ip, FILTER_VALIDATE_IP)) {
            return false;
        }
        return inet_pton($ip) === inet_pton('::1') || str_starts_with(self::chaveIp($ip), '127.');
    }

    /**
     * A requisição chegou por HTTPS? HTTPS=on do Apache, ou X-Forwarded-Proto
     * só quando vem de um proxy confiável (PROXIES_CONFIAVEIS).
     * @param array<string,mixed> $server
     */
    public static function viaHttps(array $server): bool
    {
        $https = (string) ($server['HTTPS'] ?? '');
        if ($https !== '' && strtolower($https) !== 'off') {
            return true;
        }
        $remoto = (string) ($server['REMOTE_ADDR'] ?? '');
        return in_array($remoto, self::PROXIES_CONFIAVEIS, true)
            && strtolower((string) ($server['HTTP_X_FORWARDED_PROTO'] ?? '')) === 'https';
    }

    /** HTTP simples só é aceito de loopback (desenvolvimento local). */
    public static function exigeHttps(array $server): bool
    {
        return !self::viaHttps($server) && !self::ehLoopback((string) ($server['REMOTE_ADDR'] ?? ''));
    }

    /** IPv4 → o endereço; IPv4 mapeado → IPv4; IPv6 → prefixo /64. */
    public static function chaveIp(string $ip): string
    {
        if (!filter_var($ip, FILTER_VALIDATE_IP)) {
            return 'ip_invalido';
        }
        $bin = (string) inet_pton($ip);
        if (strlen($bin) === 4) {
            return (string) inet_ntop($bin);
        }
        if (strncmp($bin, str_repeat("\0", 10) . "\xff\xff", 12) === 0) {
            return (string) inet_ntop(substr($bin, 12));
        }
        return inet_ntop(substr($bin, 0, 8) . str_repeat("\0", 8)) . '/64';
    }

    public static function ipHash(string $ip, string $rateLimitPepperHex): string
    {
        return hash_hmac('sha256', self::chaveIp($ip), (string) hex2bin($rateLimitPepperHex));
    }
}
