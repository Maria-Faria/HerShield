<?php
declare(strict_types=1);

/**
 * Testes de unidade (sem banco e sem rede): horário, regra de reserva por
 * horário, código, IP, HTTPS, CORS_ORIGIN e peppers.
 * Rodam no começo de run.php, ou sozinhos com `run.php --unidade`.
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

use HerShield\Config;
use HerShield\Horario;
use HerShield\Seguranca;

function testesUnidade(string $pepper): void
{
    Teste::grupo('Unidade: horário (America/Sao_Paulo, igual ao front)');
    $ubs = ['segunda_a_sexta' => ['abre' => '07:00', 'fecha' => '19:00'], 'sabado' => ['abre' => '08:00', 'fecha' => '12:00'], 'domingo' => null];
    $h24 = array_fill_keys(Horario::DIAS, ['abre' => '00:00', 'fecha' => '23:59']);
    $em = static fn (string $s) => new DateTimeImmutable($s);
    $s = Horario::situacao($ubs, $em('2026-12-18T10:00:00-03:00'));
    Teste::ok($s['aberto_agora'] && $s['fecha_as'] === '19:00' && $s['proxima_abertura'] === null, 'sexta 10:00 → aberto, fecha às 19:00');
    Teste::ok(Horario::situacao($ubs, $em('2026-12-18T13:00:00Z'))['aberto_agora'], 'entrada em UTC (13:00Z = 10:00 SP) → aberto');
    Teste::igual('2026-12-19T08:00:00-03:00', Horario::situacao($ubs, $em('2026-12-18T19:00:00-03:00'))['proxima_abertura'], 'sexta 19:00 → fechado, abre sábado 08:00');
    Teste::igual('2026-12-18T07:00:00-03:00', Horario::situacao($ubs, $em('2026-12-18T06:59:00-03:00'))['proxima_abertura'], 'sexta 06:59 → abre hoje 07:00');
    Teste::igual('2026-12-21T07:00:00-03:00', Horario::situacao($ubs, $em('2026-12-19T12:30:00-03:00'))['proxima_abertura'], 'sábado 12:30 → abre segunda 07:00');
    Teste::ok(!Horario::situacao($ubs, $em('2026-12-20T10:00:00-03:00'))['aberto_agora'], 'domingo (null) → fechado');
    Teste::ok(Horario::situacao($h24, $em('2026-12-18T23:59:30-03:00'))['aberto_agora'], '24 h: 23:59 ainda aberto');
    Teste::ok(Horario::situacao($h24, $em('2026-12-18T00:00:00-03:00'))['aberto_agora'], '24 h: 00:00 aberto');
    $nunca = Horario::situacao(array_fill_keys(Horario::DIAS, null), $em('2026-12-18T10:00:00-03:00'));
    Teste::ok(!$nunca['aberto_agora'] && $nunca['proxima_abertura'] === null, 'sem horário nenhum → fechado, sem próxima abertura');
    
    Teste::grupo('Unidade: código, IP e peppers');
    Teste::igual('482913', Seguranca::normalizarCodigo('482 913'), 'normaliza "482 913"');
    Teste::igual('482913', Seguranca::normalizarCodigo('482-913'), 'normaliza "482-913"');
    foreach (['12345', 'abcdef', '1234567', '', '482913x', '４８２９１３'] as $ruim) {
        Teste::igual(null, Seguranca::normalizarCodigo($ruim), 'recusa ' . json_encode($ruim));
    }
    Teste::igual(null, Seguranca::normalizarCodigo(482913), 'recusa número (perderia zeros à esquerda)');
    $todos = [];
    for ($i = 0; $i < 2000; $i++) {
        $todos[] = Seguranca::gerarCodigo();
    }
    Teste::ok(count(array_filter($todos, static fn ($c) => preg_match('/^\d{6}$/', $c))) === 2000, 'gerarCodigo: sempre 6 dígitos');
    Teste::igual(Seguranca::chaveIp('2001:db8:1:2::1'), Seguranca::chaveIp('2001:db8:1:2:ffff:eeee:dddd:cccc'), 'IPv6 agrupado por /64');
    Teste::ok(Seguranca::chaveIp('2001:db8:1:2::1') !== Seguranca::chaveIp('2001:db8:1:3::1'), 'IPv6 de outro /64 conta separado');
    Teste::igual('1.2.3.4', Seguranca::chaveIp('::ffff:1.2.3.4'), 'IPv4 mapeado em IPv6 conta como IPv4');
    Teste::igual('ip_invalido', Seguranca::chaveIp('x'), 'IP inválido cai num balde só');
    Teste::ok(Config::pepperValido(str_repeat('a', 64)) && !Config::pepperValido(str_repeat('a', 63))
        && !Config::pepperValido(str_repeat('g', 64)) && !Config::pepperValido('') && !Config::pepperValido(false), 'pepperValido: 64 hex, nada mais');
    Teste::ok(Seguranca::hashCodigo('482913', $pepper) !== Seguranca::hashCodigo('482913', pepperAleatorio()), 'HMAC depende do pepper');

    Teste::grupo('Unidade: reserva por horário (fechado / fecha_em_breve, TTL 30)');
    $r = static fn (array $sem, string $quando) => Horario::recusaReserva($sem, $em($quando), 30);
    Teste::igual(null, $r($ubs, '2026-12-18T10:00:00-03:00'), 'sexta 10:00 (fecha 19:00) → pode reservar');
    Teste::igual(null, $r($ubs, '2026-12-18T18:30:00-03:00'), 'sexta 18:30 → faltam 30 min exatos: pode');
    Teste::igual('fecha_em_breve', $r($ubs, '2026-12-18T18:30:01-03:00'), 'sexta 18:30:01 → fecha_em_breve');
    Teste::igual('fecha_em_breve', $r($ubs, '2026-12-18T18:58:00-03:00'), 'sexta 18:58 → fecha_em_breve');
    Teste::igual('fechado', $r($ubs, '2026-12-18T19:00:00-03:00'), 'sexta 19:00 → fechado');
    Teste::igual('fechado', $r($ubs, '2026-12-18T06:59:00-03:00'), 'sexta 06:59 → fechado');
    Teste::igual('fechado', $r($ubs, '2026-12-20T10:00:00-03:00'), 'domingo (null) → fechado');
    Teste::igual(null, $r($h24, '2026-12-18T23:59:30-03:00'), '24 h todo dia: 23:59 → pode (não fecha na virada)');
    // Virada do dia (18/12/2026 é sexta; 19 é sábado; 21 é segunda).
    $util24 = ['segunda_a_sexta' => ['abre' => '00:00', 'fecha' => '23:59'], 'sabado' => null, 'domingo' => null];
    Teste::igual('fecha_em_breve', $r($util24, '2026-12-18T23:50:00-03:00'), '24 h na sexta, sábado fechado: sex 23:50 → fecha_em_breve');
    Teste::igual(null, $r($util24, '2026-12-18T23:29:00-03:00'), '24 h na sexta, sábado fechado: sex 23:29 → pode (31 min até a meia-noite)');
    Teste::igual(null, $r($util24, '2026-12-17T23:50:00-03:00'), '24 h seg–sex: qui 23:50 → pode (sexta abre 00:00)');
    $sabTarde = ['segunda_a_sexta' => ['abre' => '00:00', 'fecha' => '23:59'], 'sabado' => ['abre' => '08:00', 'fecha' => '12:00'], 'domingo' => null];
    Teste::igual('fecha_em_breve', $r($sabTarde, '2026-12-18T23:45:00-03:00'), '24 h na sexta, sábado abre 08:00: sex 23:45 → fecha_em_breve');
    $sabCedo = ['segunda_a_sexta' => ['abre' => '00:00', 'fecha' => '23:59'], 'sabado' => ['abre' => '00:00', 'fecha' => '00:10'], 'domingo' => null];
    Teste::igual('fecha_em_breve', $r($sabCedo, '2026-12-18T23:45:00-03:00'), 'sábado 00:00–00:10: sex 23:45 → fecha_em_breve (25 min reais)');
    Teste::igual(null, $r($sabCedo, '2026-12-18T23:35:00-03:00'), 'sábado 00:00–00:10: sex 23:35 → pode (35 min reais)');
    $noite = array_fill_keys(Horario::DIAS, ['abre' => '18:00', 'fecha' => '23:59']);
    Teste::igual('fecha_em_breve', $r($noite, '2026-12-18T23:40:00-03:00'), '18:00–23:59 todo dia (dia seguinte abre 18:00): 23:40 → fecha_em_breve');
    $ateMeiaNoite = array_fill_keys(Horario::DIAS, ['abre' => '08:00', 'fecha' => '23:59']);
    Teste::igual('fecha_em_breve', $r($ateMeiaNoite, '2026-12-18T23:45:00-03:00'), '08:00–23:59: 23:45 → fecha_em_breve');
    Teste::igual(null, $r($ateMeiaNoite, '2026-12-18T23:30:00-03:00'), '08:00–23:59: 23:30 → pode (fecha à meia-noite)');

    Teste::grupo('Unidade: HTTPS e CORS_ORIGIN');
    Teste::ok(Seguranca::exigeHttps(['REMOTE_ADDR' => '203.0.113.5']), 'HTTP de fora do loopback → exige HTTPS');
    Teste::ok(!Seguranca::exigeHttps(['REMOTE_ADDR' => '203.0.113.5', 'HTTPS' => 'on']), 'HTTPS=on → aceito');
    Teste::ok(Seguranca::exigeHttps(['REMOTE_ADDR' => '203.0.113.5', 'HTTPS' => 'off']), 'HTTPS=off → exige HTTPS');
    Teste::ok(Seguranca::exigeHttps(['REMOTE_ADDR' => '203.0.113.5', 'HTTP_X_FORWARDED_PROTO' => 'https']), 'X-Forwarded-Proto de cliente qualquer é ignorado');
    foreach (['127.0.0.1', '127.20.1.3', '::1', '::ffff:127.0.0.1'] as $ip) {
        Teste::ok(!Seguranca::exigeHttps(['REMOTE_ADDR' => $ip]), "loopback {$ip} aceita HTTP (desenvolvimento)");
    }
    Teste::ok(Seguranca::exigeHttps(['REMOTE_ADDR' => '']), 'sem REMOTE_ADDR → exige HTTPS');
    foreach (['https://hershield.example', 'https://a.b.c:8443', 'http://localhost:5173', 'http://127.0.0.1:5173', 'http://[::1]:5173'] as $o) {
        Teste::ok(Config::origemValida($o), "CORS_ORIGIN aceita {$o}");
    }
    foreach (['http://hershield.example', '*', 'https://x.example/', 'https://x.example/path', 'http://localhost.evil.example', 'null'] as $o) {
        Teste::ok(!Config::origemValida($o), "CORS_ORIGIN recusa {$o}");
    }
    Teste::grupo('Unidade: dado pessoal no texto dos relatos');
    foreach (['Sem papel no banheiro.', 'fechou às 14:30, 2 kits', 'Rua 123, sala 4', 'entre 10 e 12 h', 'faltou em 18/12/2026', 'fila de 1 hora'] as $t) {
        Teste::ok(!\HerShield\Relatos::pareceDadoPessoal($t), "passa: {$t}");
    }
    foreach (['a@b.com', 'maria.silva@exemplo.com.br', '123.456.789-09', '12345678909', '(11) 98765-4321', '11 3333-4444', '+55 11 98765 4321', '98765-4321'] as $t) {
        Teste::ok(\HerShield\Relatos::pareceDadoPessoal($t), "recusa: {$t}");
    }
    Teste::grupo('Unidade: indicadores de relatos ("<5" e supressão secundária)');
    $pb = [\HerShield\Admin\Indicadores::class, 'protegerBloco'];
    Teste::igual([7, '<5', 12, '<5'], $pb([7, 3, 12, 0]), 'duas células escondidas: nada a mais');
    Teste::igual(['<5', '<5', 12], $pb([7, 2, 12]), 'uma só escondida: a menor visível (7) também sai "<5"');
    Teste::igual([5, 9], $pb([5, 9]), 'nenhuma escondida: tudo visível');
    Teste::igual(['<5'], $pb([3]), 'célula única escondida, sem visível para esconder');
    Teste::igual(['<5', '<5', 8, 6 + 2], $pb([1, 6, 8, 8]), 'esconde só a menor visível (6)');
}
