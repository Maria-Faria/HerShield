<?php
declare(strict_types=1);

namespace HerShield\Admin;

use HerShield\Db;
use HerShield\Http\ErroHttp;
use HerShield\Pontos;
use HerShield\Seguranca;
use PDO;
use PDOException;

/**
 * Retirada no balcão, reposição e ajuste (skill regras-estoque).
 *
 * Retirada: lock na reserva (FOR UPDATE por codigo_hash) → lock no estoque →
 * baixa condicional (saldo_fisico > 0) → status 'retirada' com finalizada_em →
 * movimentação -1 com reserva_id (UNIQUE), tudo numa transação.
 * Ordem dos locks: reserva → estoque (a criação trava só o estoque).
 * Reposição/ajuste: lock no estoque; ajuste negativo nunca deixa o saldo
 * abaixo das reservas ativas (status = 'ativa' AND expira_em > NOW()).
 */
final class Estoque
{
    public const MAX_QUANTIDADE = 10000;

    /** @param array{admin_id:int, ponto_id:?int} $admin */
    public function __construct(private PDO $pdo, private array $cfg, private array $admin)
    {
    }

    /**
     * @return array<string,mixed>
     * @throws ErroHttp invalido (404, inclusive código de outro ponto), ja_retirada / cancelada (409), vencida (410)
     */
    public function retirar(mixed $codigoInformado): array
    {
        $codigo = Seguranca::normalizarCodigo($codigoInformado);
        if ($codigo === null) {
            throw new ErroHttp(404, 'invalido');
        }
        $hash = Seguranca::hashCodigo($codigo, $this->cfg['codigo_pepper']);
        return $this->comRepeticao(fn () => $this->retirarNaTransacao($hash));
    }

    private function retirarNaTransacao(string $hash): array
    {
        $pdo = $this->pdo;
        $pdo->beginTransaction();
        try {
            $st = $pdo->prepare('SELECT id, ponto_id, status, expira_em > NOW() AS vigente
                                   FROM reservas WHERE codigo_hash = ? FOR UPDATE');
            $st->execute([$hash]);
            $r = $st->fetch();
            if ($r === false) {
                throw new ErroHttp(404, 'invalido');
            }
            $pontoId = (int) $r['ponto_id'];
            // Código de outro ponto: a mesma resposta de código inexistente, para o
            // admin de um ponto não descobrir códigos vivos nos outros.
            if ($this->admin['ponto_id'] !== null && $this->admin['ponto_id'] !== $pontoId) {
                throw new ErroHttp(404, 'invalido');
            }

            if ($r['status'] !== 'ativa') {
                throw match ($r['status']) {
                    'retirada' => new ErroHttp(409, 'ja_retirada'),
                    'cancelada' => new ErroHttp(409, 'cancelada'),
                    default => new ErroHttp(410, 'vencida'),
                };
            }
            if ((int) $r['vigente'] !== 1) {
                // Vencida e ainda não varrida pelo cron: registra a expiração e recusa.
                $pdo->prepare("UPDATE reservas SET status = 'expirada', finalizada_em = expira_em
                                WHERE id = ? AND status = 'ativa'")->execute([(int) $r['id']]);
                $pdo->commit();
                throw new ErroHttp(410, 'vencida');
            }

            $pdo->prepare('SELECT saldo_fisico FROM estoque WHERE ponto_id = ? FOR UPDATE')->execute([$pontoId]);
            $baixa = $pdo->prepare('UPDATE estoque SET saldo_fisico = saldo_fisico - 1, versao = versao + 1
                                     WHERE ponto_id = ? AND saldo_fisico > 0');
            $baixa->execute([$pontoId]);
            if ($baixa->rowCount() !== 1) {
                error_log('inconsistencia_estoque ponto_id=' . $pontoId);
                throw new ErroHttp(409, 'inconsistencia_estoque');
            }

            $fim = $pdo->prepare("UPDATE reservas SET status = 'retirada', finalizada_em = NOW()
                                   WHERE id = ? AND status = 'ativa'");
            $fim->execute([(int) $r['id']]);
            if ($fim->rowCount() !== 1) {
                throw new ErroHttp(409, 'ja_retirada');
            }

            try {
                $pdo->prepare("INSERT INTO movimentacoes (ponto_id, tipo, quantidade, reserva_id, admin_id, criada_em)
                               VALUES (?, 'retirada', -1, ?, ?, NOW())")
                    ->execute([$pontoId, (int) $r['id'], $this->admin['admin_id']]);
            } catch (PDOException $e) {
                if (Db::codigoMysql($e) === 1062) {     // UNIQUE(reserva_id): segunda retirada
                    throw new ErroHttp(409, 'ja_retirada');
                }
                throw $e;
            }
            $saida = ['status' => 'retirada'] + $this->situacao($pontoId);
            $pdo->commit();
            return $saida;
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }

    /**
     * @param array<string,mixed> $corpo {ponto_id, tipo: reposicao|ajuste, quantidade}
     * @return array<string,mixed>
     */
    public function movimentar(array $corpo): array
    {
        if (array_diff(array_keys($corpo), ['ponto_id', 'tipo', 'quantidade']) !== []) {
            throw new ErroHttp(400, 'requisicao_invalida');
        }
        $pontoId = Pontos::idInterno($corpo['ponto_id'] ?? null);
        $tipo = $corpo['tipo'] ?? 'reposicao';
        $q = $corpo['quantidade'] ?? null;
        if ($pontoId === null || !in_array($tipo, ['reposicao', 'ajuste'], true) || !is_int($q)
            || abs($q) > self::MAX_QUANTIDADE || $q === 0 || ($tipo === 'reposicao' && $q < 0)) {
            throw new ErroHttp(400, 'requisicao_invalida');
        }
        $this->exigirEscopo($pontoId);

        $st = $this->pdo->prepare('SELECT COUNT(*) FROM pontos_apoio WHERE id = ?');
        $st->execute([$pontoId]);
        if ((int) $st->fetchColumn() === 0) {
            throw new ErroHttp(404, 'ponto_inexistente');
        }
        // Ponto sem linha de estoque: cria com 0 (o ponto já existe, a FK passa).
        $this->pdo->prepare('INSERT IGNORE INTO estoque (ponto_id, saldo_fisico) VALUES (?, 0)')->execute([$pontoId]);

        return $this->comRepeticao(function () use ($pontoId, $tipo, $q): array {
            $pdo = $this->pdo;
            $pdo->beginTransaction();
            try {
                $st = $pdo->prepare('SELECT saldo_fisico FROM estoque WHERE ponto_id = ? FOR UPDATE');
                $st->execute([$pontoId]);
                $saldo = (int) $st->fetchColumn();
                if ($q < 0) {
                    $st = $pdo->prepare("SELECT COUNT(*) FROM reservas
                                          WHERE ponto_id = ? AND status = 'ativa' AND expira_em > NOW()");
                    $st->execute([$pontoId]);
                    $ativas = (int) $st->fetchColumn();
                    if ($saldo + $q < $ativas) {
                        // O front usa os dois números para dizer "tire no máximo saldo − ativas".
                        throw new ErroHttp(409, 'abaixo_das_reservas', [], ['saldo_fisico' => $saldo, 'reservas_ativas' => $ativas]);
                    }
                }
                $pdo->prepare('UPDATE estoque SET saldo_fisico = saldo_fisico + ?, versao = versao + 1 WHERE ponto_id = ?')
                    ->execute([$q, $pontoId]);
                $pdo->prepare('INSERT INTO movimentacoes (ponto_id, tipo, quantidade, reserva_id, admin_id, criada_em)
                               VALUES (?, ?, ?, NULL, ?, NOW())')
                    ->execute([$pontoId, $tipo, $q, $this->admin['admin_id']]);
                $saida = ['tipo' => $tipo, 'quantidade' => $q] + $this->situacao($pontoId);
                $pdo->commit();
                return $saida;
            } catch (\Throwable $e) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                throw $e;
            }
        });
    }

    /** Admin de um ponto só mexe nele. */
    /**
     * Estoque por ponto (v_estoque_disponivel: ativa = status 'ativa' e expira_em > NOW()).
     * Admin geral: todos os pontos; admin de ponto: só o dele.
     * @return list<array{ponto_id:string, nome:string, saldo_fisico:int, reservas_ativas:int, kits_disponiveis:int}>
     */
    public function listar(): array
    {
        $sql = 'SELECT v.ponto_id, p.nome, v.saldo_fisico, v.reservas_ativas, v.disponivel
                  FROM v_estoque_disponivel v JOIN pontos_apoio p ON p.id = v.ponto_id';
        $params = [];
        if ($this->admin['ponto_id'] !== null) {
            $sql .= ' WHERE v.ponto_id = ?';
            $params[] = $this->admin['ponto_id'];
        }
        $st = $this->pdo->prepare($sql . ' ORDER BY v.ponto_id');
        $st->execute($params);
        return array_map(static fn ($l) => [
            'ponto_id' => Pontos::idPublico((int) $l['ponto_id']),
            'nome' => $l['nome'],
            'saldo_fisico' => (int) $l['saldo_fisico'],
            'reservas_ativas' => (int) $l['reservas_ativas'],
            'kits_disponiveis' => (int) $l['disponivel'],
        ], $st->fetchAll());
    }

    public function exigirEscopo(int $pontoId): void
    {
        if ($this->admin['ponto_id'] !== null && $this->admin['ponto_id'] !== $pontoId) {
            throw new ErroHttp(403, 'outro_ponto');
        }
    }

    /** @return array{ponto_id:string, saldo_fisico:int, reservas_ativas:int, kits_disponiveis:int} */
    private function situacao(int $pontoId): array
    {
        $st = $this->pdo->prepare('SELECT saldo_fisico, reservas_ativas, disponivel FROM v_estoque_disponivel WHERE ponto_id = ?');
        $st->execute([$pontoId]);
        $v = $st->fetch();
        return [
            'ponto_id' => Pontos::idPublico($pontoId),
            'saldo_fisico' => (int) $v['saldo_fisico'],
            'reservas_ativas' => (int) $v['reservas_ativas'],
            'kits_disponiveis' => (int) $v['disponivel'],
        ];
    }

    /** 1213 (deadlock): repete a transação uma vez. */
    private function comRepeticao(callable $f): array
    {
        for ($i = 1; ; $i++) {
            try {
                return $f();
            } catch (PDOException $e) {
                if (Db::codigoMysql($e) === 1213 && $i < 2) {
                    continue;
                }
                throw $e;
            }
        }
    }
}
