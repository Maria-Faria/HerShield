<?php
declare(strict_types=1);

namespace HerShield\Admin;

use HerShield\Http\ErroHttp;
use HerShield\Seguranca;
use PDO;

/**
 * Sessão do painel (skill privacidade-dados-minimos, "Painel administrativo").
 *
 * - Cookie com nome neutro (SESSION_NAME, padrão "sid"), path /api/admin,
 *   HttpOnly, SameSite=Strict e Secure fora de loopback.
 * - use_strict_mode: id de sessão desconhecido é recusado (sem fixação).
 * - session_regenerate_id(true) no login.
 * - Expira por inatividade (ADMIN_INATIVIDADE_MIN, padrão 30) e, no máximo,
 *   8 h depois do login. A cada requisição o admin é relido do banco: um admin
 *   apagado perde o acesso na hora.
 * - A sessão guarda só id do admin, ponto e dois horários. Nada de IP, e-mail
 *   ou dado da usuária.
 * - A sessão fica aberta só o tempo de ler e gravar (session_write_close),
 *   para duas abas do mesmo admin não se bloquearem.
 */
final class Sessao
{
    public const CAMINHO_COOKIE = '/api/admin';
    public const DURACAO_MAXIMA_S = 8 * 3600;

    /** @param array<string,mixed> $cfg */
    public function __construct(private PDO $pdo, private array $cfg)
    {
        if (!$cfg['session_save_path_ok']) {
            // Só o painel falha (500, antes até de conferir a senha); as rotas públicas seguem.
            throw new \HerShield\ConfigInvalida('SESSION_SAVE_PATH inexistente, sem escrita ou dentro da web');
        }
    }

    private function configurar(): void
    {
        if ($this->cfg['session_save_path'] !== null) {
            ini_set('session.save_path', $this->cfg['session_save_path']);
        }
        // Coleta de sessões vencidas em 1% das requisições (o cron limpar.php também apaga).
        ini_set('session.gc_probability', '1');
        ini_set('session.gc_divisor', '100');
        $seguro = !Seguranca::ehLoopback((string) ($_SERVER['REMOTE_ADDR'] ?? '')) || Seguranca::viaHttps($_SERVER);
        ini_set('session.use_strict_mode', '1');
        ini_set('session.use_only_cookies', '1');
        ini_set('session.use_trans_sid', '0');
        if (PHP_VERSION_ID < 80400) {           // no 8.4 são obsoletas (o padrão já é forte)
            ini_set('session.sid_length', '48');
            ini_set('session.sid_bits_per_character', '6');
        }
        ini_set('session.gc_maxlifetime', (string) ((int) $this->cfg['admin_inatividade_min'] * 60));
        session_cache_limiter('');               // o Cache-Control vem de Resposta (no-store)
        session_name($this->cfg['session_name']);
        session_set_cookie_params([
            'lifetime' => 0,
            'path' => self::CAMINHO_COOKIE,
            'secure' => $seguro,
            'httponly' => true,
            'samesite' => 'Strict',
        ]);
    }

    /**
     * Exige uma sessão válida. Com $renovar (padrão), renova a marca de
     * atividade; GET /api/admin/sessao passa false, para que o front possa
     * consultar a sessão sem mantê-la viva para sempre.
     * @return array{admin_id:int, ponto_id:?int, expira_em:int}
     * @throws ErroHttp 401 nao_autenticado
     */
    public function exigir(bool $renovar = true): array
    {
        if (!isset($_COOKIE[$this->cfg['session_name']])) {
            throw new ErroHttp(401, 'nao_autenticado');
        }
        $this->configurar();
        session_start();
        $agora = time();
        $dados = $_SESSION['hs'] ?? null;
        $inatividade = (int) $this->cfg['admin_inatividade_min'] * 60;
        if (!is_array($dados)
            || $agora - (int) ($dados['ultima'] ?? 0) > $inatividade
            || $agora - (int) ($dados['inicio'] ?? 0) > self::DURACAO_MAXIMA_S) {
            $this->destruir();
            throw new ErroHttp(401, 'nao_autenticado');
        }

        // Relê o admin: removido ou com ponto trocado vale na hora.
        $st = $this->pdo->prepare('SELECT id, ponto_id FROM administradores WHERE id = ?');
        $st->execute([(int) $dados['admin_id']]);
        $admin = $st->fetch();
        if ($admin === false) {
            $this->destruir();
            throw new ErroHttp(401, 'nao_autenticado');
        }

        if ($renovar) {
            $_SESSION['hs']['ultima'] = $agora;
        }
        session_write_close();
        $ultima = $renovar ? $agora : (int) $dados['ultima'];
        return [
            'admin_id' => (int) $admin['id'],
            'ponto_id' => $admin['ponto_id'] === null ? null : (int) $admin['ponto_id'],
            'expira_em' => min($ultima + $inatividade, (int) $dados['inicio'] + self::DURACAO_MAXIMA_S),
        ];
    }

    /** Abre a sessão depois do password_verify: id novo, dados novos. */
    public function iniciar(int $adminId): int
    {
        $this->configurar();
        session_start();
        session_regenerate_id(true);
        $_SESSION = ['hs' => ['admin_id' => $adminId, 'inicio' => time(), 'ultima' => time()]];
        session_write_close();
        return time() + (int) $this->cfg['admin_inatividade_min'] * 60;
    }

    public function encerrar(): void
    {
        $this->configurar();
        session_start();
        $this->destruir();
    }

    private function destruir(): void
    {
        $_SESSION = [];
        if (session_status() === PHP_SESSION_ACTIVE) {
            session_destroy();
        }
        $p = session_get_cookie_params();
        setcookie(session_name(), '', [
            'expires' => 1,
            'path' => $p['path'],
            'secure' => $p['secure'],
            'httponly' => true,
            'samesite' => 'Strict',
        ]);
    }
}
