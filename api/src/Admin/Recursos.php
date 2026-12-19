<?php
declare(strict_types=1);

namespace HerShield\Admin;

use HerShield\Http\ErroHttp;
use HerShield\Pontos;
use PDO;

/**
 * PATCH /api/admin/pontos/{id}/recursos {"recursos": {"01": "disponivel", ...}}
 * Só os três estados; 'nao_informado' continua sendo um estado próprio, nunca
 * convertido em 'disponivel'. Ponto sem banheiro não tem recursos (409).
 */
final class Recursos
{
    public const STATUS = ['disponivel', 'indisponivel', 'nao_informado'];

    public function __construct(private PDO $pdo)
    {
    }

    /** Grava os status pedidos (só os recursos enviados mudam). */
    public function atualizar(int $pontoId, array $corpo): void
    {
        $mapa = $corpo['recursos'] ?? null;
        if (array_diff(array_keys($corpo), ['recursos']) !== [] || !$mapa instanceof \stdClass) {
            throw new ErroHttp(400, 'requisicao_invalida');
        }
        $mapa = (array) $mapa;
        if ($mapa === [] || count($mapa) > 20) {
            throw new ErroHttp(400, 'requisicao_invalida');
        }

        $st = $this->pdo->prepare('SELECT possui_banheiro FROM pontos_apoio WHERE id = ?');
        $st->execute([$pontoId]);
        $banheiro = $st->fetchColumn();
        if ($banheiro === false) {
            throw new ErroHttp(404, 'ponto_inexistente');
        }
        if ((int) $banheiro !== 1) {
            throw new ErroHttp(409, 'sem_banheiro');
        }

        $validos = array_map('intval', $this->pdo->query('SELECT id FROM recursos')->fetchAll(PDO::FETCH_COLUMN));
        $novos = [];
        foreach ($mapa as $rid => $status) {
            $id = Pontos::idInterno((string) $rid);
            if ($id === null || !in_array($id, $validos, true) || !in_array($status, self::STATUS, true)) {
                throw new ErroHttp(422, 'recurso_invalido');
            }
            $novos[$id] = $status;
        }

        $this->pdo->beginTransaction();
        try {
            // VALUES() funciona em MySQL 5.7, 8.x e MariaDB.
            $up = $this->pdo->prepare('INSERT INTO ponto_recurso (ponto_id, recurso_id, status) VALUES (?, ?, ?)
                                       ON DUPLICATE KEY UPDATE status = VALUES(status)');
            foreach ($novos as $rid => $status) {
                $up->execute([$pontoId, $rid, $status]);
            }
            $this->pdo->prepare('UPDATE pontos_apoio SET atualizado_em = NOW() WHERE id = ?')->execute([$pontoId]);
            $this->pdo->commit();
        } catch (\Throwable $e) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            throw $e;
        }
    }
}
