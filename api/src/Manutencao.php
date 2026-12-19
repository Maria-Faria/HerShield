<?php
declare(strict_types=1);

namespace HerShield;

use PDO;

/**
 * SQL dos crons, igual a database/README.md ("Comandos do cron de retenção").
 * Compatível com MySQL 5.7/8 e MariaDB 10.2+: UPDATE/DELETE simples, sem
 * SKIP LOCKED nem CTE. Todos idempotentes. Cada passo devolve só o número
 * de linhas afetadas (o log não leva códigos, IPs nem textos).
 */
final class Manutencao
{
    /** Cron de 5 min: expira as vencidas e limpa o rate limit. @return array<string,int> */
    public static function expirar(PDO $pdo): array
    {
        return [
            'expirar_reservas' => $pdo->exec(
                "UPDATE reservas SET status = 'expirada', finalizada_em = expira_em
                  WHERE status = 'ativa' AND expira_em <= NOW()"),
            'limpar_tentativas' => $pdo->exec(
                'DELETE FROM tentativas_codigo WHERE janela < NOW() - INTERVAL 24 HOUR'),
        ];
    }

    /** Cron diário de retenção. @return array<string,int> */
    public static function limpar(PDO $pdo, array $cfg = []): array
    {
        $passos = self::expirar($pdo);   // as vencidas viram 'expirada' antes de apagar

        // R1. Reservas finalizadas há mais de 7 dias. A movimentação da retirada
        // fica, com reserva_id = NULL (UPDATE explícito, com ou sem ON DELETE SET NULL).
        $pdo->beginTransaction();
        try {
            $passos['soltar_movimentacoes'] = $pdo->exec(
                "UPDATE movimentacoes m
                   JOIN reservas r ON r.id = m.reserva_id
                    SET m.reserva_id = NULL
                  WHERE r.status <> 'ativa' AND r.finalizada_em < NOW() - INTERVAL 7 DAY");
            $passos['apagar_reservas'] = $pdo->exec(
                "DELETE FROM reservas
                  WHERE status <> 'ativa' AND finalizada_em < NOW() - INTERVAL 7 DAY");
            $pdo->commit();
        } catch (\Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }

        $passos['apagar_relatos_rejeitados'] = $pdo->exec(
            "DELETE FROM relatos
              WHERE status_moderacao = 'rejeitado' AND moderado_em < NOW() - INTERVAL 30 DAY");
        $passos['apagar_relatos_pendentes'] = $pdo->exec(
            "DELETE FROM relatos
              WHERE status_moderacao = 'pendente' AND criado_em < NOW() - INTERVAL 30 DAY");
        $passos['zerar_texto_relatos'] = $pdo->exec(
            "UPDATE relatos SET descricao = NULL, especificar_outros = NULL
              WHERE status_moderacao <> 'pendente' AND moderado_em < NOW() - INTERVAL 90 DAY
                AND (descricao IS NOT NULL OR especificar_outros IS NOT NULL)");
        $passos['apagar_eventos'] = $pdo->exec(
            'DELETE FROM eventos WHERE criado_em < NOW() - INTERVAL 180 DAY');
        if (!empty($cfg['session_save_path']) && !empty($cfg['session_save_path_ok'])) {
            $passos['apagar_sessoes'] = self::apagarSessoes((string) $cfg['session_save_path']);
        }
        return $passos;
    }

    /**
     * Sessões do painel com mais de 8 h sem gravação (a duração máxima da
     * sessão): o arquivo some mesmo se o gc do PHP não rodar.
     */
    public static function apagarSessoes(string $dir, int $idadeS = 8 * 3600): int
    {
        $n = 0;
        foreach (glob(rtrim($dir, '/\\') . '/sess_*') ?: [] as $arq) {
            if (is_file($arq) && filemtime($arq) < time() - $idadeS && @unlink($arq)) {
                $n++;
            }
        }
        return $n;
    }

    /** Executa um cron pela linha de comando; recusa qualquer outra SAPI. */
    public static function rodarCli(string $nome, callable $tarefa): int
    {
        if (PHP_SAPI !== 'cli') {
            http_response_code(404);
            return 1;
        }
        try {
            $cfg = Config::carregar(false);                 // o cron não usa os peppers
            $passos = $tarefa(Db::conectar($cfg), $cfg);
            foreach ($passos as $passo => $linhas) {
                fwrite(STDOUT, sprintf("%s %s %s=%d\n", gmdate('Y-m-d\TH:i:s\Z'), $nome, $passo, $linhas));
            }
            return 0;
        } catch (\Throwable $e) {
            fwrite(STDERR, sprintf("%s %s falhou tipo=%s sql=%s\n", gmdate('Y-m-d\TH:i:s\Z'), $nome,
                get_class($e), Db::codigoMysql($e) ?? '-'));
            return 1;
        }
    }
}
