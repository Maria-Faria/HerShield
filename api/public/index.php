<?php
declare(strict_types=1);

/**
 * Front controller da API do HerShield.
 *
 * O código fica fora da pasta pública: localmente em api/src; na HostGator,
 * de preferência fora de public_html (HERSHIELD_API_SRC, via SetEnv) ou em
 * public_html/api/src protegido pelo .htaccess de lá.
 */
$src = getenv('HERSHIELD_API_SRC') ?: null;
foreach ([$src, __DIR__ . '/../src', __DIR__ . '/src'] as $dir) {
    if (is_string($dir) && is_file($dir . '/bootstrap.php')) {
        require $dir . '/bootstrap.php';
        \HerShield\App::executar();
        return;
    }
}
error_log('config_invalida: src da API não encontrado');
http_response_code(500);
header('Content-Type: application/json; charset=utf-8');
echo '{"erro":"erro_interno"}';
