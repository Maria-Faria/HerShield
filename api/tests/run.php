<?php
declare(strict_types=1);

/**
 * Testes da API pública (fase 1), contra o banco `hershield` LOCAL.
 *
 *   PowerShell:  $env:HERSHIELD_TESTES = "1"; C:\xampp\php\php.exe api\tests\run.php
 *   Git Bash:    HERSHIELD_TESTES=1 /c/xampp/php/php.exe api/tests/run.php
 *   Só unidade (sem banco nem rede): acrescente --unidade
 *
 * Trava: só roda pela linha de comando, com HERSHIELD_TESTES=1 e com
 * DB_HOST = localhost ou 127.0.0.1. Os testes criam e apagam dados e
 * mexem em AUTO_INCREMENT: nunca aponte para outro banco.
 *
 * - Peppers TEMPORÁRIOS gerados aqui, em memória, e passados só aos processos
 *   de teste por variável de ambiente. O .env não é lido para eles nem alterado.
 * - Sobe e para sozinho os servidores `php -S` (portas 8000 a 8010).
 * - Cria pontos de teste "QA API ..." e, no fim (mesmo com erro), apaga tudo o
 *   que criou e devolve os AUTO_INCREMENT: o banco volta a 10 pontos, 95 kits,
 *   0 reservas.
 * - Nenhuma credencial nem código é impresso.
 *
 * Numeração "caso N" = tabela de casos obrigatórios da skill regras-estoque.
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
if (getenv('HERSHIELD_TESTES') !== '1') {
    fwrite(STDERR, "abortado: defina HERSHIELD_TESTES=1 para rodar os testes (só no banco local)\n");
    exit(2);
}

const RAIZ = __DIR__ . '/../..';
require RAIZ . '/api/src/bootstrap.php';
require __DIR__ . '/lib.php';
require __DIR__ . '/unidade.php';
require __DIR__ . '/admin.php';

use HerShield\Config;
use HerShield\Db;
use HerShield\Horario;
use HerShield\Http\ErroHttp;
use HerShield\Reservas;
use HerShield\Seguranca;

$TMP = sys_get_temp_dir() . '/hs-api-testes-' . bin2hex(random_bytes(4));
mkdir($TMP);
$LOG_ERRO = "{$TMP}/php-erro.log";
$LOG_SAIDA = "{$TMP}/servidor.log";
$LOG_CRON = "{$TMP}/cron.log";
touch($LOG_ERRO);
mkdir("{$TMP}/sessoes");
// Sessões do painel num diretório temporário desta execução (apagado no fim).
Servidores::$ini = ['session.save_path=' . $TMP . '/sessoes'];

// ---------------------------------------------------------------- ambiente
$PEPPER_CODIGO = pepperAleatorio();
$PEPPER_RATE = pepperAleatorio();

if (in_array('--unidade', $argv, true)) {
    testesUnidade($PEPPER_CODIGO);
    limparTmp($TMP);
    $total = Teste::$ok + count(Teste::$falhas);
    echo "\nResultado (unidade): " . Teste::$ok . "/{$total} ok, " . count(Teste::$falhas) . " falha(s)\n";
    foreach (Teste::$falhas as $f) {
        echo "  - {$f}\n";
    }
    exit(Teste::$falhas === [] ? 0 : 1);
}

putenv("CODIGO_PEPPER={$PEPPER_CODIGO}");
putenv("RATE_LIMIT_PEPPER={$PEPPER_RATE}");
$cfg = Config::carregar();                    // lê DB_* do .env; peppers vêm do ambiente acima
if (!in_array(strtolower($cfg['db_host']), ['localhost', '127.0.0.1'], true)) {
    fwrite(STDERR, "abortado: os testes só rodam com DB_HOST = localhost ou 127.0.0.1\n");
    limparTmp($TMP);
    exit(2);
}
if (strtolower($cfg['db_user']) === 'root') {
    fwrite(STDERR, "abortado: os testes não rodam com root\n");
    limparTmp($TMP);
    exit(2);
}
$pdo = Db::conectar($cfg);
try {
    // MySQL 8 guarda AUTO_INCREMENT do information_schema em cache; sem isto a foto sai velha.
    $pdo->exec('SET SESSION information_schema_stats_expiry = 0');
} catch (PDOException) {
    // MySQL 5.7 / MariaDB não têm a variável (e não fazem cache).
}

/** Ambiente completo para os processos filhos, sem os peppers (cada teste escolhe). */
$ENV_BASE = [];
foreach (getenv() as $k => $v) {
    if (!in_array($k, ['CODIGO_PEPPER', 'RATE_LIMIT_PEPPER', 'HERSHIELD_ENV_PATH', 'SESSION_SAVE_PATH'], true)) {
        $ENV_BASE[$k] = $v;
    }
}
// Sessões no diretório temporário, mesmo que o .env local defina outro.
$ENV_BASE['SESSION_SAVE_PATH'] = $TMP . '/sessoes';
$ENV_OK = $ENV_BASE + ['CODIGO_PEPPER' => $PEPPER_CODIGO, 'RATE_LIMIT_PEPPER' => $PEPPER_RATE];
$ORIGEM = $cfg['cors_origin'];
$NOME_COOKIE = $cfg['session_name'];

$CODIGOS = [];          // todo código em claro visto nos testes (para o teste de log)
$PONTOS_TESTE = [];
$ADMINS_TESTE = [];   // admins temporários (apagados no fim)
$SENHAS = [];         // senhas temporárias (para o teste de log)

// ---------------------------------------------------------------- foto inicial
$AI = [];
foreach (['reservas', 'movimentacoes', 'eventos', 'pontos_apoio', 'relatos', 'administradores'] as $t) {
    $AI[$t] = (int) um($pdo, 'SELECT AUTO_INCREMENT FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?', [$t]);
}
$INICIO = [
    'pontos' => (int) um($pdo, 'SELECT COUNT(*) FROM pontos_apoio'),
    'kits' => (int) um($pdo, 'SELECT COALESCE(SUM(saldo_fisico),0) FROM estoque'),
    'reservas' => (int) um($pdo, 'SELECT COUNT(*) FROM reservas'),
    'movimentacoes' => (int) um($pdo, 'SELECT COUNT(*) FROM movimentacoes'),
    'eventos' => (int) um($pdo, 'SELECT COUNT(*) FROM eventos'),
    'max_evento' => (int) um($pdo, 'SELECT COALESCE(MAX(id),0) FROM eventos'),
    'relatos' => (int) um($pdo, 'SELECT COUNT(*) FROM relatos'),
    'admins' => (int) um($pdo, 'SELECT COUNT(*) FROM administradores'),
];
$TENTATIVAS_INICIO = $pdo->query('SELECT ip_hash, acao, janela FROM tentativas_codigo')->fetchAll(PDO::FETCH_NUM);
echo "Banco antes: {$INICIO['pontos']} pontos, {$INICIO['kits']} kits, {$INICIO['reservas']} reservas\n";
echo "Logs temporários em {$TMP}\n";

function criarPonto(PDO $pdo, string $nome, int $saldo, bool $vinteQuatroHoras, bool $banheiro = false): int
{
    global $PONTOS_TESTE;
    $pdo->prepare("INSERT INTO pontos_apoio (nome, rua, numero, bairro, cidade, possui_banheiro) VALUES (?, 'Rua QA', 's/n', 'QA', 'QA', ?)")
        ->execute(['QA API ' . $nome . ' (temporário)', $banheiro ? 1 : 0]);
    $id = (int) $pdo->lastInsertId();
    $PONTOS_TESTE[] = $id;
    $pdo->prepare('INSERT INTO estoque (ponto_id, saldo_fisico) VALUES (?, ?)')->execute([$id, $saldo]);
    if ($vinteQuatroHoras) {
        foreach (Horario::DIAS as $d) {
            $pdo->prepare("INSERT INTO horarios (ponto_id, dias, abre, fecha) VALUES (?, ?, '00:00:00', '23:59:00')")->execute([$id, $d]);
        }
    }
    return $id;
}

function disponivel(PDO $pdo, int $id): int
{
    return (int) um($pdo, 'SELECT disponivel FROM v_estoque_disponivel WHERE ponto_id = ?', [$id]);
}

function eventos(PDO $pdo, string $tipo, ?int $ponto): int
{
    global $INICIO;
    return (int) um($pdo, 'SELECT COUNT(*) FROM eventos WHERE id > ? AND tipo = ? AND ponto_id <=> ?', [$INICIO['max_evento'], $tipo, $ponto]);
}

function reservar(int $ponto, string $ip, int $porta = 8000): array
{
    global $CODIGOS;
    $r = Http::req('POST', '/api/reservas', ['ponto_id' => HerShield\Pontos::idPublico($ponto)], $ip, $porta);
    if (isset($r['json']['codigo'])) {
        $CODIGOS[] = $r['json']['codigo'];
    }
    return $r;
}

function cancelar(string $codigo, string $ip): array
{
    return Http::req('POST', '/api/reservas/cancelamento', ['codigo' => $codigo], $ip);
}

function invariantes(PDO $pdo, string $quando): void
{
    $consultas = [
        'saldo negativo' => 'SELECT COUNT(*) FROM estoque WHERE saldo_fisico < 0',
        'finalizada sem finalizada_em' => "SELECT COUNT(*) FROM reservas WHERE status <> 'ativa' AND finalizada_em IS NULL",
        'ativa com finalizada_em' => "SELECT COUNT(*) FROM reservas WHERE status = 'ativa' AND finalizada_em IS NOT NULL",
        'retirada sem 1 movimentação' => "SELECT COUNT(*) FROM reservas r LEFT JOIN movimentacoes m ON m.reserva_id = r.id
                                           WHERE (r.status = 'retirada') <> (m.id IS NOT NULL)",
        'movimentação incoerente' => "SELECT COUNT(*) FROM movimentacoes
                                       WHERE (tipo = 'retirada' AND quantidade <> -1)
                                          OR (tipo = 'retirada' AND reserva_id IS NULL AND criada_em > NOW() - INTERVAL 7 DAY)
                                          OR (tipo = 'reposicao' AND quantidade <= 0)
                                          OR (tipo = 'ajuste' AND quantidade = 0)",
        'disponível negativo na conta' => "SELECT COUNT(*) FROM estoque e
                                            WHERE CAST(e.saldo_fisico AS SIGNED) < (SELECT COUNT(*) FROM reservas r
                                              WHERE r.ponto_id = e.ponto_id AND r.status = 'ativa' AND r.expira_em > NOW())",
    ];
    foreach ($consultas as $nome => $sql) {
        Teste::igual(0, (int) um($pdo, $sql), "caso 11 ({$quando}): {$nome} = 0");
    }
}

$codigoSaida = 1;
try {
    testesUnidade($PEPPER_CODIGO);

    // ================================================================ servidores
    Servidores::subir(8000, $ENV_OK, $LOG_ERRO, $LOG_SAIDA);
    for ($p = 8001; $p <= 8009; $p++) {
        Servidores::subir($p, $ENV_OK, $LOG_ERRO, $LOG_SAIDA);
    }

    // ================================================================ leitura
    Teste::grupo('GET /api/pontos (antes dos pontos de teste)');
    $r = Http::req('GET', '/api/pontos');
    Teste::igual(200, $r['status'], 'status 200');
    Teste::ok(str_starts_with($r['headers']['content-type'] ?? '', 'application/json'), 'Content-Type JSON');
    foreach (['x-content-type-options' => 'nosniff', 'referrer-policy' => 'no-referrer', 'x-frame-options' => 'DENY', 'cache-control' => 'no-store'] as $h => $v) {
        Teste::igual($v, $r['headers'][$h] ?? null, "header {$h}");
    }
    Teste::ok(isset($r['headers']['content-security-policy']), 'header Content-Security-Policy');
    $pontos = $r['json']['pontos'] ?? [];
    Teste::igual(10, count($pontos), '10 pontos');
    // Independe de reservas reais abertas: compara com saldo − ativas vigentes, por ponto.
    $esperadoDisp = (int) um($pdo, "SELECT COALESCE(SUM(GREATEST(0, CAST(e.saldo_fisico AS SIGNED) - (SELECT COUNT(*) FROM reservas r
        WHERE r.ponto_id = e.ponto_id AND r.status = 'ativa' AND r.expira_em > NOW()))), 0) FROM estoque e");
    Teste::igual($esperadoDisp, array_sum(array_column($pontos, 'kits_disponiveis')), "kits disponíveis = saldo − reservas ativas ({$esperadoDisp})");
    Teste::ok(!str_contains($r['bruto'], 'descricao'), 'nenhum campo descricao (recursos sem descrição)');
    Teste::igual('01', $pontos[0]['id'] ?? null, 'id no formato do catálogo ("01")');
    $statusRec = [];
    foreach ($pontos as $p) {
        foreach ($p['recursos'] ?? [] as $rec) {
            $statusRec[$rec['status']] = true;
        }
        Teste::ok($p['possui_banheiro'] || $p['recursos'] === null, "ponto {$p['id']}: sem banheiro ⇒ recursos null");
    }
    Teste::ok(array_diff(array_keys($statusRec), ['disponivel', 'indisponivel', 'nao_informado']) === [], 'status de recurso só nos 3 valores');
    $chaves = ['id', 'nome', 'rua', 'numero', 'bairro', 'cidade', 'horario', 'aberto_agora', 'fecha_as', 'proxima_abertura', 'kits_disponiveis', 'aceita_reserva', 'possui_banheiro', 'recursos'];
    Teste::igual($chaves, array_keys($pontos[0] ?? []), 'campos do ponto');
    $nInf = (int) um($pdo, "SELECT COUNT(*) FROM ponto_recurso WHERE status = 'nao_informado'");
    $nInfApi = 0;
    foreach ($pontos as $p) {
        foreach ($p['recursos'] ?? [] as $rec) {
            $nInfApi += $rec['status'] === 'nao_informado' ? 1 : 0;
        }
    }
    Teste::igual($nInf, $nInfApi, "nao_informado preservado ({$nInf} no banco), nunca vira disponivel");
    Teste::ok(array_reduce($pontos, static fn ($ok, $p) => $ok && is_string($p['rua']) && is_string($p['numero']), true), 'rua e numero presentes (texto)');
    Teste::ok(array_reduce($pontos, static fn ($ok, $p) => $ok && is_bool($p['aceita_reserva']), true), 'aceita_reserva booleano em todos');
    Teste::ok(array_reduce($pontos, static fn ($ok, $p) => $ok && ($p['kits_disponiveis'] > 0 || $p['aceita_reserva'] === false), true), 'sem kit ⇒ aceita_reserva = false');
    Teste::ok(array_reduce($pontos, static fn ($ok, $p) => $ok && ($p['aberto_agora'] || $p['aceita_reserva'] === false), true), 'fechado ⇒ aceita_reserva = false');

    $r = Http::req('GET', '/api/pontos', null, '127.0.0.1', 8000, ['Origin' => $ORIGEM]);
    Teste::igual($ORIGEM, $r['headers']['access-control-allow-origin'] ?? null, 'CORS: origem do .env recebe Allow-Origin');
    $r = Http::req('GET', '/api/pontos', null, '127.0.0.1', 8000, ['Origin' => 'https://outro.example']);
    Teste::ok(!isset($r['headers']['access-control-allow-origin']), 'CORS: outra origem não recebe Allow-Origin');
    $r = Http::req('OPTIONS', '/api/reservas', null, '127.0.0.1', 8000, ['Origin' => $ORIGEM, 'Access-Control-Request-Method' => 'POST']);
    Teste::ok($r['status'] === 204 && str_contains($r['headers']['access-control-allow-methods'] ?? '', 'POST'), 'preflight OPTIONS → 204');

    Teste::grupo('Nenhum parâmetro de busca aceito (decisão nº 12)');
    foreach (['/api/pontos?bairro=Centro', '/api/pontos?necessidade=kit', '/api/pontos/01?q=x'] as $url) {
        $r = Http::req('GET', $url);
        Teste::ok($r['status'] === 400 && ($r['json']['erro'] ?? '') === 'parametros_nao_aceitos', "GET {$url} → 400 parametros_nao_aceitos");
    }
    $r = Http::req('GET', '/api/pontos/01');
    Teste::ok($r['status'] === 200 && ($r['json']['ponto']['id'] ?? '') === '01', 'GET /api/pontos/01 → 200');
    $r = Http::req('GET', '/api/pontos/9999');
    Teste::ok($r['status'] === 404 && $r['json'] === ['erro' => 'ponto_inexistente'], 'GET /api/pontos/9999 → 404 ponto_inexistente');
    $r = Http::req('GET', '/api/pontos/abc');
    Teste::ok($r['status'] === 404 && $r['json'] === ['erro' => 'nao_encontrado'], 'GET /api/pontos/abc → 404 nao_encontrado');
    $r = Http::req('POST', '/api/pontos', []);
    Teste::ok($r['status'] === 405 && isset($r['headers']['allow']), 'POST /api/pontos → 405 com Allow');

    // ================================================================ fixtures
    $A = criarPonto($pdo, 'último kit', 1, true);
    $B = criarPonto($pdo, 'zerado', 0, true);
    $C = criarPonto($pdo, 'teto', 10, true);
    $D = criarPonto($pdo, 'rate limit', 100, true);
    $E = criarPonto($pdo, 'fechado', 5, false);
    $F = criarPonto($pdo, 'cancelamento', 3, true);
    $G = criarPonto($pdo, 'colisão', 10, true);
    $H = criarPonto($pdo, 'retenção', 5, true);

    // ================================================================ caso 1
    Teste::grupo('Caso 1: disputa pelo último kit (20 requisições em paralelo, 10 servidores)');
    for ($rodada = 1; $rodada <= 3; $rodada++) {
        $antesEv = eventos($pdo, 'reserva_sem_estoque', $A);
        $specs = [];
        for ($i = 0; $i < 20; $i++) {
            $specs[] = ['POST', '/api/reservas', ['ponto_id' => HerShield\Pontos::idPublico($A)], Ips::novo(), 8000 + $i % 10];
        }
        $res = Http::multi($specs);
        $criadas = array_values(array_filter($res, static fn ($x) => $x['status'] === 201));
        $semEstoque = array_filter($res, static fn ($x) => $x['status'] === 409 && ($x['json']['erro'] ?? '') === 'sem_estoque');
        foreach ($criadas as $c) {
            $CODIGOS[] = $c['json']['codigo'];
        }
        Teste::igual(1, count($criadas), "rodada {$rodada}: exatamente 1 reserva criada");
        Teste::igual(19, count($semEstoque), "rodada {$rodada}: 19 recebem sem_estoque");
        Teste::igual(0, disponivel($pdo, $A), "rodada {$rodada}: disponível = 0");
        Teste::igual(1, (int) um($pdo, "SELECT COUNT(*) FROM reservas WHERE ponto_id = ? AND status = 'ativa' AND expira_em > NOW()", [$A]), "rodada {$rodada}: 1 reserva ativa");
        Teste::igual(19, eventos($pdo, 'reserva_sem_estoque', $A) - $antesEv, "rodada {$rodada}: 19 eventos reserva_sem_estoque");
        if (count($criadas) === 1) {
            $rc = cancelar($criadas[0]['json']['codigo'], Ips::novo());
            Teste::igual(200, $rc['status'], "rodada {$rodada}: cancelamento libera o kit para a próxima rodada");
        }
    }

    // ================================================================ formato da reserva
    Teste::grupo('POST /api/reservas: formato da resposta');
    $r = reservar($F, Ips::novo());
    $j = $r['json'] ?? [];
    Teste::igual(201, $r['status'], '201 Created');
    Teste::igual(['codigo', 'ponto_id', 'criada_em', 'expira_em'], array_keys($j), 'campos {codigo, ponto_id, criada_em, expira_em}');
    Teste::ok(preg_match('/^\d{6}$/', $j['codigo'] ?? '') === 1, 'codigo com 6 dígitos');
    Teste::ok(preg_match('/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/', $j['expira_em'] ?? '') === 1, 'expira_em em ISO 8601 UTC');
    $ttl = strtotime($j['expira_em'] ?? 'now') - strtotime($j['criada_em'] ?? 'now');
    Teste::igual($cfg['ttl_reserva_min'] * 60, $ttl, 'expira_em − criada_em = TTL_RESERVA_MIN');
    $hash = Seguranca::hashCodigo($j['codigo'] ?? '', $PEPPER_CODIGO);
    Teste::igual(1, (int) um($pdo, 'SELECT COUNT(*) FROM reservas WHERE codigo_hash = ?', [$hash]), 'banco guarda o HMAC do código');
    Teste::igual(0, (int) um($pdo, 'SELECT COUNT(*) FROM reservas WHERE codigo_hash = ?', [$j['codigo'] ?? '']), 'banco não guarda o código em claro');
    $FORMATO_CODIGO = $j['codigo'] ?? '';

    // ================================================================ caso 7 e 14
    Teste::grupo('Casos 7 e 14: cancelamento por POST com o código no corpo');
    $disp = disponivel($pdo, $F);
    $formatado = substr($FORMATO_CODIGO, 0, 3) . ' ' . substr($FORMATO_CODIGO, 3);
    $r = cancelar($formatado, Ips::novo());
    Teste::ok($r['status'] === 200 && $r['json'] === ['status' => 'cancelada'], 'código "123 456" (com espaço) → 200 {"status":"cancelada"}');
    $linha = $pdo->prepare('SELECT status, finalizada_em FROM reservas WHERE codigo_hash = ?');
    $linha->execute([$hash]);
    $linha = $linha->fetch();
    Teste::ok(($linha['status'] ?? '') === 'cancelada' && $linha['finalizada_em'] !== null, 'reserva cancelada, com finalizada_em');
    Teste::igual($disp + 1, disponivel($pdo, $F), 'disponível sobe 1');
    $r = cancelar($FORMATO_CODIGO, Ips::novo());
    Teste::ok($r['status'] === 404 && $r['json'] === ['erro' => 'codigo_invalido'], 'código já cancelado não serve mais (404 neutro)');
    $r = Http::req('DELETE', '/api/reservas/000000');
    Teste::igual(404, $r['status'], 'DELETE /api/reservas/{codigo} não existe (404)');
    $r = Http::req('DELETE', '/api/reservas');
    Teste::igual(405, $r['status'], 'DELETE /api/reservas → 405');
    $r = Http::req('POST', '/api/reservas/cancelamento', ['codigo' => '000000', 'bairro' => 'Centro'], Ips::novo());
    Teste::ok($r['status'] === 400 && $r['json'] === ['erro' => 'requisicao_invalida'], 'cancelamento com chave extra (bairro) → 400');

    Teste::grupo('Código duplicado: o mesmo código cancelado por 10 requisições em paralelo');
    $r = reservar($F, Ips::novo());
    $cod = $r['json']['codigo'] ?? '';
    $specs = [];
    for ($i = 0; $i < 10; $i++) {
        $specs[] = ['POST', '/api/reservas/cancelamento', ['codigo' => $cod], Ips::novo(), 8000 + $i];
    }
    $res = Http::multi($specs);
    Teste::igual(1, count(array_filter($res, static fn ($x) => $x['status'] === 200)), 'exatamente 1 cancelamento aceito');
    Teste::igual(9, count(array_filter($res, static fn ($x) => $x['status'] === 404)), '9 recebem 404 neutro');

    // ================================================================ caso 5
    Teste::grupo('Caso 5: código inexistente ou malformado no cancelamento');
    esperarJanela(600);
    $ip = Ips::novo();
    $respostas = [];
    foreach (['12345', 'abcdef', '1234567', 482913, '000000'] as $ruim) {
        $r = Http::req('POST', '/api/reservas/cancelamento', ['codigo' => $ruim], $ip);
        $respostas[] = $r['status'] . ' ' . $r['bruto'];
    }
    Teste::igual(['404 {"erro":"codigo_invalido"}'], array_values(array_unique($respostas)), 'todos recebem a mesma resposta neutra (404 codigo_invalido)');
    $ipHash = Seguranca::ipHash($ip, $PEPPER_RATE);
    Teste::igual(5, (int) um($pdo, "SELECT SUM(contagem) FROM tentativas_codigo WHERE ip_hash = ? AND acao = 'cancelamento'", [$ipHash]), 'as 5 tentativas contaram no rate limit (só ip_hash)');
    $r = Http::req('POST', '/api/reservas/cancelamento', ['codigo' => '111111'], $ip);
    Teste::ok($r['status'] === 429 && $r['json'] === ['erro' => 'limite'] && isset($r['headers']['retry-after']), '6ª tentativa → 429 limite, com Retry-After');
    $r = Http::req('POST', '/api/reservas/cancelamento', 'isto não é json', $ip, null, ['Content-Type' => 'application/json']);
    Teste::igual(429, $r['status'], 'corpo malformado também conta e recebe 429');
    Teste::igual(0, (int) um($pdo, 'SELECT COUNT(*) FROM tentativas_codigo WHERE ip_hash LIKE ?', ['127.%']), 'nenhum IP em claro em tentativas_codigo');

    // ================================================================ caso 6
    Teste::grupo('Caso 6: estoque zerado');
    $antesEv = eventos($pdo, 'reserva_sem_estoque', $B);
    $r = reservar($B, Ips::novo());
    Teste::ok($r['status'] === 409 && $r['json'] === ['erro' => 'sem_estoque'], '409 sem_estoque');
    Teste::igual(1, eventos($pdo, 'reserva_sem_estoque', $B) - $antesEv, 'evento reserva_sem_estoque registrado');
    Teste::igual(0, (int) um($pdo, 'SELECT COUNT(*) FROM reservas WHERE ponto_id = ?', [$B]), 'nenhuma reserva criada');

    // ================================================================ caso 12
    Teste::grupo('Caso 12: teto de reservas por ponto (saldo 10, TETO_RESERVAS_PCT padrão 50)');
    Teste::igual(50, $cfg['teto_reservas_pct'], 'TETO_RESERVAS_PCT = 50 no ambiente de teste');
    $antesEv = eventos($pdo, 'reserva_sem_estoque', $C);
    $st = [];
    for ($i = 0; $i < 6; $i++) {
        $st[] = reservar($C, Ips::novo())['status'];
    }
    Teste::igual([201, 201, 201, 201, 201, 409], $st, '5 criadas, a 6ª recebe 409');
    Teste::igual(5, disponivel($pdo, $C), 'disponível = 5');
    Teste::igual(0, eventos($pdo, 'reserva_sem_estoque', $C) - $antesEv, 'teto não grava reserva_sem_estoque');
    $p = Http::req('GET', '/api/pontos/' . HerShield\Pontos::idPublico($C))['json']['ponto'] ?? [];
    Teste::ok(($p['kits_disponiveis'] ?? 0) === 5 && ($p['aceita_reserva'] ?? null) === false, 'teto atingido: kits_disponiveis = 5, aceita_reserva = false');

    // ================================================================ caso 15
    Teste::grupo('Caso 15: 3ª reserva do mesmo IP em 30 min');
    esperarJanela(1800);
    $ip = Ips::novo();
    $st = [reservar($D, $ip)['status'], reservar($D, $ip)['status']];
    Teste::igual([201, 201], $st, '1ª e 2ª reservas criadas');
    $r = reservar($D, $ip);
    Teste::ok($r['status'] === 429 && $r['json'] === ['erro' => 'limite'], '3ª → 429 limite (mensagem neutra)');
    $r = Http::req('POST', '/api/reservas', ['ponto_id' => '999999'], $ip);
    Teste::igual(404, $r['status'], 'ponto inexistente → 404 (recusa não gasta nem precisa da cota)');
    Teste::igual(2, (int) um($pdo, 'SELECT COUNT(*) FROM reservas WHERE ponto_id = ?', [$D]), 'só 2 reservas no ponto');
    $r = reservar($D, Ips::novo());
    Teste::igual(201, $r['status'], 'outro IP continua reservando');

    Teste::grupo('Cota de reservas: só as criadas contam (decisão de 18/12, CGNAT)');
    esperarJanela(600, 60);   // múltiplo de 10 min cobre também a janela de 30 min
    $ip = Ips::novo();
    $st = [
        reservar($B, $ip)['status'],                                                   // sem_estoque: dentro da transação
        reservar($B, $ip)['status'],
        reservar($E, $ip)['status'],                                                   // fechado
        Http::req('POST', '/api/reservas', ['ponto_id' => '999999'], $ip)['status'],   // inexistente
        Http::req('POST', '/api/reservas', ['ponto_id' => 'abc'], $ip)['status'],      // corpo inválido
        reservar($D, $ip)['status'],
        reservar($D, $ip)['status'],
        reservar($D, $ip)['status'],
    ];
    Teste::igual([409, 409, 409, 404, 400, 201, 201, 429], $st, '5 recusas não gastam a cota: depois delas, 2 reservas criadas e a 3ª → 429');
    $janela30 = gmdate('Y-m-d H:i:s', intdiv(time(), 1800) * 1800);
    Teste::igual(2, (int) um($pdo, "SELECT contagem FROM tentativas_codigo WHERE ip_hash = ? AND acao = 'reserva' AND janela = ?",
        [HerShield\Seguranca::ipHash($ip, $PEPPER_RATE), $janela30]), "cota 'reserva' do IP = 2 (só as criadas; o rollback desfez as recusas)");

    $ipT = Ips::novo();
    $st = [];
    for ($i = 0; $i < 10; $i++) {
        $st[] = Http::req('POST', '/api/reservas', ['ponto_id' => 'abc'], $ipT)['status'];
    }
    Teste::igual(array_fill(0, 10, 400), $st, "reserva_tentativa: 10 tentativas inválidas → 400");
    $r = reservar($D, $ipT);
    Teste::ok($r['status'] === 429 && $r['json'] === ['erro' => 'limite'] && isset($r['headers']['retry-after']), '11ª tentativa em 10 min, mesmo válida → 429 limite');
    Teste::igual(0, (int) um($pdo, "SELECT COUNT(*) FROM tentativas_codigo WHERE ip_hash = ? AND acao = 'reserva'",
        [HerShield\Seguranca::ipHash($ipT, $PEPPER_RATE)]), 'as tentativas não tocam a cota de reservas criadas do IP');
    Teste::igual(11, (int) um($pdo, "SELECT SUM(contagem) FROM tentativas_codigo WHERE ip_hash = ? AND acao = 'reserva_tentativa'",
        [HerShield\Seguranca::ipHash($ipT, $PEPPER_RATE)]), "as 11 tentativas gravadas em acao = 'reserva_tentativa'");

    $ipP = Ips::novo();
    $antesD = (int) um($pdo, 'SELECT COUNT(*) FROM reservas WHERE ponto_id = ?', [$D]);
    $specs = [];
    for ($i = 0; $i < 8; $i++) {
        $specs[] = ['POST', '/api/reservas', ['ponto_id' => HerShield\Pontos::idPublico($D)], $ipP, 8000 + $i];
    }
    $res = Http::multi($specs);
    foreach ($res as $x) {
        if (isset($x['json']['codigo'])) {
            $CODIGOS[] = $x['json']['codigo'];
        }
    }
    $cont = array_count_values(array_map(static fn ($x) => $x['status'], $res));
    ksort($cont);
    Teste::igual([201 => 2, 429 => 6], $cont, '8 reservas em paralelo do mesmo IP → exatamente 2 criadas, 6 recebem 429');
    Teste::igual($antesD + 2, (int) um($pdo, 'SELECT COUNT(*) FROM reservas WHERE ponto_id = ?', [$D]), 'só 2 reservas novas no ponto (a cota não reabre a corrida)');

    Teste::grupo('POST /api/reservas/status (código no corpo)');
    esperarJanela(600, 60);
    $st = static fn (string $c, string $ip, array $h = []) => Http::req('POST', '/api/reservas/status', ['codigo' => $c], $ip, null, $h);
    $c1 = reservar($D, Ips::novo())['json']['codigo'] ?? '';
    $r = $st($c1, Ips::novo());
    Teste::ok($r['status'] === 200 && $r['json'] === ['status' => 'ativa'], 'reserva aberta → 200 {"status":"ativa"} (nada além do status)');
    Teste::igual(['status' => 'ativa'], $st(substr($c1, 0, 3) . ' ' . substr($c1, 3), Ips::novo())['json'], 'aceita o código com espaço');
    cancelar($c1, Ips::novo());
    Teste::igual(['status' => 'cancelada'], $st($c1, Ips::novo())['json'], 'depois do cancelamento → cancelada');
    $c2 = reservar($D, Ips::novo())['json']['codigo'] ?? '';
    $pdo->prepare('UPDATE reservas SET criada_em = NOW() - INTERVAL 40 MINUTE, expira_em = NOW() - INTERVAL 5 MINUTE WHERE codigo_hash = ?')
        ->execute([HerShield\Seguranca::hashCodigo($c2, $PEPPER_CODIGO)]);
    Teste::igual(['status' => 'expirada'], $st($c2, Ips::novo())['json'], "vencida e ainda 'ativa' no banco → expirada");
    Teste::igual('ativa', um($pdo, 'SELECT status FROM reservas WHERE codigo_hash = ?', [HerShield\Seguranca::hashCodigo($c2, $PEPPER_CODIGO)]), 'a consulta não altera o banco');
    foreach (['000000', '12345', 'abcdef'] as $ruim) {
        $r = $st($ruim, Ips::novo());
        Teste::ok($r['status'] === 404 && $r['json'] === ['erro' => 'codigo_invalido'], "{$ruim} → 404 neutro (igual ao cancelamento)");
    }
    Teste::igual(400, Http::req('POST', '/api/reservas/status', ['codigo' => $c1, 'ponto_id' => '01'], Ips::novo())['status'], 'chave extra → 400');
    Teste::igual(415, Http::req('POST', '/api/reservas/status', '{"codigo":"123456"}', Ips::novo(), null, ['Content-Type' => 'text/plain'])['status'], 'text/plain → 415');
    Teste::igual(403, $st($c1, Ips::novo(), ['Origin' => 'https://outro.example'])['status'], 'Origin de fora → 403');
    Teste::igual(405, Http::req('GET', '/api/reservas/status', null, Ips::novo())['status'], 'GET → 405');
    Teste::igual(400, Http::req('POST', '/api/reservas/status?codigo=' . $c1, ['codigo' => $c1], Ips::novo())['status'], 'código na URL → 400');
    $ipS = Ips::novo();
    $sts = [];
    for ($i = 0; $i < 30; $i++) {
        $sts[] = $st('000000', $ipS)['status'];
    }
    Teste::igual(array_fill(0, 30, 404), $sts, '30 consultas em 10 min → respondidas');
    $r = $st($c1, $ipS);
    Teste::ok($r['status'] === 429 && $r['json'] === ['erro' => 'limite'] && isset($r['headers']['retry-after']), '31ª → 429 limite, com Retry-After');
    Teste::igual(404, cancelar('000000', $ipS)['status'], 'o limite de status não gasta o de cancelamento');
    Teste::igual(31, (int) um($pdo, "SELECT SUM(contagem) FROM tentativas_codigo WHERE ip_hash = ? AND acao = 'status'",
        [HerShield\Seguranca::ipHash($ipS, $PEPPER_RATE)]), "as 31 consultas gravadas em acao = 'status'");

    // ================================================================ fechado e validação
    Teste::grupo('Ponto fechado, inexistente e corpo inválido');
    $r = reservar($E, Ips::novo());
    Teste::ok($r['status'] === 409 && $r['json'] === ['erro' => 'fechado'], 'ponto fechado agora → 409 fechado');
    Teste::igual(0, (int) um($pdo, 'SELECT COUNT(*) FROM reservas WHERE ponto_id = ?', [$E]), 'nenhuma reserva no ponto fechado');
    $r = Http::req('POST', '/api/reservas', ['ponto_id' => '999999'], Ips::novo());
    Teste::ok($r['status'] === 404 && $r['json'] === ['erro' => 'ponto_inexistente'], 'ponto inexistente → 404 ponto_inexistente');
    $casos = [
        [['ponto_id' => 'abc'], 400, 'ponto_id inválido'],
        [['ponto_id' => '01', 'bairro' => 'Centro'], 400, 'chave extra (bairro)'],
        [[], 400, 'sem ponto_id'],
        ['[1,2]', 400, 'JSON que não é objeto'],
    ];
    foreach ($casos as [$corpo, $status, $desc]) {
        $r = Http::req('POST', '/api/reservas', $corpo, Ips::novo(), null, is_string($corpo) ? ['Content-Type' => 'application/json'] : []);
        Teste::ok($r['status'] === $status && $r['json'] === ['erro' => 'requisicao_invalida'], "{$desc} → {$status} requisicao_invalida");
    }
    $r = Http::req('POST', '/api/reservas', '{"ponto_id":"01"}', Ips::novo(), null, ['Content-Type' => 'text/plain']);
    Teste::igual(415, $r['status'], 'Content-Type diferente de JSON → 415');
    $r = Http::req('POST', '/api/reservas', '{"ponto_id":"' . str_repeat('1', 5000) . '"}', Ips::novo(), null, ['Content-Type' => 'application/json']);
    Teste::igual(413, $r['status'], 'corpo acima de 4 KB → 413');

    Teste::grupo('CSRF: Content-Type e Origin conferidos ANTES do rate limit');
    $ip = Ips::novo();
    $hashIp = Seguranca::ipHash($ip, $PEPPER_RATE);
    $r = Http::req('POST', '/api/reservas', ['ponto_id' => HerShield\Pontos::idPublico($D)], $ip, null, ['Origin' => 'https://outro.example']);
    Teste::ok($r['status'] === 403 && $r['json'] === ['erro' => 'origem_nao_permitida'], 'Origin de outro site → 403 origem_nao_permitida');
    $r = Http::req('POST', '/api/reservas/cancelamento', '{"codigo":"123456"}', $ip, null, ['Content-Type' => 'text/plain']);
    Teste::igual(415, $r['status'], 'cancelamento com text/plain → 415');
    $r = Http::req('POST', '/api/tentativas-sem-opcao', [], $ip, null, ['Origin' => 'null']);
    Teste::igual(403, $r['status'], 'Origin "null" (iframe/arquivo) → 403');
    Teste::igual(0, (int) um($pdo, 'SELECT COUNT(*) FROM tentativas_codigo WHERE ip_hash = ?', [$hashIp]), '403 e 415 não gastam a cota do rate limit');
    $r = Http::req('POST', '/api/reservas', ['ponto_id' => HerShield\Pontos::idPublico($D)], $ip, null, ['Origin' => $ORIGEM]);
    Teste::igual(201, $r['status'], 'Origin = CORS_ORIGIN → aceito');
    $CODIGOS[] = $r['json']['codigo'] ?? '';
    $r = Http::req('POST', '/api/reservas', ['ponto_id' => HerShield\Pontos::idPublico($D)], $ip, null, ['Origin' => 'http://127.0.0.1:8000']);
    Teste::igual(201, $r['status'], 'Origin = a própria API → aceito');
    $CODIGOS[] = $r['json']['codigo'] ?? '';

    Teste::grupo('Fecha em breve (menos de TTL_RESERVA_MIN para fechar)');
    $sp = new DateTimeImmutable('now', new DateTimeZone('America/Sao_Paulo'));
    $min = (int) $sp->format('G') * 60 + (int) $sp->format('i');
    if ($min >= 60 && $min <= 23 * 60 + 40) {
        $hm = static fn (int $m): string => sprintf('%02d:%02d:00', intdiv($m, 60), $m % 60);
        $I = criarPonto($pdo, 'fecha em breve', 5, false);
        foreach (Horario::DIAS as $d) {
            $pdo->prepare('INSERT INTO horarios (ponto_id, dias, abre, fecha) VALUES (?, ?, ?, ?)')->execute([$I, $d, $hm($min - 60), $hm($min + 11)]);
        }
        $r = reservar($I, Ips::novo());
        Teste::ok($r['status'] === 409 && $r['json'] === ['erro' => 'fecha_em_breve'], 'fecha em ~10 min → 409 fecha_em_breve');
        Teste::igual(0, (int) um($pdo, 'SELECT COUNT(*) FROM reservas WHERE ponto_id = ?', [$I]), 'nenhuma reserva criada');
        $p = Http::req('GET', '/api/pontos/' . HerShield\Pontos::idPublico($I))['json']['ponto'] ?? [];
        Teste::ok(($p['aberto_agora'] ?? null) === true && ($p['aceita_reserva'] ?? null) === false, 'GET: aberto_agora = true, aceita_reserva = false');
    } else {
        echo "  (pulado: perto da meia-noite em São Paulo; a regra está coberta nos testes de unidade)\n";
    }
    $p = Http::req('GET', '/api/pontos/' . HerShield\Pontos::idPublico($E))['json']['ponto'] ?? [];
    Teste::igual(false, $p['aceita_reserva'] ?? null, 'ponto fechado: aceita_reserva = false');
    $p = Http::req('GET', '/api/pontos/' . HerShield\Pontos::idPublico($D))['json']['ponto'] ?? [];
    Teste::igual(true, $p['aceita_reserva'] ?? null, 'ponto 24 h com kits: aceita_reserva = true');

    // ================================================================ casos 4 e 10
    Teste::grupo('Casos 4 e 10: reserva vencida (antes e depois do cron)');
    $r = reservar($F, Ips::novo());
    $codVencido = $r['json']['codigo'] ?? '';
    $hashV = Seguranca::hashCodigo($codVencido, $PEPPER_CODIGO);
    $dispAntes = disponivel($pdo, $F);
    $pdo->prepare('UPDATE reservas SET criada_em = NOW() - INTERVAL 40 MINUTE, expira_em = NOW() - INTERVAL 10 MINUTE WHERE codigo_hash = ?')->execute([$hashV]);
    Teste::igual($dispAntes + 1, disponivel($pdo, $F), 'vencida e não varrida não conta como ativa na view');
    $r = Http::req('GET', '/api/pontos/' . HerShield\Pontos::idPublico($F));
    Teste::igual($dispAntes + 1, $r['json']['ponto']['kits_disponiveis'] ?? null, 'GET /api/pontos/{id} já devolve o kit');
    $r = cancelar($codVencido, Ips::novo());
    Teste::ok($r['status'] === 404 && $r['json'] === ['erro' => 'codigo_invalido'], 'cancelar código vencido → 404 neutro');
    [$cod, $saida] = rodarCli(RAIZ . '/api/cron/expirar.php', $ENV_OK, $LOG_CRON);
    Teste::igual(0, $cod, 'cron expirar.php sai com 0');
    $v = $pdo->prepare('SELECT status, finalizada_em = expira_em AS ok FROM reservas WHERE codigo_hash = ?');
    $v->execute([$hashV]);
    $v = $v->fetch();
    Teste::ok(($v['status'] ?? '') === 'expirada' && (int) $v['ok'] === 1, 'cron: status expirada e finalizada_em = expira_em');
    Teste::ok(str_contains($saida, 'expirar_reservas=') && !preg_match('/\d{6}(?!\d)/', preg_replace('/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ/', '', $saida)), 'saída do cron só com nomes de passo e contagens');
    // Na criação, a vencida também não conta: o ponto A (saldo 1) com reserva vencida aceita outra.
    $r = reservar($A, Ips::novo());
    $hashA = Seguranca::hashCodigo($r['json']['codigo'] ?? '', $PEPPER_CODIGO);
    $pdo->prepare('UPDATE reservas SET criada_em = NOW() - INTERVAL 40 MINUTE, expira_em = NOW() - INTERVAL 1 MINUTE WHERE codigo_hash = ?')->execute([$hashA]);
    Teste::igual(201, reservar($A, Ips::novo())['status'], 'criação ignora reserva vencida não varrida (último kit liberado)');

    // ================================================================ caso 9 (serviço)
    Teste::grupo('Caso 9: colisão de código (gerador forçado, camada de serviço)');
    $fixo = static fn (): string => '111111';
    $svc = new Reservas($pdo, $cfg, $fixo);
    $agora = new DateTimeImmutable('now');
    $primeira = $svc->criar($G, $agora);
    $CODIGOS[] = $primeira['codigo'];
    Teste::igual('111111', $primeira['codigo'], 'primeira reserva com o código fixo');
    $antes = (int) um($pdo, 'SELECT COUNT(*) FROM reservas WHERE ponto_id = ?', [$G]);
    try {
        $svc->criar($G, $agora);
        Teste::ok(false, '3 colisões → 503 tente_novamente');
    } catch (ErroHttp $e) {
        Teste::ok($e->status === 503 && $e->erro === 'tente_novamente', '3 colisões → 503 tente_novamente');
    }
    Teste::igual($antes, (int) um($pdo, 'SELECT COUNT(*) FROM reservas WHERE ponto_id = ?', [$G]), 'nenhuma reserva criada após 3 colisões');
    Teste::ok(!$pdo->inTransaction(), 'transação encerrada');
    $seq = ['111111', '111111', '222222'];
    $svc = new Reservas($pdo, $cfg, static function () use (&$seq): string {
        return array_shift($seq);
    });
    $seg = $svc->criar($G, $agora);
    $CODIGOS[] = $seg['codigo'];
    Teste::igual('222222', $seg['codigo'], '2 colisões e depois um código novo → reserva criada');

    // ================================================================ D16
    Teste::grupo('POST /api/tentativas-sem-opcao (D16)');
    esperarJanela(600);
    $ip = Ips::novo();
    $antes = eventos($pdo, 'busca_sem_opcao', null);
    Teste::igual(201, Http::req('POST', '/api/tentativas-sem-opcao', [], $ip)['status'], '{} → 201');
    Teste::igual(201, Http::req('POST', '/api/tentativas-sem-opcao', ['necessidade' => 'kit'], $ip)['status'], '{"necessidade":"kit"} → 201');
    Teste::igual(400, Http::req('POST', '/api/tentativas-sem-opcao', ['bairro' => 'Centro'], $ip)['status'], '{"bairro":...} → 400 (nenhum termo de busca aceito)');
    Teste::igual(400, Http::req('POST', '/api/tentativas-sem-opcao', ['necessidade' => 'kit', 'termo' => 'x'], $ip)['status'], '{"termo":...} → 400');
    Teste::igual(400, Http::req('POST', '/api/tentativas-sem-opcao?bairro=Centro', [], $ip)['status'], '?bairro= na URL → 400');
    for ($i = 0; $i < 6; $i++) {
        Http::req('POST', '/api/tentativas-sem-opcao', [], $ip);
    }
    $r = Http::req('POST', '/api/tentativas-sem-opcao', [], $ip);
    Teste::ok($r['status'] === 429 && $r['json'] === ['erro' => 'limite'], '11ª tentativa em 10 min → 429 limite');
    Teste::igual(8, eventos($pdo, 'busca_sem_opcao', null) - $antes, '8 eventos busca_sem_opcao gravados, todos com ponto_id NULL');
    Teste::igual(0, (int) um($pdo, "SELECT COUNT(*) FROM eventos WHERE id > ? AND tipo = 'busca_sem_opcao' AND ponto_id IS NOT NULL", [$INICIO['max_evento']]), 'nenhum busca_sem_opcao com ponto');
    Teste::igual(0, (int) um($pdo, 'SELECT COUNT(*) FROM eventos WHERE id > ? AND (MINUTE(criado_em) <> 0 OR SECOND(criado_em) <> 0)', [$INICIO['max_evento']]), 'eventos.criado_em sempre na hora cheia');

    // ================================================================ caso 16 e cron de 5 min
    testesAdmin($pdo);

    Teste::grupo('Caso 16: cron de retenção (limpar.php)');
    $pdo->prepare("INSERT INTO reservas (ponto_id, codigo_hash, status, criada_em, expira_em, finalizada_em)
                   VALUES (?, ?, 'retirada', NOW() - INTERVAL 8 DAY - INTERVAL 30 MINUTE, NOW() - INTERVAL 8 DAY, NOW() - INTERVAL 8 DAY - INTERVAL 10 MINUTE)")
        ->execute([$H, bin2hex(random_bytes(32))]);
    $velha = (int) $pdo->lastInsertId();
    $pdo->prepare('UPDATE estoque SET saldo_fisico = saldo_fisico - 1, versao = versao + 1 WHERE ponto_id = ?')->execute([$H]);
    $pdo->prepare("INSERT INTO movimentacoes (ponto_id, tipo, quantidade, reserva_id, criada_em) VALUES (?, 'retirada', -1, ?, NOW() - INTERVAL 8 DAY)")
        ->execute([$H, $velha]);
    $mov = (int) $pdo->lastInsertId();
    $saldoH = (int) um($pdo, 'SELECT saldo_fisico FROM estoque WHERE ponto_id = ?', [$H]);
    $pdo->prepare("INSERT INTO tentativas_codigo (ip_hash, acao, janela, contagem) VALUES (?, 'reserva', NOW() - INTERVAL 25 HOUR, 1)")
        ->execute([bin2hex(random_bytes(32))]);
    $ativasAntes = (int) um($pdo, "SELECT COUNT(*) FROM reservas WHERE status = 'ativa' AND expira_em > NOW()");
    $vencidasNaoVarridas = (int) um($pdo, "SELECT COUNT(*) FROM reservas WHERE status = 'ativa' AND expira_em <= NOW()");
    $recentesAntes = (int) um($pdo, "SELECT COUNT(*) FROM reservas WHERE status <> 'ativa' AND finalizada_em > NOW() - INTERVAL 7 DAY");
    [$cod] = rodarCli(RAIZ . '/api/cron/limpar.php', $ENV_OK, $LOG_CRON);
    Teste::igual(0, $cod, 'cron limpar.php sai com 0');
    Teste::igual(0, (int) um($pdo, 'SELECT COUNT(*) FROM reservas WHERE id = ?', [$velha]), 'reserva retirada há 8 dias apagada');
    Teste::ok(um($pdo, 'SELECT reserva_id FROM movimentacoes WHERE id = ?', [$mov]) === null
        && (int) um($pdo, 'SELECT COUNT(*) FROM movimentacoes WHERE id = ?', [$mov]) === 1, 'movimentação continua, com reserva_id = NULL');
    Teste::igual($saldoH, (int) um($pdo, 'SELECT saldo_fisico FROM estoque WHERE ponto_id = ?', [$H]), 'saldo_fisico intacto');
    Teste::igual($ativasAntes, (int) um($pdo, "SELECT COUNT(*) FROM reservas WHERE status = 'ativa' AND expira_em > NOW()"), 'reservas ativas e vigentes não são tocadas');
    Teste::igual($recentesAntes + $vencidasNaoVarridas, (int) um($pdo, "SELECT COUNT(*) FROM reservas WHERE status <> 'ativa' AND finalizada_em > NOW() - INTERVAL 7 DAY"), 'finalizadas há menos de 7 dias ficam (mais as vencidas que o cron expirou)');
    Teste::igual(0, (int) um($pdo, 'SELECT COUNT(*) FROM tentativas_codigo WHERE janela < NOW() - INTERVAL 24 HOUR'), 'rate limit com mais de 24 h apagado');
    $r = Http::req('GET', '/api/cron/limpar.php');
    Teste::igual(404, $r['status'], 'cron não é alcançável pela web');

    invariantes($pdo, 'com dados de teste');

    // ================================================================ caso 13
    Servidores::pararTodos();
    Teste::grupo('Caso 13: peppers ausentes ou inválidos → 500 em toda rota');
    $envSemPepper = "{$TMP}/sem-pepper.env";
    file_put_contents($envSemPepper, "CORS_ORIGIN={$ORIGEM}\n");   // sem segredo nenhum
    $envVazio = "{$TMP}/pepper-vazio.env";
    file_put_contents($envVazio, "CORS_ORIGIN={$ORIGEM}\nCODIGO_PEPPER=\nRATE_LIMIT_PEPPER=\n");
    // Toda variante usa um .env próprio: o .env local pode já ter peppers de verdade.
    $isolado = $ENV_BASE + ['HERSHIELD_ENV_PATH' => $envSemPepper];
    $variantes = [
        'ausente' => $isolado,
        'vazio no .env' => ['HERSHIELD_ENV_PATH' => $envVazio] + $ENV_BASE,
        '63 caracteres' => $isolado + ['CODIGO_PEPPER' => substr(pepperAleatorio(), 0, 63), 'RATE_LIMIT_PEPPER' => pepperAleatorio()],
        'não hex' => $isolado + ['CODIGO_PEPPER' => str_repeat('g', 64), 'RATE_LIMIT_PEPPER' => pepperAleatorio()],
        'os dois iguais' => $isolado + ['CODIGO_PEPPER' => $PEPPER_CODIGO, 'RATE_LIMIT_PEPPER' => strtoupper($PEPPER_CODIGO)],
        'RATE_LIMIT_PEPPER vazio' => $isolado + ['CODIGO_PEPPER' => pepperAleatorio(), 'RATE_LIMIT_PEPPER' => ''],
    ];
    $reservasAntes = (int) um($pdo, 'SELECT COUNT(*) FROM reservas');
    $logPepper = "{$TMP}/php-erro-pepper.log";
    touch($logPepper);
    $valoresPepper = [];
    foreach ($variantes as $nome => $env) {
        foreach (['CODIGO_PEPPER', 'RATE_LIMIT_PEPPER'] as $k) {
            if (($env[$k] ?? '') !== '') {
                $valoresPepper[] = $env[$k];
            }
        }
        Servidores::subir(8010, $env, $logPepper, $LOG_SAIDA);
        $res = [
            Http::req('GET', '/api/pontos', null, '127.0.0.1', 8010),
            Http::req('GET', '/api/pontos/01', null, '127.0.0.1', 8010),
            Http::req('POST', '/api/reservas', ['ponto_id' => HerShield\Pontos::idPublico($D)], Ips::novo(), 8010),
            Http::req('POST', '/api/reservas/cancelamento', ['codigo' => '123456'], Ips::novo(), 8010),
            Http::req('POST', '/api/tentativas-sem-opcao', [], Ips::novo(), 8010),
        ];
        Servidores::parar(8010);
        $todos500 = array_reduce($res, static fn ($ok, $x) => $ok && $x['status'] === 500 && $x['json'] === ['erro' => 'erro_interno'], true);
        Teste::ok($todos500, "{$nome}: as 5 rotas → 500 {\"erro\":\"erro_interno\"}");
    }
    Teste::igual($reservasAntes, (int) um($pdo, 'SELECT COUNT(*) FROM reservas'), 'nenhuma reserva criada sem peppers');
    $logP = (string) file_get_contents($logPepper);
    Teste::ok(substr_count($logP, 'config_invalida') >= count($variantes), 'log diz qual regra falhou (config_invalida)');
    $vazou = array_filter($valoresPepper, static fn ($v) => str_contains(strtolower($logP), strtolower($v)));
    Teste::igual([], array_values($vazou), 'log não contém nenhum valor de pepper');

    Teste::grupo('SESSION_SAVE_PATH inválido: só o painel falha');
    $logSess = "{$TMP}/php-erro-sessao.log";
    touch($logSess);
    $caminhoRuim = $TMP . '/nao-existe-' . bin2hex(random_bytes(4));
    Servidores::subir(8010, ['SESSION_SAVE_PATH' => $caminhoRuim] + $ENV_OK, $logSess, $LOG_SAIDA);
    $rPub = Http::req('GET', '/api/pontos', null, '127.0.0.1', 8010);
    $rLogin = Http::req('POST', '/api/admin/login', ['email' => 'x@teste.invalid', 'senha' => 'y'], Ips::novo(), 8010, ['Origin' => $ORIGEM]);
    $rSessao = Http::req('GET', '/api/admin/sessao', null, '127.0.0.1', 8010, ['Origin' => $ORIGEM, 'Cookie' => 'x=1']);
    Servidores::parar(8010);
    Teste::igual(200, $rPub['status'], 'GET /api/pontos continua 200');
    Teste::ok($rLogin['status'] === 500 && $rLogin['json'] === ['erro' => 'erro_interno'], 'login → 500 erro_interno (antes de conferir a senha)');
    Teste::ok($rSessao['status'] === 500 && $rSessao['json'] === ['erro' => 'erro_interno'], 'GET /api/admin/sessao → 500 erro_interno');
    $logS = (string) file_get_contents($logSess);
    Teste::ok(str_contains($logS, 'config_invalida: SESSION_SAVE_PATH') && !str_contains($logS, basename($caminhoRuim)), 'log diz a regra, sem o caminho');

    Teste::grupo('Cron limpar.php: sessões com mais de 8 h');
    $dirS = $TMP . '/sessoes-cron';
    mkdir($dirS);
    touch("{$dirS}/sess_velha", time() - 9 * 3600);
    touch("{$dirS}/sess_nova", time() - 7 * 3600);
    touch("{$dirS}/outro_velho", time() - 9 * 3600);
    [$codCron, $saidaCron] = rodarCli(RAIZ . '/api/cron/limpar.php', ['SESSION_SAVE_PATH' => $dirS] + $ENV_OK, $LOG_CRON);
    Teste::igual(0, $codCron, 'limpar.php sai com 0');
    Teste::ok(!is_file("{$dirS}/sess_velha") && is_file("{$dirS}/sess_nova") && is_file("{$dirS}/outro_velho"), 'apaga só sess_* com mais de 8 h');
    Teste::ok(str_contains($saidaCron, 'apagar_sessoes'), 'a saída conta as sessões apagadas');

    // ================================================================ logs
    Teste::grupo('Nenhum código nem IP em log');
    $logs = (string) file_get_contents($LOG_ERRO) . (string) file_get_contents($LOG_CRON) . $logP;
    $logServidor = (string) file_get_contents($LOG_SAIDA);
    $CODIGOS = array_values(array_unique(array_filter($CODIGOS)));
    Teste::ok(count($CODIGOS) >= 15, count($CODIGOS) . ' códigos emitidos nos testes');
    $noLog = array_filter($CODIGOS, static fn ($c) => str_contains($logs, $c) || str_contains($logServidor, $c));
    Teste::igual([], array_values($noLog), 'nenhum código aparece no error_log, na saída do cron nem no log do servidor');
    Teste::ok(!preg_match('/127\.\d+\.\d+\.\d+/', $logs), 'error_log e cron sem IP');
    Teste::ok(!str_contains($logs . $logServidor, $PEPPER_CODIGO) && !str_contains($logs . $logServidor, $PEPPER_RATE), 'peppers não aparecem em log');
    $senhaNoLog = array_filter($SENHAS, static fn ($v) => str_contains($logs . $logServidor, $v));
    Teste::igual([], array_values($senhaNoLog), 'senhas do painel não aparecem em log');
    Teste::igual('', trim((string) file_get_contents($LOG_ERRO)), 'error_log da API vazio (nenhum 500 inesperado)');

    $codigoSaida = 0;
} catch (Throwable $e) {
    Teste::ok(false, 'execução sem exceção', get_class($e) . ': ' . $e->getMessage() . ' @' . basename($e->getFile()) . ':' . $e->getLine());
} finally {
    Servidores::pararTodos();

    // ================================================================ restauração
    Teste::grupo('Restauração do banco');
    try {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        if ($PONTOS_TESTE !== []) {
            $in = implode(',', array_fill(0, count($PONTOS_TESTE), '?'));
            foreach (['movimentacoes', 'reservas', 'relatos', 'estoque', 'horarios', 'ponto_recurso'] as $t) {
                $pdo->prepare("DELETE FROM {$t} WHERE ponto_id IN ({$in})")->execute($PONTOS_TESTE);
            }
        }
        $pdo->prepare('DELETE FROM eventos WHERE id > ?')->execute([$INICIO['max_evento']]);
        if ($ADMINS_TESTE !== []) {
            // Relatos de pontos do seed não são criados pelos testes; só por garantia, solta a autoria.
            $inA = implode(',', array_fill(0, count($ADMINS_TESTE), '?'));
            $pdo->prepare("UPDATE relatos SET moderado_por = NULL WHERE moderado_por IN ({$inA})")->execute($ADMINS_TESTE);
            $pdo->prepare("DELETE FROM administradores WHERE id IN ({$inA})")->execute($ADMINS_TESTE);
        }
        if ($PONTOS_TESTE !== []) {
            $pdo->prepare("DELETE FROM pontos_apoio WHERE id IN ({$in})")->execute($PONTOS_TESTE);
        }
        $manter = [];
        foreach ($TENTATIVAS_INICIO as $t) {
            $manter[implode('|', $t)] = true;
        }
        $del = $pdo->prepare('DELETE FROM tentativas_codigo WHERE ip_hash = ? AND acao = ? AND janela = ?');
        foreach ($pdo->query('SELECT ip_hash, acao, janela FROM tentativas_codigo')->fetchAll(PDO::FETCH_NUM) as $t) {
            if (!isset($manter[implode('|', $t)])) {
                $del->execute($t);
            }
        }
        // ALTER exige permissão de DDL. Sem ela, os dados voltam ao estado inicial e
        // só o AUTO_INCREMENT fica adiantado.
        $aiRestaurado = true;
        foreach ($AI as $t => $v) {
            try {
                $pdo->exec("ALTER TABLE {$t} AUTO_INCREMENT = " . (int) $v);
            } catch (PDOException $e) {
                if (Db::codigoMysql($e) !== 1142) {
                    throw $e;
                }
                $aiRestaurado = false;
            }
        }
        if (!$aiRestaurado) {
            echo "  (aviso) usuário sem ALTER: AUTO_INCREMENT não restaurado\n";
        }
        invariantes($pdo, 'depois da limpeza');
        Teste::igual($INICIO['pontos'], (int) um($pdo, 'SELECT COUNT(*) FROM pontos_apoio'), "pontos = {$INICIO['pontos']}");
        Teste::igual($INICIO['kits'], (int) um($pdo, 'SELECT COALESCE(SUM(saldo_fisico),0) FROM estoque'), "kits = {$INICIO['kits']}");
        Teste::igual($INICIO['reservas'], (int) um($pdo, 'SELECT COUNT(*) FROM reservas'), "reservas = {$INICIO['reservas']}");
        Teste::igual($INICIO['movimentacoes'], (int) um($pdo, 'SELECT COUNT(*) FROM movimentacoes'), "movimentações = {$INICIO['movimentacoes']}");
        Teste::igual($INICIO['eventos'], (int) um($pdo, 'SELECT COUNT(*) FROM eventos'), "eventos = {$INICIO['eventos']}");
        // As janelas reais com mais de 24 h podem ter sido apagadas pelo cron que a suíte roda (retenção normal).
        $limite24 = (string) um($pdo, 'SELECT NOW() - INTERVAL 24 HOUR');
        $vivas = count(array_filter($TENTATIVAS_INICIO, static fn ($t) => $t[2] >= $limite24));
        $agora = (int) um($pdo, 'SELECT COUNT(*) FROM tentativas_codigo');
        Teste::ok($agora >= $vivas && $agora <= count($TENTATIVAS_INICIO), "tentativas_codigo como antes (só as reais; {$agora} de " . count($TENTATIVAS_INICIO) . ", as de mais de 24 h podem ter saído)");
        Teste::igual($INICIO['relatos'], (int) um($pdo, 'SELECT COUNT(*) FROM relatos'), "relatos = {$INICIO['relatos']}");
        Teste::igual($INICIO['admins'], (int) um($pdo, 'SELECT COUNT(*) FROM administradores'), "administradores = {$INICIO['admins']}");
        foreach ($aiRestaurado ? $AI : [] as $t => $v) {
            Teste::igual($v, (int) um($pdo, 'SELECT AUTO_INCREMENT FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?', [$t]), "AUTO_INCREMENT de {$t} = {$v}");
        }
    } catch (Throwable $e) {
        Teste::ok(false, 'restauração sem erro', get_class($e) . ' @' . basename($e->getFile()) . ':' . $e->getLine());
    }
    limparTmp($TMP);
}

$total = Teste::$ok + count(Teste::$falhas);
echo "\n" . str_repeat('=', 60) . "\n";
echo 'Resultado: ' . Teste::$ok . "/{$total} ok, " . count(Teste::$falhas) . " falha(s)\n";
foreach (Teste::$falhas as $f) {
    echo "  - {$f}\n";
}
exit(Teste::$falhas === [] && $codigoSaida === 0 ? 0 : 1);
