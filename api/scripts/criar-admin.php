<?php
declare(strict_types=1);

// Cria um administrador a partir de um hash pronto (não recebe senha).
//
// 1. Gere o hash sem eco (PowerShell ou cmd):
//      C:\xampp\php\php.exe database\scripts\gerar-hash-admin.php
// 2. Rode este script e cole o hash quando ele pedir (o hash não vai para a
//    linha de comando nem para o histórico do terminal):
//      C:\xampp\php\php.exe api\scripts\criar-admin.php --email=admin@demo.invalid
//      C:\xampp\php\php.exe api\scripts\criar-admin.php --email=balcao@demo.invalid --ponto=01
//    Sem --ponto = admin geral (todos os pontos). Com --ponto = só aquele ponto.
//    Sem --email, o script pede o e-mail pela entrada (e fica fora do histórico).
//    Aceita só bcrypt com custo 10 ou mais, ou argon2i/argon2id.
//
// Usa o DB_* do .env (o usuário hershield_app basta). Não imprime o hash, a
// senha nem credenciais; só o id criado.
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
require dirname(__DIR__) . '/src/bootstrap.php';

use HerShield\Config;
use HerShield\Db;
use HerShield\Pontos;

$opts = getopt('', ['email:', 'ponto:']);
if (is_string($opts['email'] ?? null)) {
    $email = trim($opts['email']);
} else {
    fwrite(STDERR, "E-mail do admin:\n");
    $email = trim((string) fgets(STDIN));
}
if ($email === '' || strlen($email) > 191 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    fwrite(STDERR, "uso: criar-admin.php [--email=<e-mail>] [--ponto=<id do ponto>]  (e-mail inválido)\n");
    exit(2);
}
$ponto = null;
if (isset($opts['ponto'])) {
    $ponto = Pontos::idInterno(is_string($opts['ponto']) ? $opts['ponto'] : null);
    if ($ponto === null) {
        fwrite(STDERR, "--ponto inválido\n");
        exit(2);
    }
}

fwrite(STDERR, "Cole o hash gerado por gerar-hash-admin.php e tecle Enter:\n");
$hash = trim((string) fgets(STDIN));
$info = password_get_info($hash);
$aceito = strlen($hash) <= 255 && (
    ($info['algoName'] === 'bcrypt' && (int) ($info['options']['cost'] ?? 0) >= 10)
    || in_array($info['algoName'], ['argon2i', 'argon2id'], true)
);
if (!$aceito) {
    fwrite(STDERR, "aceito só hash bcrypt (custo 10 ou mais) ou argon2 de password_hash(); nada foi gravado\n");
    exit(2);
}

try {
    $pdo = Db::conectar(Config::carregar(false));
    if ($ponto !== null) {
        $st = $pdo->prepare('SELECT COUNT(*) FROM pontos_apoio WHERE id = ?');
        $st->execute([$ponto]);
        if ((int) $st->fetchColumn() === 0) {
            fwrite(STDERR, "ponto inexistente\n");
            exit(2);
        }
    }
    $pdo->prepare('INSERT INTO administradores (email, senha_hash, ponto_id) VALUES (?, ?, ?)')
        ->execute([$email, $hash, $ponto]);
    echo 'admin criado (id ' . (int) $pdo->lastInsertId() . ', ' . ($ponto === null ? 'todos os pontos' : 'ponto ' . Pontos::idPublico($ponto)) . ")\n";
    exit(0);
} catch (PDOException $e) {
    fwrite(STDERR, Db::codigoMysql($e) === 1062 ? "já existe admin com esse e-mail\n" : "falha no banco (sql=" . (Db::codigoMysql($e) ?? '-') . ")\n");
    exit(1);
}
