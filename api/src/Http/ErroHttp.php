<?php
declare(strict_types=1);

namespace HerShield\Http;

/**
 * Recusa esperada, com código estável para o front. Nunca leva detalhe
 * interno nem dado da usuária.
 */
final class ErroHttp extends \RuntimeException
{
    /**
     * @param array<string,string> $headers
     * @param array<string,int|string> $extra campos a mais no corpo (só valores agregados, nunca dado da usuária)
     */
    public function __construct(
        public readonly int $status,
        public readonly string $erro,
        public readonly array $headers = [],
        public readonly array $extra = [],
    ) {
        parent::__construct($erro, $status);
    }
}
