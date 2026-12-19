<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

/**
 * Utilitários dos testes da API (sem PHPUnit, sem dependências).
 *
 * - Teste: asserções com saída clara e contagem de falhas.
 * - Servidores: sobe e para `php -S` (no Windows o servidor embutido atende
 *   uma requisição por vez, então a concorrência usa vários servidores).
 * - Http: curl com IP de origem escolhido (127.x.y.z) para simular pessoas
 *   diferentes sem afrouxar o rate limit; curl_multi para requisições paralelas.
 */

final class Teste
{
    public static int $ok = 0;
    /** @var list<string> */
    public static array $falhas = [];
    private static string $grupo = '';

    public static function grupo(string $nome): void
    {
        self::$grupo = $nome;
        echo "\n== {$nome}\n";
    }

    public static function ok(bool $cond, string $descricao, string $detalhe = ''): bool
    {
        if ($cond) {
            self::$ok++;
            echo "  [ok]    {$descricao}\n";
        } else {
            self::$falhas[] = self::$grupo . ': ' . $descricao . ($detalhe !== '' ? " ({$detalhe})" : '');
            echo "  [FALHA] {$descricao}" . ($detalhe !== '' ? " -> {$detalhe}" : '') . "\n";
        }
        return $cond;
    }

    public static function igual(mixed $esperado, mixed $obtido, string $descricao): bool
    {
        return self::ok($esperado === $obtido, $descricao,
            'esperado ' . json_encode($esperado, JSON_UNESCAPED_UNICODE) . ', obtido ' . json_encode($obtido, JSON_UNESCAPED_UNICODE));
    }
}

final class Servidores
{
    /** Diretivas -d extras para todos os servidores (ex.: session.save_path temporário). */
    public static array $ini = [];
    /** @var array<int, resource> */
    private static array $procs = [];

    /**
     * @param array<string,string> $env  ambiente COMPLETO do processo
     */
    public static function subir(int $porta, array $env, string $logErro, string $logSaida): void
    {
        if (self::portaOcupada($porta)) {
            throw new RuntimeException("porta {$porta} ocupada");
        }
        $raiz = RAIZ;
        $cmd = [PHP_BINARY, '-d', 'display_errors=0', '-d', 'log_errors=1', '-d', 'error_log=' . $logErro];
        foreach (self::$ini as $diretiva) {
            array_push($cmd, '-d', $diretiva);
        }
        array_push($cmd,
            '-S', "127.0.0.1:{$porta}", '-t', "{$raiz}/api/public", "{$raiz}/api/public/router.php");
        $proc = proc_open($cmd, [0 => ['pipe', 'r'], 1 => ['file', $logSaida, 'a'], 2 => ['file', $logSaida, 'a']],
            $pipes, $raiz, $env, ['bypass_shell' => true]);
        if (!is_resource($proc)) {
            throw new RuntimeException("não subiu o servidor na porta {$porta}");
        }
        self::$procs[$porta] = $proc;
        for ($i = 0; $i < 100; $i++) {
            if (self::portaOcupada($porta)) {
                return;
            }
            usleep(50_000);
        }
        throw new RuntimeException("servidor da porta {$porta} não respondeu");
    }

    public static function parar(int $porta): void
    {
        if (!isset(self::$procs[$porta])) {
            return;
        }
        proc_terminate(self::$procs[$porta]);
        proc_close(self::$procs[$porta]);
        unset(self::$procs[$porta]);
        for ($i = 0; $i < 100 && self::portaOcupada($porta); $i++) {
            usleep(50_000);
        }
    }

    public static function pararTodos(): void
    {
        foreach (array_keys(self::$procs) as $porta) {
            self::parar($porta);
        }
    }

    public static function portaOcupada(int $porta): bool
    {
        $s = @fsockopen('127.0.0.1', $porta, $errno, $errstr, 0.2);
        if ($s === false) {
            return false;
        }
        fclose($s);
        return true;
    }
}

final class Http
{
    public static int $porta = 8000;

    /**
     * @param array<string,mixed>|string|null $corpo  array = JSON; string = corpo cru
     * @return array{status:int, json:mixed, headers:array<string,string>, bruto:string}
     */
    public static function req(string $metodo, string $caminho, array|string|null $corpo = null,
        string $ip = '127.0.0.1', ?int $porta = null, array $headers = []): array
    {
        $r = self::multi([[$metodo, $caminho, $corpo, $ip, $porta ?? self::$porta, $headers]]);
        return $r[0];
    }

    /**
     * Requisições em paralelo (curl_multi).
     * @param list<array{0:string,1:string,2:mixed,3:string,4:int,5?:array}> $specs
     * @return list<array{status:int, json:mixed, headers:array<string,string>, bruto:string}>
     */
    public static function multi(array $specs): array
    {
        $mh = curl_multi_init();
        $hs = [];
        $cabecalhos = [];
        $cookies = [];
        foreach ($specs as $i => $s) {
            [$metodo, $caminho, $corpo, $ip, $porta] = $s;
            $extra = $s[5] ?? [];
            $ch = curl_init("http://127.0.0.1:{$porta}{$caminho}");
            $h = [];
            if (is_array($corpo)) {
                $corpo = json_encode($corpo === [] ? new stdClass() : $corpo);
                $h[] = 'Content-Type: application/json';
            }
            foreach ($extra as $k => $v) {
                $h[] = "{$k}: {$v}";
            }
            $cabecalhos[$i] = [];
            $cookies[$i] = [];
            curl_setopt_array($ch, [
                CURLOPT_CUSTOMREQUEST => $metodo,
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_INTERFACE => $ip,
                CURLOPT_HTTPHEADER => $h,
                CURLOPT_TIMEOUT => 30,
                CURLOPT_HEADERFUNCTION => static function ($ch, string $linha) use (&$cabecalhos, &$cookies, $i): int {
                    if (str_contains($linha, ':')) {
                        [$k, $v] = explode(':', $linha, 2);
                        if (strtolower(trim($k)) === 'set-cookie') {
                            $cookies[$i][] = trim($v);
                        }
                        $cabecalhos[$i][strtolower(trim($k))] = trim($v);
                    }
                    return strlen($linha);
                },
            ]);
            if (is_string($corpo)) {
                curl_setopt($ch, CURLOPT_POSTFIELDS, $corpo);
            }
            curl_multi_add_handle($mh, $ch);
            $hs[$i] = $ch;
        }
        do {
            $st = curl_multi_exec($mh, $ativos);
            if ($ativos) {
                curl_multi_select($mh, 0.5);
            }
        } while ($ativos && $st === CURLM_OK);

        $saida = [];
        foreach ($hs as $i => $ch) {
            $bruto = (string) curl_multi_getcontent($ch);
            $saida[$i] = [
                'status' => (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE),
                'json' => json_decode($bruto, true),
                'headers' => $cabecalhos[$i],
                'cookies' => $cookies[$i],
                'bruto' => $bruto,
            ];
            curl_multi_remove_handle($mh, $ch);
            curl_close($ch);
        }
        curl_multi_close($mh);
        return $saida;
    }
}

/** Gera IPs de loopback únicos para simular pessoas diferentes. */
final class Ips
{
    private static int $n = 0;

    public static function novo(): string
    {
        self::$n++;
        return sprintf('127.%d.%d.%d', 20 + intdiv(self::$n, 62500) % 200, intdiv(self::$n, 250) % 250, self::$n % 250 + 1);
    }
}

/** Se faltar pouco para virar a janela do rate limit, espera a próxima (evita teste instável). */
function esperarJanela(int $segundos, int $folga = 20): void
{
    $resta = $segundos - (time() % $segundos);
    if ($resta < $folga) {
        echo "  (aguardando {$resta}s pela próxima janela de rate limit)\n";
        sleep($resta + 1);
    }
}

function pepperAleatorio(): string
{
    return bin2hex(random_bytes(32));
}

/** Roda um script PHP de cron e devolve [código de saída, saída]. */
function rodarCli(string $script, array $env, string $log): array
{
    $proc = proc_open([PHP_BINARY, $script], [0 => ['pipe', 'r'], 1 => ['pipe', 'w'], 2 => ['pipe', 'w']],
        $pipes, RAIZ, $env, ['bypass_shell' => true]);
    fclose($pipes[0]);
    $saida = stream_get_contents($pipes[1]) . stream_get_contents($pipes[2]);
    fclose($pipes[1]);
    fclose($pipes[2]);
    $codigo = proc_close($proc);
    file_put_contents($log, $saida, FILE_APPEND);
    return [$codigo, $saida];
}

function um(PDO $pdo, string $sql, array $p = []): mixed
{
    $st = $pdo->prepare($sql);
    $st->execute($p);
    return $st->fetchColumn();
}

/** Apaga o diretório temporário da execução (logs e sessões). */
function limparTmp(string $dir): void
{
    // Um nível de subdiretórios (sessoes/, sessoes-cron/).
    foreach (glob("{$dir}/*") ?: [] as $f) {
        if (is_dir($f)) {
            array_map("unlink", array_filter(glob("{$f}/*") ?: [], "is_file"));
            @rmdir($f);
        } else {
            @unlink($f);
        }
    }
    @rmdir($dir);
}
