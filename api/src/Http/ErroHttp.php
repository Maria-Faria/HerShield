<?php
declare(strict_types=1);

namespace HerShield\Http;

/**
 * Recusa esperada, com código estável para o front. Nunca leva detalhe
 * interno nem dado da usuária.
 */
final class ErroHttp extends \RuntimeException
{
    /** @param array<string,string> $headers */
    public function __construct(
        public readonly int $status,
        public readonly string $erro,
        public readonly array $headers = [],
    ) {
        parent::__construct($erro, $status);
    }
}
