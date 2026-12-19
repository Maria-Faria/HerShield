<?php
declare(strict_types=1);

/**
 * Bootstrap comum da API e dos crons: autoload, fuso e erros.
 *
 * Nada aqui lê segredos: isso é de Config::carregar(), que falha fechado.
 */

ini_set('display_errors', '0');
ini_set('log_errors', '1');
error_reporting(E_ALL);
// Stack traces sem os argumentos das funções (um código ou pepper passado como
// argumento nunca aparece num trace).
ini_set('zend.exception_ignore_args', '1');

// Horário de exibição e "aberto agora". O banco fala UTC (SET time_zone na
// conexão); o php.ini do XAMPP vem com Europe/Berlin.
date_default_timezone_set('America/Sao_Paulo');

spl_autoload_register(static function (string $classe): void {
    $prefixo = 'HerShield\\';
    if (strncmp($classe, $prefixo, strlen($prefixo)) !== 0) {
        return;
    }
    $relativo = str_replace('\\', '/', substr($classe, strlen($prefixo)));
    $arquivo = __DIR__ . '/' . $relativo . '.php';
    if (is_file($arquivo)) {
        require $arquivo;
    }
});
