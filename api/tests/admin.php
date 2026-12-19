<?php
declare(strict_types=1);

/**
 * Testes da fase 2: relatos públicos, login e sessão do painel, retirada
 * (casos 2 e 3 da skill regras-estoque), reposição e ajuste (caso 8),
 * recursos, moderação, indicadores e o script criar-admin.php.
 * Chamado por run.php, que cria os pontos de teste e restaura o banco.
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

use HerShield\Pontos;
use HerShield\Seguranca;

/** Cria um admin temporário com senha aleatória (só em memória). @return array{id:int,email:string,senha:string} */
function criarAdmin(PDO $pdo, ?int $ponto): array
{
    global $ADMINS_TESTE;
    $email = 'qa-' . bin2hex(random_bytes(4)) . '@teste.invalid';
    $senha = bin2hex(random_bytes(12));
    $pdo->prepare('INSERT INTO administradores (email, senha_hash, ponto_id) VALUES (?, ?, ?)')
        ->execute([$email, password_hash($senha, PASSWORD_DEFAULT), $ponto]);
    $id = (int) $pdo->lastInsertId();
    $ADMINS_TESTE[] = $id;
    return ['id' => $id, 'email' => $email, 'senha' => $senha];
}

/** Valor do cookie de sessão na resposta (último Set-Cookie com o nome). */
function cookieSessao(array $r, string $nome): ?string
{
    $valor = null;
    foreach ($r['cookies'] ?? [] as $c) {
        if (preg_match('/^' . preg_quote($nome, '/') . '=([^;]*)/', $c, $m)) {
            $valor = $m[1];
        }
    }
    return $valor === null || $valor === '' || $valor === 'deleted' ? null : $valor;
}

/** Faz login e devolve o header Cookie pronto ("sid=..."), ou null. */
function entrar(array $admin, string $ip, int $porta = 8000): ?string
{
    global $ORIGEM, $NOME_COOKIE;
    $r = Http::req('POST', '/api/admin/login', ['email' => $admin['email'], 'senha' => $admin['senha']], $ip, $porta, ['Origin' => $ORIGEM]);
    $v = cookieSessao($r, $NOME_COOKIE);
    return $r['status'] === 200 && $v !== null ? "{$NOME_COOKIE}={$v}" : null;
}

/** Requisição do painel com cookie e Origin permitidos. */
function adm(string $metodo, string $caminho, ?string $cookie, array|string|null $corpo = null, ?string $ip = null, ?int $porta = null, array $extra = []): array
{
    global $ORIGEM;
    $h = ['Origin' => $ORIGEM] + $extra;
    if ($cookie !== null) {
        $h['Cookie'] = $cookie;
    }
    return Http::req($metodo, $caminho, $corpo, $ip ?? '127.0.0.1', $porta, $h);
}

/** Todo objeto com "valor" também tem "de" (denominador). */
function semDenominador(mixed $v, string $caminho = ''): array
{
    $faltando = [];
    if (is_array($v)) {
        if (array_key_exists('valor', $v) && !array_key_exists('de', $v)) {
            $faltando[] = $caminho;
        }
        foreach ($v as $k => $filho) {
            $faltando = array_merge($faltando, semDenominador($filho, "{$caminho}.{$k}"));
        }
    }
    return $faltando;
}

function testesAdmin(PDO $pdo): void
{
    global $ORIGEM, $NOME_COOKIE, $CODIGOS, $SENHAS, $PEPPER_CODIGO, $PEPPER_RATE, $ENV_OK, $LOG_CRON, $TMP;

    $J = criarPonto($pdo, 'painel J', 10, true, true);     // com banheiro
    $K = criarPonto($pdo, 'painel K', 5, true, false);     // sem banheiro
    $geral = criarAdmin($pdo, null);
    $doJ = criarAdmin($pdo, $J);
    $balcao = criarAdmin($pdo, null);      // caso 2 (o rate limit validacao também conta por admin)
    $validador = criarAdmin($pdo, null);   // teste do rate limit validacao
    $SENHAS[] = $geral['senha'];
    $SENHAS[] = $doJ['senha'];
    $idJ = Pontos::idPublico($J);
    $idK = Pontos::idPublico($K);

    // ============================================================ 401
    Teste::grupo('Painel: toda rota /api/admin/* sem sessão → 401');
    $rotas = [
        ['GET', '/api/admin/sessao', null], ['POST', '/api/admin/logout', []], ['GET', '/api/admin/estoque', null],
        ['POST', '/api/admin/retiradas', ['codigo' => '123456']], ['POST', '/api/admin/reposicoes', ['ponto_id' => $idJ, 'quantidade' => 1]],
        ['PATCH', "/api/admin/pontos/{$idJ}/recursos", ['recursos' => ['01' => 'disponivel']]], ['GET', '/api/admin/relatos', null],
        ['PATCH', '/api/admin/relatos/1', ['status' => 'aprovado']], ['GET', '/api/admin/indicadores', null],
        ['GET', '/api/admin/nao-existe', null], ['DELETE', '/api/admin/relatos/1', null], ['GET', '/api/admin', null],
    ];
    foreach ($rotas as [$m, $c, $corpo]) {
        $r = adm($m, $c, null, $corpo);
        Teste::ok($r['status'] === 401 && $r['json'] === ['erro' => 'nao_autenticado'], "{$m} {$c} → 401");
    }
    $r = adm('GET', '/api/admin/indicadores', "{$NOME_COOKIE}=" . str_repeat('a', 48));
    Teste::igual(401, $r['status'], 'cookie com id inventado → 401 (use_strict_mode)');

    // ============================================================ login
    Teste::grupo('Painel: login, cookie e sessão');
    $ip = Ips::novo();
    $r = Http::req('POST', '/api/admin/login', ['email' => $geral['email'], 'senha' => $geral['senha']], $ip);
    Teste::ok($r['status'] === 403 && $r['json'] === ['erro' => 'origem_nao_permitida'], 'login sem Origin → 403');
    $r = Http::req('POST', '/api/admin/login', ['email' => $geral['email'], 'senha' => $geral['senha']], $ip, null, ['Origin' => 'https://outro.example']);
    Teste::igual(403, $r['status'], 'login com Origin de outro site → 403');
    $a = adm('POST', '/api/admin/login', null, ['email' => $geral['email'], 'senha' => 'errada-' . bin2hex(random_bytes(4))], $ip);
    $b = adm('POST', '/api/admin/login', null, ['email' => 'ninguem-' . bin2hex(random_bytes(3)) . '@teste.invalid', 'senha' => 'x'], $ip);
    Teste::ok($a['status'] === 401 && $a['bruto'] === $b['bruto'] && $a['json'] === ['erro' => 'credenciais_invalidas'],
        'senha errada e e-mail inexistente → a mesma resposta 401 credenciais_invalidas');
    Teste::ok(cookieSessao($a, $NOME_COOKIE) === null, 'login recusado não cria sessão');

    $fixado = "{$NOME_COOKIE}=" . str_repeat('b', 48);
    $r = adm('POST', '/api/admin/login', $fixado, ['email' => $geral['email'], 'senha' => $geral['senha']], $ip);
    Teste::igual(200, $r['status'], 'login certo → 200');
    $ultimo = end($r['cookies']) ?: '';
    Teste::ok(stripos($ultimo, 'httponly') !== false, 'cookie HttpOnly');
    Teste::ok(stripos($ultimo, 'samesite=strict') !== false, 'cookie SameSite=Strict');
    Teste::ok(stripos($ultimo, 'path=/api/admin') !== false, 'cookie restrito a /api/admin');
    Teste::ok(stripos($ultimo, 'secure') === false, 'em loopback (HTTP local) sem Secure; fora de loopback o Secure é ligado');
    Teste::ok(str_starts_with($ultimo, "{$NOME_COOKIE}=") && !preg_match('/admin|painel|hershield/i', $NOME_COOKIE), "nome de cookie neutro ({$NOME_COOKIE})");
    $valor = cookieSessao($r, $NOME_COOKIE);
    Teste::ok($valor !== null && $valor !== str_repeat('b', 48), 'id de sessão novo (sem fixação)');
    $j = $r['json'] ?? [];
    Teste::igual(['autenticado', 'ponto_id', 'ponto_nome', 'inatividade_min', 'expira_em'], array_keys($j), 'corpo do login');
    Teste::ok(!str_contains($r['bruto'], $geral['email']), 'resposta não repete o e-mail');
    $cGeral = "{$NOME_COOKIE}={$valor}";
    $r = adm('GET', '/api/admin/sessao', $cGeral);
    Teste::ok($r['status'] === 200 && ($r['json']['autenticado'] ?? false) === true && $r['json']['ponto_id'] === null, 'GET /api/admin/sessao → admin geral (ponto_id null)');
    $cJ = entrar($doJ, Ips::novo());
    $r = adm('GET', '/api/admin/sessao', $cJ);
    Teste::igual($idJ, $r['json']['ponto_id'] ?? null, 'admin de um ponto: sessão traz o ponto');

    // GET /api/admin/sessao não renova a inatividade; outra rota renova.
    $cR = entrar($geral, Ips::novo());
    $arqR = $TMP . '/sessoes/sess_' . urldecode(substr((string) $cR, strlen($NOME_COOKIE) + 1));
    $velha = time() - 20 * 60;
    file_put_contents($arqR, preg_replace('/s:6:"ultima";i:\d+/', 's:6:"ultima";i:' . $velha, (string) file_get_contents($arqR)));
    $r = adm('GET', '/api/admin/sessao', $cR);
    Teste::ok($r['status'] === 200 && strtotime($r['json']['expira_em']) <= $velha + 30 * 60 + 1, 'GET /api/admin/sessao (20 min parado) → 200, expira_em não avança');
    Teste::ok(str_contains((string) file_get_contents($arqR), 's:6:"ultima";i:' . $velha . ';'), 'GET /api/admin/sessao não renova a marca de atividade');
    adm('GET', '/api/admin/indicadores', $cR);
    Teste::ok(!str_contains((string) file_get_contents($arqR), 's:6:"ultima";i:' . $velha . ';'), 'outra rota do painel renova');

    // Inatividade: envelhece a marca "ultima" no arquivo da sessão.
    $cVelho = entrar($geral, Ips::novo());
    $arq = $TMP . '/sessoes/sess_' . urldecode(substr((string) $cVelho, strlen($NOME_COOKIE) + 1));   // o cookie vem codificado (ex.: %2C)
    $conteudo = (string) @file_get_contents($arq);
    Teste::ok($conteudo !== '' && !str_contains($conteudo, $geral['email']), 'sessão gravada só com ids e horários (sem e-mail)');
    file_put_contents($arq, preg_replace('/s:6:"ultima";i:\d+/', 's:6:"ultima";i:' . (time() - 31 * 60), $conteudo));
    Teste::igual(401, adm('GET', '/api/admin/sessao', $cVelho)['status'], '31 min sem atividade → 401');
    Teste::igual(401, adm('GET', '/api/admin/sessao', $cVelho)['status'], 'e a sessão foi destruída');

    $cSair = entrar($geral, Ips::novo());
    $r = adm('POST', '/api/admin/logout', $cSair, []);
    Teste::ok($r['status'] === 200 && $r['json'] === ['autenticado' => false], 'logout → 200');
    Teste::igual(401, adm('GET', '/api/admin/sessao', $cSair)['status'], 'depois do logout o cookie não vale');

    Teste::grupo('Painel: login sem oráculo de tempo (e-mail inexistente x senha errada)');
    $tempos = ['inexistente' => [], 'senha_errada' => []];
    $statusT = [];
    for ($i = 0; $i < 9; $i++) {
        foreach (['inexistente' => 'nao-existe-' . $i . '@teste.invalid', 'senha_errada' => $geral['email']] as $caso => $em) {
            $t0 = hrtime(true);
            $st = adm('POST', '/api/admin/login', null, ['email' => $em, 'senha' => 'errada-' . $i], Ips::novo())['status'];
            $tempos[$caso][] = (hrtime(true) - $t0) / 1e6;
            $statusT[$st] = true;
        }
    }
    $mediana = static function (array $v): float {
        sort($v);
        return $v[intdiv(count($v), 2)];
    };
    Teste::igual([401], array_keys($statusT), 'as 18 tentativas → 401 credenciais_invalidas');
    [$mI, $mS] = [$mediana($tempos['inexistente']), $mediana($tempos['senha_errada'])];
    // Sem o hash falso, o e-mail inexistente responde em poucos ms e a senha errada leva o bcrypt inteiro (razão perto de 0,1).
    Teste::ok($mI / $mS > 0.6 && $mI / $mS < 1.67,
        sprintf('medianas parecidas (inexistente %.1f ms, senha errada %.1f ms, tolerância 0,6x a 1,67x)', $mI, $mS));

    Teste::grupo('Painel: rate limit de login (10 por 10 min por IP)');
    esperarJanela(600);
    $ip = Ips::novo();
    $st = [];
    for ($i = 0; $i < 10; $i++) {
        $st[] = adm('POST', '/api/admin/login', null, ['email' => $geral['email'], 'senha' => 'errada'], $ip)['status'];
    }
    Teste::igual(array_fill(0, 10, 401), $st, '10 tentativas erradas → 401');
    $r = adm('POST', '/api/admin/login', null, ['email' => $geral['email'], 'senha' => $geral['senha']], $ip);
    Teste::ok($r['status'] === 429 && cookieSessao($r, $NOME_COOKIE) === null, '11ª, mesmo com a senha certa → 429, sem sessão');

    // ============================================================ retirada
    Teste::grupo('Caso 2: o mesmo código validado em 10 balcões ao mesmo tempo');
    $r = reservar($J, Ips::novo());
    $cod = $r['json']['codigo'] ?? '';
    $saldoAntes = (int) um($pdo, 'SELECT saldo_fisico FROM estoque WHERE ponto_id = ?', [$J]);
    $specs = [];
    for ($i = 0; $i < 10; $i++) {
        $ipB = Ips::novo();
        $specs[] = ['POST', '/api/admin/retiradas', ['codigo' => $cod], $ipB, 8000 + $i, ['Origin' => $ORIGEM, 'Cookie' => (string) entrar($balcao, $ipB)]];
    }
    $res = Http::multi($specs);
    $ok = array_values(array_filter($res, static fn ($x) => $x['status'] === 200));
    Teste::igual(1, count($ok), 'exatamente 1 retirada aceita');
    Teste::igual(9, count(array_filter($res, static fn ($x) => $x['status'] === 409 && ($x['json']['erro'] ?? '') === 'ja_retirada')), '9 recebem 409 ja_retirada');
    Teste::igual($saldoAntes - 1, (int) um($pdo, 'SELECT saldo_fisico FROM estoque WHERE ponto_id = ?', [$J]), 'saldo_fisico cai só 1');
    $hash = Seguranca::hashCodigo($cod, $PEPPER_CODIGO);
    $resId = (int) um($pdo, 'SELECT id FROM reservas WHERE codigo_hash = ?', [$hash]);
    Teste::igual(1, (int) um($pdo, "SELECT COUNT(*) FROM movimentacoes WHERE reserva_id = ? AND tipo = 'retirada' AND quantidade = -1 AND admin_id = ?", [$resId, $balcao['id']]), '1 movimentação -1 com reserva_id e admin_id');
    Teste::ok(um($pdo, "SELECT finalizada_em IS NOT NULL AND status = 'retirada' FROM reservas WHERE id = ?", [$resId]) == 1, "reserva 'retirada' com finalizada_em");
    Teste::igual(['status', 'ponto_id', 'saldo_fisico', 'reservas_ativas', 'kits_disponiveis'], array_keys($ok[0]['json'] ?? []), 'corpo da retirada');
    $r = Http::req('POST', '/api/reservas/status', ['codigo' => $cod], Ips::novo());
    Teste::ok($r['status'] === 200 && $r['json'] === ['status' => 'retirada'], 'POST /api/reservas/status depois da retirada → retirada');

    Teste::grupo('Caso 3 e recusas da retirada');
    $saldo = (int) um($pdo, 'SELECT saldo_fisico FROM estoque WHERE ponto_id = ?', [$J]);
    $r = adm('POST', '/api/admin/retiradas', $cGeral, ['codigo' => substr($cod, 0, 3) . ' ' . substr($cod, 3)]);
    Teste::ok($r['status'] === 409 && $r['json'] === ['erro' => 'ja_retirada'], 'código já retirado, de novo → 409 ja_retirada');
    Teste::igual($saldo, (int) um($pdo, 'SELECT saldo_fisico FROM estoque WHERE ponto_id = ?', [$J]), 'estoque intacto');

    $c2 = reservar($J, Ips::novo())['json']['codigo'] ?? '';
    cancelar($c2, Ips::novo());
    $r = adm('POST', '/api/admin/retiradas', $cGeral, ['codigo' => $c2]);
    Teste::ok($r['status'] === 409 && $r['json'] === ['erro' => 'cancelada'], 'código cancelado → 409 cancelada');

    $c3 = reservar($J, Ips::novo())['json']['codigo'] ?? '';
    $h3 = Seguranca::hashCodigo($c3, $PEPPER_CODIGO);
    $pdo->prepare('UPDATE reservas SET criada_em = NOW() - INTERVAL 40 MINUTE, expira_em = NOW() - INTERVAL 5 MINUTE WHERE codigo_hash = ?')->execute([$h3]);
    $r = adm('POST', '/api/admin/retiradas', $cGeral, ['codigo' => $c3]);
    Teste::ok($r['status'] === 410 && $r['json'] === ['erro' => 'vencida'], 'código vencido → 410 vencida');
    Teste::ok(um($pdo, "SELECT status = 'expirada' AND finalizada_em = expira_em FROM reservas WHERE codigo_hash = ?", [$h3]) == 1, 'a reserva vira expirada, finalizada_em = expira_em');
    Teste::igual(410, adm('POST', '/api/admin/retiradas', $cGeral, ['codigo' => $c3])['status'], 'de novo → 410 vencida');
    Teste::igual($saldo, (int) um($pdo, 'SELECT saldo_fisico FROM estoque WHERE ponto_id = ?', [$J]), 'recusas não mexem no saldo');

    foreach (['000000', '12345', 'abcdef'] as $ruim) {
        $r = adm('POST', '/api/admin/retiradas', $cGeral, ['codigo' => $ruim]);
        Teste::ok($r['status'] === 404 && $r['json'] === ['erro' => 'invalido'], "código {$ruim} → 404 invalido");
    }
    $cK = reservar($K, Ips::novo())['json']['codigo'] ?? '';
    $r = adm('POST', '/api/admin/retiradas', $cJ, ['codigo' => $cK]);
    Teste::ok($r['status'] === 404 && $r['json'] === ['erro' => 'invalido'], 'admin do ponto J com código vivo do ponto K → 404 invalido (igual a inexistente)');
    Teste::ok(um($pdo, "SELECT status FROM reservas WHERE codigo_hash = ?", [Seguranca::hashCodigo($cK, $PEPPER_CODIGO)]) === 'ativa', 'a reserva do ponto K continua ativa');
    $r = Http::req('POST', '/api/admin/retiradas', ['codigo' => $cK], '127.0.0.1', null, ['Cookie' => $cGeral]);
    Teste::igual(403, $r['status'], 'retirada sem Origin → 403 (CSRF)');
    $r = adm('POST', '/api/admin/retiradas', $cGeral, '{"codigo":"' . $cK . '"}', null, null, ['Content-Type' => 'text/plain']);
    Teste::igual(415, $r['status'], 'retirada com text/plain → 415');
    $r = adm('POST', '/api/admin/retiradas', $cGeral, ['codigo' => $cK]);
    Teste::igual(200, $r['status'], 'admin geral retira no ponto K');

    Teste::grupo('Retirada: rate limit validacao (20 por 10 min, por IP e por admin)');
    esperarJanela(600);
    $ipV = Ips::novo();
    $cV = entrar($validador, $ipV);
    $st = [];
    for ($i = 0; $i < 20; $i++) {
        $st[] = adm('POST', '/api/admin/retiradas', $cV, ['codigo' => '000000'], $ipV)['status'];
    }
    Teste::igual(array_fill(0, 20, 404), $st, '20 tentativas → 404');
    Teste::igual(429, adm('POST', '/api/admin/retiradas', $cV, ['codigo' => '000000'], $ipV)['status'], '21ª → 429');
    $ipV2 = Ips::novo();
    $cV2 = entrar($validador, $ipV2);
    Teste::igual(429, adm('POST', '/api/admin/retiradas', $cV2, ['codigo' => '000000'], $ipV2)['status'], 'o mesmo admin, de outro IP e outra sessão → 429 (conta por admin)');
    Teste::igual(404, adm('POST', '/api/admin/retiradas', entrar($geral, $ipV2), ['codigo' => '000000'], $ipV2)['status'], 'outro admin no IP novo continua validando');

    // ============================================================ caso 8
    Teste::grupo('Caso 8: reposição e ajuste');
    $r = adm('POST', '/api/admin/reposicoes', $cGeral, ['ponto_id' => $idJ, 'quantidade' => 5]);
    Teste::ok($r['status'] === 200 && ($r['json']['saldo_fisico'] ?? -1) === $saldo + 5 && $r['json']['tipo'] === 'reposicao', 'reposição +5 (tipo padrão reposicao)');
    Teste::igual(1, (int) um($pdo, "SELECT COUNT(*) FROM movimentacoes WHERE ponto_id = ? AND tipo = 'reposicao' AND quantidade = 5 AND reserva_id IS NULL AND admin_id = ?", [$J, $geral['id']]), 'movimentação +5 com admin_id');
    reservar($J, Ips::novo());
    reservar($J, Ips::novo());
    $saldoJ = (int) um($pdo, 'SELECT saldo_fisico FROM estoque WHERE ponto_id = ?', [$J]);
    $ativasJ = (int) um($pdo, "SELECT COUNT(*) FROM reservas WHERE ponto_id = ? AND status = 'ativa' AND expira_em > NOW()", [$J]);
    $r = adm('POST', '/api/admin/reposicoes', $cJ, ['ponto_id' => $idJ, 'tipo' => 'ajuste', 'quantidade' => -($saldoJ - $ativasJ + 1)]);
    Teste::ok($r['status'] === 409 && $r['json'] === ['erro' => 'abaixo_das_reservas', 'saldo_fisico' => $saldoJ, 'reservas_ativas' => $ativasJ],
        "ajuste que deixaria saldo < reservas ativas ({$ativasJ}) → 409 abaixo_das_reservas, com saldo_fisico e reservas_ativas");

    Teste::grupo('Painel: GET /api/admin/estoque');
    $r = adm('GET', '/api/admin/estoque', $cGeral);
    $lista = $r['json']['pontos'] ?? [];
    $porId = array_column($lista, null, 'ponto_id');
    Teste::ok($r['status'] === 200 && count($lista) === (int) um($pdo, 'SELECT COUNT(*) FROM estoque'), 'admin geral: todos os pontos com estoque');
    Teste::igual(['ponto_id', 'nome', 'saldo_fisico', 'reservas_ativas', 'kits_disponiveis'], array_keys($lista[0] ?? []), 'campos de cada ponto');
    Teste::ok(($porId[$idJ]['saldo_fisico'] ?? null) === $saldoJ && ($porId[$idJ]['reservas_ativas'] ?? null) === $ativasJ
        && ($porId[$idJ]['kits_disponiveis'] ?? null) === $saldoJ - $ativasJ, 'ponto J: saldo, ativas e disponível batem com o banco');
    $r = adm('GET', '/api/admin/estoque', $cJ);
    Teste::ok($r['status'] === 200 && array_column($r['json']['pontos'] ?? [], 'ponto_id') === [$idJ], 'admin do ponto J: só o J');
    Teste::igual(400, adm('GET', '/api/admin/estoque?ponto=01', $cGeral)['status'], 'filtro na URL → 400');

    Teste::igual($saldoJ, (int) um($pdo, 'SELECT saldo_fisico FROM estoque WHERE ponto_id = ?', [$J]), 'saldo intacto');
    $r = adm('POST', '/api/admin/reposicoes', $cJ, ['ponto_id' => $idJ, 'tipo' => 'ajuste', 'quantidade' => -($saldoJ - $ativasJ)]);
    Teste::ok($r['status'] === 200 && $r['json']['saldo_fisico'] === $ativasJ && $r['json']['kits_disponiveis'] === 0, 'ajuste até o limite → saldo = reservas ativas, disponível 0');
    Teste::igual(1, (int) um($pdo, "SELECT COUNT(*) FROM movimentacoes WHERE ponto_id = ? AND tipo = 'ajuste' AND quantidade = ?", [$J, -($saldoJ - $ativasJ)]), 'movimentação de ajuste com o sinal');
    foreach ([
        [['ponto_id' => $idJ, 'quantidade' => -1], 'reposição negativa'],
        [['ponto_id' => $idJ, 'quantidade' => 0], 'quantidade 0'],
        [['ponto_id' => $idJ, 'quantidade' => 1.5], 'quantidade fracionada'],
        [['ponto_id' => $idJ, 'quantidade' => '3'], 'quantidade em texto'],
        [['ponto_id' => $idJ, 'quantidade' => 10001], 'acima de 10000'],
        [['ponto_id' => $idJ, 'tipo' => 'baixa', 'quantidade' => 1], 'tipo desconhecido'],
    ] as [$corpo, $desc]) {
        Teste::igual(400, adm('POST', '/api/admin/reposicoes', $cGeral, $corpo)['status'], "{$desc} → 400");
    }
    $r = adm('POST', '/api/admin/reposicoes', $cJ, ['ponto_id' => $idK, 'quantidade' => 1]);
    Teste::ok($r['status'] === 403 && $r['json'] === ['erro' => 'outro_ponto'], 'admin do ponto J repondo o ponto K → 403 outro_ponto');
    Teste::igual(404, adm('POST', '/api/admin/reposicoes', $cGeral, ['ponto_id' => '999999', 'quantidade' => 1])['status'], 'ponto inexistente → 404');

    // ============================================================ recursos
    Teste::grupo('Painel: recursos do banheiro');
    $r = adm('PATCH', "/api/admin/pontos/{$idJ}/recursos", $cJ, ['recursos' => ['01' => 'indisponivel', '04' => 'nao_informado', '07' => 'disponivel']]);
    Teste::igual(200, $r['status'], 'PATCH com os três estados → 200');
    $pub = [];
    foreach (Http::req('GET', "/api/pontos/{$idJ}")['json']['ponto']['recursos'] ?? [] as $rec) {
        $pub[$rec['id']] = $rec['status'];
    }
    Teste::ok(($pub['01'] ?? '') === 'indisponivel' && ($pub['04'] ?? '') === 'nao_informado' && ($pub['07'] ?? '') === 'disponivel', 'a área pública mostra os novos estados (nao_informado continua nao_informado)');
    foreach ([
        [['recursos' => ['01' => 'sim']], 422, 'estado fora da lista'],
        [['recursos' => ['99' => 'disponivel']], 422, 'recurso inexistente'],
        [['recursos' => []], 400, 'lista vazia'],
        [['recursos' => ['01' => 'disponivel'], 'extra' => 1], 400, 'chave extra'],
    ] as [$corpo, $esp, $desc]) {
        Teste::igual($esp, adm('PATCH', "/api/admin/pontos/{$idJ}/recursos", $cGeral, $corpo)['status'], "{$desc} → {$esp}");
    }
    Teste::igual(409, adm('PATCH', "/api/admin/pontos/{$idK}/recursos", $cGeral, ['recursos' => ['01' => 'disponivel']])['status'], 'ponto sem banheiro → 409 sem_banheiro');
    Teste::igual(403, adm('PATCH', "/api/admin/pontos/{$idK}/recursos", $cJ, ['recursos' => ['01' => 'disponivel']])['status'], 'admin de outro ponto → 403');

    // ============================================================ relatos públicos
    Teste::grupo('POST /api/relatos');
    esperarJanela(600);
    $ipR = Ips::novo();
    $antes = (int) um($pdo, 'SELECT COUNT(*) FROM relatos WHERE ponto_id = ?', [$J]);
    $r = Http::req('POST', '/api/relatos', ['ponto_id' => $idJ, 'categorias_ids' => ['01', '03'], 'descricao' => 'Sem papel no banheiro.'], $ipR);
    Teste::ok($r['status'] === 201 && $r['json'] === ['status' => 'recebido'], '201 {"status":"recebido"}, sem id');
    $rel = $pdo->query('SELECT id, criado_em, MINUTE(criado_em) AS mi, SECOND(criado_em) AS se, status_moderacao, criado_em <= UTC_TIMESTAMP() AS passado
                          FROM relatos WHERE ponto_id = ' . $J . ' ORDER BY id DESC LIMIT 1')->fetch();
    Teste::ok((int) $rel['mi'] === 0 && (int) $rel['se'] === 0 && (int) $rel['passado'] === 1, 'criado_em na hora cheia (UTC)');
    Teste::igual('pendente', $rel['status_moderacao'], "status_moderacao começa 'pendente'");
    Teste::igual(2, (int) um($pdo, 'SELECT COUNT(*) FROM relato_categoria WHERE relato_id = ?', [(int) $rel['id']]), '2 categorias gravadas');
    $r = Http::req('POST', '/api/relatos', ['ponto_id' => $idJ, 'categorias_ids' => ['08'], 'especificar_outros' => 'Fila muito longa'], $ipR);
    Teste::igual(201, $r['status'], 'Outros com especificar → 201');
    $r = Http::req('POST', '/api/relatos', ['ponto_id' => $idJ, 'categorias_ids' => ['02'], 'descricao' => str_repeat('ã', 300)], $ipR);
    Teste::igual(201, $r['status'], 'descrição com 300 caracteres (multibyte) → 201');
    $r = Http::req('POST', '/api/relatos', ['ponto_id' => $idK, 'categorias_ids' => ['07']], $ipR);
    Teste::igual(201, $r['status'], 'relato sem descrição no ponto K → 201');
    $r = Http::req('POST', '/api/relatos', ['ponto_id' => $idJ, 'categorias_ids' => [4, '05'], 'descricao' => null], $ipR);
    Teste::igual(201, $r['status'], 'ids numéricos e descricao null também valem → 201');
    Teste::igual($antes + 4, (int) um($pdo, 'SELECT COUNT(*) FROM relatos WHERE ponto_id = ?', [$J]), '4 relatos novos no ponto J');
    $r = Http::req('POST', '/api/relatos', ['ponto_id' => $idJ, 'categorias_ids' => ['01']], $ipR);
    Teste::ok($r['status'] === 429 && $r['json'] === ['erro' => 'limite'], '6ª tentativa em 10 min → 429');

    $invalidos = [
        [['ponto_id' => $idJ, 'categorias_ids' => ['08']], 422, 'especificar_obrigatorio', 'Outros sem especificar'],
        [['ponto_id' => $idJ, 'categorias_ids' => ['08'], 'especificar_outros' => '   '], 422, 'especificar_obrigatorio', 'Outros com especificar em branco'],
        [['ponto_id' => $idJ, 'categorias_ids' => ['01'], 'especificar_outros' => 'x'], 422, 'especificar_sem_outros', 'especificar sem Outros'],
        [['ponto_id' => $idJ, 'categorias_ids' => ['01'], 'descricao' => str_repeat('ã', 301)], 422, 'texto_longo', 'descrição com 301 caracteres'],
        [['ponto_id' => $idJ, 'categorias_ids' => ['08'], 'especificar_outros' => str_repeat('a', 301)], 422, 'texto_longo', 'especificar com 301 caracteres'],
        [['ponto_id' => $idJ, 'categorias_ids' => ['09']], 422, 'categoria_invalida', 'categoria 09'],
        [['ponto_id' => $idJ, 'categorias_ids' => []], 400, 'requisicao_invalida', 'nenhuma categoria'],
        [['ponto_id' => $idJ, 'categorias_ids' => ['01', '01']], 400, 'requisicao_invalida', 'categoria repetida'],
        [['ponto_id' => $idJ, 'categorias_ids' => '01'], 400, 'requisicao_invalida', 'categorias fora de lista'],
        [['ponto_id' => $idJ, 'categorias_ids' => ['01'], 'nome' => 'Maria'], 400, 'requisicao_invalida', 'campo extra (nome)'],
        [['ponto_id' => $idJ, 'categorias_ids' => ['01'], 'descricao' => "a\x07b"], 400, 'requisicao_invalida', 'caractere de controle'],
        [['ponto_id' => $idJ, 'categorias_ids' => ['01'], 'descricao' => "sem papel \u{202E}oiehnab"], 400, 'requisicao_invalida', 'controle bidirecional U+202E (\\p{Cf})'],
        [['ponto_id' => $idJ, 'categorias_ids' => ['08'], 'especificar_outros' => "fila\u{200B}longa"], 400, 'requisicao_invalida', 'espaço de largura zero no especificar (\\p{Cf})'],
        [['ponto_id' => $idJ, 'categorias_ids' => ['01'], 'descricao' => 'Me escreva: maria.silva@exemplo.com'], 422, 'possivel_dado_pessoal', 'descrição com e-mail'],
        [['ponto_id' => $idJ, 'categorias_ids' => ['01'], 'descricao' => 'meu CPF 123.456.789-09'], 422, 'possivel_dado_pessoal', 'descrição com CPF pontuado'],
        [['ponto_id' => $idJ, 'categorias_ids' => ['01'], 'descricao' => 'cpf 12345678909'], 422, 'possivel_dado_pessoal', 'descrição com CPF sem pontuação'],
        [['ponto_id' => $idJ, 'categorias_ids' => ['01'], 'descricao' => 'liga (11) 98765-4321'], 422, 'possivel_dado_pessoal', 'descrição com celular'],
        [['ponto_id' => $idJ, 'categorias_ids' => ['08'], 'especificar_outros' => 'tel +55 11 3333 4444'], 422, 'possivel_dado_pessoal', 'especificar com telefone fixo'],
        [['ponto_id' => '999999', 'categorias_ids' => ['01']], 404, 'ponto_inexistente', 'ponto inexistente'],
    ];
    foreach ($invalidos as [$corpo, $status, $erro, $desc]) {
        $r = Http::req('POST', '/api/relatos', $corpo, Ips::novo());
        Teste::ok($r['status'] === $status && $r['json'] === ['erro' => $erro], "{$desc} → {$status} {$erro}");
    }
    Teste::igual($antes + 4, (int) um($pdo, 'SELECT COUNT(*) FROM relatos WHERE ponto_id = ?', [$J]), 'nenhum relato inválido gravado');

    // ============================================================ moderação
    Teste::grupo('Painel: moderação de relatos');
    $r = adm('GET', '/api/admin/relatos', $cGeral);
    $lista = $r['json']['relatos'] ?? [];
    Teste::ok($r['status'] === 200 && count($lista) >= 4, 'admin geral lista os relatos');
    Teste::ok(($lista[0]['status_moderacao'] ?? '') === 'pendente', 'pendentes primeiro');
    $doK = (int) um($pdo, 'SELECT id FROM relatos WHERE ponto_id = ? ORDER BY id DESC LIMIT 1', [$K]);
    $relId = (int) $rel['id'];
    $r = adm('GET', '/api/admin/relatos', $cJ);
    Teste::ok($r['status'] === 403 && $r['json'] === ['erro' => 'somente_admin_geral'], 'admin de um ponto não lê relatos (nem os do próprio ponto) → 403');
    Teste::igual(403, adm('PATCH', "/api/admin/relatos/{$relId}", $cJ, ['status' => 'rejeitado'])['status'], 'admin do J moderando relato do próprio J → 403');
    Teste::igual('pendente', um($pdo, 'SELECT status_moderacao FROM relatos WHERE id = ?', [$relId]), 'relato continua pendente');
    $r = adm('PATCH', "/api/admin/relatos/{$relId}", $cGeral, ['status' => 'aprovado']);
    Teste::ok($r['status'] === 200 && $r['json'] === ['id' => $relId, 'status_moderacao' => 'aprovado'], 'admin geral aprova → 200');
    Teste::ok(um($pdo, 'SELECT moderado_em IS NOT NULL AND moderado_por = ? FROM relatos WHERE id = ?', [$geral['id'], $relId]) == 1, 'moderado_em e moderado_por gravados');
    Teste::ok(um($pdo, 'SELECT descricao IS NULL AND especificar_outros IS NULL FROM relatos WHERE id = ?', [$relId]) == 1, 'aprovar zera descricao e especificar_outros');
    Teste::igual(2, (int) um($pdo, 'SELECT COUNT(*) FROM relato_categoria WHERE relato_id = ?', [$relId]), 'as categorias ficam');
    $pdo->prepare('UPDATE relatos SET moderado_em = NOW() - INTERVAL 85 DAY WHERE id = ?')->execute([$relId]);
    adm('PATCH', "/api/admin/relatos/{$relId}", $cGeral, ['status' => 'aprovado']);
    Teste::ok(um($pdo, 'SELECT moderado_em < NOW() - INTERVAL 84 DAY FROM relatos WHERE id = ?', [$relId]) == 1, 'remoderar mantém o primeiro moderado_em (não adia a retenção)');
    $pdo->prepare('UPDATE relatos SET moderado_em = NOW() WHERE id = ?')->execute([$relId]);
    $comOutros = (int) um($pdo, 'SELECT id FROM relatos WHERE ponto_id = ? AND especificar_outros IS NOT NULL ORDER BY id DESC LIMIT 1', [$J]);
    Teste::igual(200, adm('PATCH', "/api/admin/relatos/{$doK}", $cGeral, ['status' => 'rejeitado'])['status'], 'rejeitar → 200');
    adm('PATCH', "/api/admin/relatos/{$comOutros}", $cGeral, ['status' => 'rejeitado']);
    Teste::ok($comOutros > 0 && um($pdo, 'SELECT descricao IS NULL AND especificar_outros IS NULL FROM relatos WHERE id = ?', [$comOutros]) == 1, 'rejeitar zera especificar_outros');
    Teste::igual(400, adm('PATCH', "/api/admin/relatos/{$relId}", $cGeral, ['status' => 'pendente'])['status'], "status 'pendente' → 400");
    Teste::igual(404, adm('PATCH', '/api/admin/relatos/999999999', $cGeral, ['status' => 'aprovado'])['status'], 'relato inexistente → 404');
    Teste::igual(400, adm('GET', '/api/admin/relatos?ponto=01', $cGeral)['status'], 'filtro na URL → 400');

    // ============================================================ indicadores
    Teste::grupo('Painel: indicadores');
    // 5 relatos aprovados no ponto K, categoria 07: contagem 5 sai como número.
    for ($i = 0; $i < 5; $i++) {
        $pdo->prepare("INSERT INTO relatos (ponto_id, status_moderacao, moderado_em, moderado_por, criado_em)
                        VALUES (?, 'aprovado', NOW(), ?, DATE_FORMAT(UTC_TIMESTAMP(), '%Y-%m-%d %H:00:00'))")->execute([$K, $geral['id']]);
        $pdo->prepare('INSERT INTO relato_categoria (relato_id, categoria_id) VALUES (?, 7)')->execute([(int) $pdo->lastInsertId()]);
    }
    $r = adm('GET', '/api/admin/indicadores', $cGeral);
    $ind = $r['json'] ?? [];
    Teste::ok($r['status'] === 200 && ($ind['dados_simulados'] ?? null) === true, 'dados_simulados = true');
    Teste::igual([], semDenominador($ind), 'todo indicador com "valor" tem "de"');
    Teste::ok(str_contains(implode(' ', $ind['observacoes'] ?? []), '7 dias'), 'observação dos 7 dias de reservas');
    $esperado = [];
    foreach ($pdo->query("SELECT rc.categoria_id, COUNT(*) AS n FROM relato_categoria rc JOIN relatos r ON r.id = rc.relato_id
                           WHERE r.status_moderacao = 'aprovado' GROUP BY rc.categoria_id")->fetchAll() as $l) {
        $esperado[Pontos::idPublico((int) $l['categoria_id'])] = (int) $l['n'];
    }
    $obtido = [];
    foreach ($ind['relatos']['por_categoria'] ?? [] as $c) {
        $n = $esperado[$c['id']] ?? 0;
        $obtido[$c['id']] = $c['valor'] === ($n < 5 ? '<5' : $n);
    }
    Teste::ok(count($obtido) === 8 && !in_array(false, $obtido, true), 'por categoria: só aprovados; 0 a 4 sai "<5", 5+ sai o número');
    $porPonto = array_column($ind['relatos']['por_ponto'] ?? [], null, 'ponto_id');
    Teste::ok(($porPonto[$idJ]['valor'] ?? null) === '<5' && is_int($porPonto[$idJ]['de'] ?? null), 'por ponto: J com poucos aprovados → "<5", com o denominador');
    Teste::ok(is_int($porPonto[$idK]['valor'] ?? null) && $porPonto[$idK]['valor'] >= 5, 'por ponto: K com 5+ aprovados → número');
    $mais = [];
    foreach ($ind['relatos']['por_categoria'] ?? [] as $c) {
        if (is_int($c['valor']) && $c['valor'] < 5) {
            $mais[] = $c['id'];
        }
    }
    Teste::igual([], $mais, 'nenhuma contagem de 1 a 4 sai como número');
    Teste::igual((int) um($pdo, "SELECT COUNT(*) FROM relatos WHERE status_moderacao = 'aprovado'"), $ind['relatos']['aprovados']['valor'] ?? null, 'total de aprovados');
    Teste::ok(!str_contains($r['bruto'], 'Sem papel') && !str_contains($r['bruto'], 'Fila muito longa'), 'nenhum texto de relato nos indicadores');
    Teste::igual((int) um($pdo, 'SELECT SUM(saldo_fisico) FROM estoque'), $ind['estoque']['saldo_fisico'] ?? null, 'saldo físico total');
    $r = adm('GET', '/api/admin/indicadores', $cJ);
    $indJ = $r['json'] ?? [];
    Teste::ok(array_key_exists('relatos', $indJ) && $indJ['relatos'] === null, 'admin de um ponto: "relatos": null');
    Teste::ok(($indJ['escopo']['ponto_id'] ?? '') === $idJ && $indJ['buscas_sem_opcao_30_dias'] === null
        && ($indJ['estoque']['pontos'] ?? 0) === 1, 'admin do ponto J: indicadores só do J');

    // ============================================================ script
    Teste::grupo('Script api/scripts/criar-admin.php');
    $email = 'qa-script-' . bin2hex(random_bytes(3)) . '@teste.invalid';
    $senha = bin2hex(random_bytes(8));
    $SENHAS[] = $senha;
    $hashSenha = password_hash($senha, PASSWORD_DEFAULT);
    $rodar = static function (array $args, string $entrada) use ($ENV_OK): array {
        $p = proc_open(array_merge([PHP_BINARY, RAIZ . '/api/scripts/criar-admin.php'], $args), [0 => ['pipe', 'r'], 1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, RAIZ, $ENV_OK, ['bypass_shell' => true]);
        fwrite($pipes[0], $entrada);
        fclose($pipes[0]);
        $saida = stream_get_contents($pipes[1]) . stream_get_contents($pipes[2]);
        fclose($pipes[1]);
        fclose($pipes[2]);
        return [proc_close($p), $saida];
    };
    [$cod, $saida] = $rodar(["--email={$email}", "--ponto={$idJ}"], "{$hashSenha}\n");
    Teste::igual(0, $cod, 'cria admin a partir do hash (stdin)');
    Teste::ok(!str_contains($saida, $hashSenha) && !str_contains($saida, $senha), 'saída sem hash nem senha');
    $novo = (int) um($pdo, 'SELECT id FROM administradores WHERE email = ?', [$email]);
    if ($novo > 0) {
        $GLOBALS['ADMINS_TESTE'][] = $novo;
    }
    Teste::ok(entrar(['email' => $email, 'senha' => $senha], Ips::novo()) !== null, 'o admin criado consegue entrar');
    [$cod] = $rodar(["--email={$email}"], "{$hashSenha}\n");
    Teste::igual(1, $cod, 'e-mail repetido → recusado');
    [$cod] = $rodar(['--email=outro@teste.invalid'], "senha-em-claro\n");
    Teste::ok($cod === 2 && (int) um($pdo, "SELECT COUNT(*) FROM administradores WHERE email = 'outro@teste.invalid'") === 0, 'texto que não é hash → recusado, nada gravado');
    [$cod] = $rodar(['--email=outro@teste.invalid'], password_hash('x', PASSWORD_BCRYPT, ['cost' => 4]) . "\n");
    Teste::ok($cod === 2 && (int) um($pdo, "SELECT COUNT(*) FROM administradores WHERE email = 'outro@teste.invalid'") === 0, 'bcrypt com custo 4 → recusado');
    [$cod] = $rodar(['--email=outro@teste.invalid'], crypt('x', '$1$abcdefgh$') . "\n");
    Teste::ok($cod === 2 && (int) um($pdo, "SELECT COUNT(*) FROM administradores WHERE email = 'outro@teste.invalid'") === 0, 'hash MD5-crypt → recusado');
    $email2 = 'qa-script-' . bin2hex(random_bytes(3)) . '@teste.invalid';
    [$cod, $saida] = $rodar([], "{$email2}\n{$hashSenha}\n");
    $novo2 = (int) um($pdo, 'SELECT id FROM administradores WHERE email = ?', [$email2]);
    if ($novo2 > 0) {
        $GLOBALS['ADMINS_TESTE'][] = $novo2;
    }
    Teste::ok($cod === 0 && $novo2 > 0 && um($pdo, 'SELECT ponto_id IS NULL FROM administradores WHERE id = ?', [$novo2]) == 1, 'sem --email: lê o e-mail e depois o hash pela entrada');
    Teste::ok(!str_contains($saida, $hashSenha), 'saída sem o hash');
}
