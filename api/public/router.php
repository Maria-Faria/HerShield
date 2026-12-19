<?php
/**
 * Roteador para o servidor embutido do PHP (o php -S ignora o .htaccess):
 *   C:\xampp\php\php.exe -S 127.0.0.1:8000 -t api/public api/public/router.php
 * Tudo vai para o index.php; nenhum arquivo é servido direto.
 */
require __DIR__ . '/index.php';
