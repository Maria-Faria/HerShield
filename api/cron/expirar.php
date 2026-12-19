<?php
declare(strict_types=1);

// Cron de 5 em 5 minutos: expira reservas vencidas e apaga janelas de rate
// limit com mais de 24 h. Agendamento no cPanel (ajuste o caminho):
//   */5 * * * * /usr/local/bin/php /home/CONTA/hershield-api/cron/expirar.php >/dev/null 2>&1
// Só roda na linha de comando. A saída tem só o nome de cada passo e o
// número de linhas afetadas. A correção não depende dele: a leitura já usa
// expira_em > NOW().
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
require dirname(__DIR__) . '/src/bootstrap.php';
exit(\HerShield\Manutencao::rodarCli('expirar', [\HerShield\Manutencao::class, 'expirar']));
