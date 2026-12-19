<?php
declare(strict_types=1);

namespace HerShield\Http;

final class Requisicao
{
    public const CORPO_MAX_BYTES = 4096;

    public function __construct(
        public readonly string $metodo,
        public readonly string $caminho,
        public readonly string $query,
        public readonly string $origem,
        private readonly string $contentType,
        private readonly \Closure $lerCorpo,
    ) {
    }

    public static function atual(): self
    {
        $uri = (string) ($_SERVER['REQUEST_URI'] ?? '/');
        $caminho = (string) (parse_url($uri, PHP_URL_PATH) ?? '/');
        $caminho = $caminho === '/' ? '/' : rtrim($caminho, '/');
        return new self(
            strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET')),
            $caminho,
            (string) ($_SERVER['QUERY_STRING'] ?? ''),
            (string) ($_SERVER['HTTP_ORIGIN'] ?? ''),
            (string) ($_SERVER['CONTENT_TYPE'] ?? $_SERVER['HTTP_CONTENT_TYPE'] ?? ''),
            static fn (): string => (string) file_get_contents('php://input', false, null, 0, self::CORPO_MAX_BYTES + 1),
        );
    }

    /**
     * Exige Content-Type application/json: isso força o preflight do CORS em
     * outra origem (um <form> de outro site não consegue postar aqui).
     * Roda ANTES do rate limit, para que outro site não gaste a cota da usuária.
     * @throws ErroHttp 415 tipo_nao_suportado
     */
    public function exigirJson(): void
    {
        if (!preg_match('#^application/json\s*(;|$)#i', $this->contentType)) {
            throw new ErroHttp(415, 'tipo_nao_suportado');
        }
    }

    /**
     * Origem da própria API ("http://127.0.0.1:8000"), para aceitar o Origin
     * que o navegador manda em POST de mesma origem.
     */
    public static function propriaOrigem(): string
    {
        $esquema = \HerShield\Seguranca::viaHttps($_SERVER) ? 'https' : 'http';
        return $esquema . '://' . (string) ($_SERVER['HTTP_HOST'] ?? '');
    }

    /**
     * Corpo JSON como objeto (array associativo). Corpo vazio = {}.
     * @return array<string,mixed>
     * @throws ErroHttp 415 tipo_nao_suportado, 413 corpo_grande, 400 requisicao_invalida
     */
    public function corpoJson(): array
    {
        $this->exigirJson();
        $bruto = ($this->lerCorpo)();
        if (strlen($bruto) > self::CORPO_MAX_BYTES) {
            throw new ErroHttp(413, 'corpo_grande');
        }
        if (trim($bruto) === '') {
            return [];
        }
        try {
            $dados = json_decode($bruto, false, 4, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            throw new ErroHttp(400, 'requisicao_invalida');
        }
        if (!$dados instanceof \stdClass) {
            throw new ErroHttp(400, 'requisicao_invalida');
        }
        return (array) $dados;
    }
}
