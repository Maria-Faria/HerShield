<?php
declare(strict_types=1);

// Cron diário de retenção (dados mínimos), com os comandos de
// database/README.md: reservas finalizadas (7 dias), relatos rejeitados e
// pendentes (30 dias), texto de relatos moderados (90 dias), eventos
// (180 dias) e rate limit (24 h). Agendamento no cPanel (ajuste o caminho):
//   15 3 * * * /usr/local/bin/php /home/CONTA/hershield-api/cron/limpar.php >/dev/null 2>&1
// Só roda na linha de comando. A saída tem só o nome de cada passo e o
// número de linhas afetadas.
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
require dirname(__DIR__) . '/src/bootstrap.php';
exit(\HerShield\Manutencao::rodarCli('limpar', [\HerShield\Manutencao::class, 'limpar']));
