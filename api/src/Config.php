<?php
declare(strict_types=1);

namespace HerShield;

/**
 * Lê o .env e valida a configuração. Falha fechada: qualquer valor ausente ou
 * inválido vira ConfigInvalida, e quem chama responde 500 genérico.
 *
 * Onde fica o .env (o primeiro que existir):
 *   1. HERSHIELD_ENV_PATH (variável de ambiente ou SetEnv no .htaccess);
 *   2. ~/hershield-config/.env (produção, fora de public_html);
 *   3. a raiz do repositório (desenvolvimento local).
 * Um .env dentro do DOCUMENT_ROOT é recusado: ele poderia ser baixado pela web.
 *
 * Variáveis já definidas no ambiente do processo têm precedência sobre o
 * arquivo (os testes passam peppers temporários assim, sem tocar no .env).
 */
final class Config
{
    public const TTL_PADRAO = 30;
    public const TETO_PADRAO = 50;
    public const SESSAO_PADRAO = 'sid';
    public const INATIVIDADE_PADRAO = 30;

    /** @return array<string,mixed> */
    public static function carregar(bool $exigirPeppers = true): array
    {
        self::carregarArquivo();

        $cfg = [];
        if ($exigirPeppers) {
            $cfg += self::segredos();
        }

        foreach (['DB_HOST', 'DB_NAME', 'DB_USER'] as $k) {
            if (self::valor($k) === '') {
                throw new ConfigInvalida('db_config_ausente');
            }
        }
        $cfg['db_host'] = self::valor('DB_HOST');
        $cfg['db_name'] = self::valor('DB_NAME');
        $cfg['db_user'] = self::valor('DB_USER');
        $cfg['db_pass'] = self::valor('DB_PASS');
        $cfg['db_port'] = self::inteiro('DB_PORT', 3306, 1, 65535);

        $cfg['ttl_reserva_min'] = self::inteiro('TTL_RESERVA_MIN', self::TTL_PADRAO, 1, 240);
        $cfg['teto_reservas_pct'] = self::inteiro('TETO_RESERVAS_PCT', self::TETO_PADRAO, 1, 100);

        $origem = self::valor('CORS_ORIGIN');
        if ($origem !== '' && !self::origemValida($origem)) {
            throw new ConfigInvalida('cors_origin_invalida');
        }
        $cfg['cors_origin'] = $origem;

        // Painel: nome neutro do cookie (nada de "admin") e inatividade em minutos.
        $sessao = self::valor('SESSION_NAME');
        if ($sessao !== '' && !preg_match('/^[A-Za-z][A-Za-z0-9_]{1,31}$/D', $sessao)) {
            throw new ConfigInvalida('session_name_invalido');
        }
        $cfg['session_name'] = $sessao !== '' ? $sessao : self::SESSAO_PADRAO;
        $cfg['admin_inatividade_min'] = self::inteiro('ADMIN_INATIVIDADE_MIN', self::INATIVIDADE_PADRAO, 5, 240);
        [$cfg['session_save_path'], $cfg['session_save_path_ok']] = self::caminhoSessao();

        return $cfg;
    }

    /** Só https://, exceto origens de loopback (desenvolvimento: http://localhost:5173). */
    public static function origemValida(string $origem): bool
    {
        return preg_match('#^https://[A-Za-z0-9.-]+(:\d{1,5})?$#D', $origem) === 1
            || preg_match('#^http://(localhost|127\.\d{1,3}\.\d{1,3}\.\d{1,3}|\[::1\])(:\d{1,5})?$#D', $origem) === 1;
    }

    /** 64 caracteres hex (32 bytes). */
    public static function pepperValido($v): bool
    {
        return is_string($v) && strlen($v) === 64 && ctype_xdigit($v);
    }

    /** @return array{codigo_pepper:string, rate_limit_pepper:string} */
    private static function segredos(): array
    {
        $codigo = self::valor('CODIGO_PEPPER');
        $rate = self::valor('RATE_LIMIT_PEPPER');
        if (!self::pepperValido($codigo) || !self::pepperValido($rate)
            || hash_equals(strtolower($codigo), strtolower($rate))) {
            // Só o nome da regra; nunca o valor.
            throw new ConfigInvalida('CODIGO_PEPPER/RATE_LIMIT_PEPPER ausente, malformado ou repetido');
        }
        return ['codigo_pepper' => $codigo, 'rate_limit_pepper' => $rate];
    }

    private static function valor(string $k): string
    {
        $v = getenv($k);
        return is_string($v) ? trim($v) : '';
    }

    private static function inteiro(string $k, int $padrao, int $min, int $max): int
    {
        $v = self::valor($k);
        if ($v === '') {
            return $padrao;
        }
        if (!preg_match('/^\d{1,6}$/', $v) || (int) $v < $min || (int) $v > $max) {
            throw new ConfigInvalida(strtolower($k) . '_invalido');
        }
        return (int) $v;
    }

    private static function caminhoEnv(): ?string
    {
        $candidatos = [];
        $explicito = getenv('HERSHIELD_ENV_PATH');
        if (is_string($explicito) && $explicito !== '') {
            $candidatos[] = $explicito;
        }
        $home = getenv('HOME') ?: ($_SERVER['HOME'] ?? '');
        if (is_string($home) && $home !== '') {
            $candidatos[] = rtrim($home, '/\\') . '/hershield-config/.env';
        }
        $candidatos[] = dirname(__DIR__, 2) . '/.env';

        foreach ($candidatos as $c) {
            if (is_file($c)) {
                return $c;
            }
        }
        return null;
    }

    /** O caminho (já resolvido com realpath) está dentro do DOCUMENT_ROOT ou de ~/public_html? */
    private static function dentroDaWeb(string $real): bool
    {
        $home = getenv('HOME') ?: ($_SERVER['HOME'] ?? '');
        $raizes = [
            isset($_SERVER['DOCUMENT_ROOT']) && $_SERVER['DOCUMENT_ROOT'] !== '' ? realpath((string) $_SERVER['DOCUMENT_ROOT']) : false,
            is_string($home) && $home !== '' ? realpath(rtrim($home, '/\\') . '/public_html') : false,
        ];
        $norm = static fn (string $p): string => rtrim(strtolower(str_replace('\\', '/', $p)), '/') . '/';
        foreach ($raizes as $raizWeb) {
            if ($raizWeb !== false && strncmp($norm($real), $norm($raizWeb), strlen($norm($raizWeb))) === 0) {
                return true;
            }
        }
        return false;
    }

    /**
     * SESSION_SAVE_PATH: diretório gravável, fora da web. Vazio = padrão do PHP
     * (só no desenvolvimento local). Inválido NÃO derruba a API inteira: só o
     * painel responde 500 (Sessao confere 'session_save_path_ok').
     */
    private static function caminhoSessao(): array
    {
        $v = self::valor('SESSION_SAVE_PATH');
        if ($v === '') {
            return [null, true];
        }
        $real = realpath($v);
        $ok = $real !== false && is_dir($real) && is_writable($real) && !self::dentroDaWeb($real);
        return [$ok ? $real : $v, $ok];
    }

    private static function carregarArquivo(): void
    {
        $arquivo = self::caminhoEnv();
        if ($arquivo === null) {
            return; // pode estar tudo no ambiente; a validação decide
        }

        // Recusa .env que a web alcança: dentro do DOCUMENT_ROOT ou de ~/public_html
        // (o cron roda sem DOCUMENT_ROOT, por isso a segunda checagem).
        $real = realpath($arquivo);
        if ($real !== false && self::dentroDaWeb($real)) {
            throw new ConfigInvalida('env_dentro_da_raiz_web');
        }

        $linhas = @file($arquivo, FILE_IGNORE_NEW_LINES);
        if ($linhas === false) {
            throw new ConfigInvalida('env_ilegivel');
        }
        foreach ($linhas as $linha) {
            if (!preg_match('/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/', $linha, $m)) {
                continue; // comentário ou linha vazia
            }
            [$_, $chave, $valor] = $m;
            if (preg_match('/^([\'"])(.*)\1$/', $valor, $q)) {
                $valor = $q[2];
            }
            if (getenv($chave) === false) {   // o ambiente do processo vence
                putenv($chave . '=' . $valor);
            }
        }
    }
}
