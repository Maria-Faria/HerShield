<?php
declare(strict_types=1);

namespace HerShield;

use HerShield\Http\ErroHttp;
use PDO;

/**
 * Relatos de barreira (skill privacidade-dados-minimos, "Relatos de barreira").
 *
 * - Anônimos: sem IP, aparelho ou contato junto ao relato.
 * - criado_em na hora cheia (UTC), definido pelo servidor.
 * - 1 a 8 categorias válidas; especificar_outros obrigatório com "Outros" (08)
 *   e proibido sem ela; descricao e especificar_outros com até 300 caracteres.
 * - status_moderacao começa 'pendente'. O id não sai na resposta pública.
 * - Texto que parece e-mail, CPF ou telefone é recusado (422 possivel_dado_pessoal);
 *   o texto livre é zerado quando o relato é moderado.
 */
final class Relatos
{
    public const CATEGORIA_OUTROS = 8;
    public const MAX_TEXTO = 300;

    public function __construct(private PDO $pdo)
    {
    }

    /**
     * @param array<string,mixed> $corpo {ponto_id, categorias_ids, descricao?, especificar_outros?}
     * @throws ErroHttp requisicao_invalida (400), ponto_inexistente (404), categoria_invalida,
     *                  texto_longo, especificar_obrigatorio, especificar_sem_outros (422)
     */
    public function criar(array $corpo): void
    {
        if (array_diff(array_keys($corpo), ['ponto_id', 'categorias_ids', 'descricao', 'especificar_outros']) !== []) {
            throw new ErroHttp(400, 'requisicao_invalida');
        }
        $pontoId = Pontos::idInterno($corpo['ponto_id'] ?? null);
        $cats = $corpo['categorias_ids'] ?? null;
        if ($pontoId === null || !is_array($cats) || !array_is_list($cats) || $cats === [] || count($cats) > 8) {
            throw new ErroHttp(400, 'requisicao_invalida');
        }
        $ids = [];
        foreach ($cats as $c) {
            $id = Pontos::idInterno($c);
            if ($id === null) {
                throw new ErroHttp(400, 'requisicao_invalida');
            }
            $ids[$id] = true;
        }
        if (count($ids) !== count($cats)) {
            throw new ErroHttp(400, 'requisicao_invalida');        // categoria repetida
        }
        $ids = array_keys($ids);

        $descricao = self::texto($corpo['descricao'] ?? null);
        $especificar = self::texto($corpo['especificar_outros'] ?? null);
        $temOutros = in_array(self::CATEGORIA_OUTROS, $ids, true);
        if ($temOutros && $especificar === null) {
            throw new ErroHttp(422, 'especificar_obrigatorio');
        }
        if (!$temOutros && $especificar !== null) {
            throw new ErroHttp(422, 'especificar_sem_outros');
        }

        $st = $this->pdo->prepare('SELECT COUNT(*) FROM pontos_apoio WHERE id = ?');
        $st->execute([$pontoId]);
        if ((int) $st->fetchColumn() === 0) {
            throw new ErroHttp(404, 'ponto_inexistente');
        }
        $marcas = implode(',', array_fill(0, count($ids), '?'));
        $st = $this->pdo->prepare("SELECT COUNT(*) FROM categorias_barreira WHERE id IN ($marcas)");
        $st->execute($ids);
        if ((int) $st->fetchColumn() !== count($ids)) {
            throw new ErroHttp(422, 'categoria_invalida');
        }

        $this->pdo->beginTransaction();
        try {
            $this->pdo->prepare("INSERT INTO relatos (ponto_id, criado_em, descricao, especificar_outros, status_moderacao)
                                 VALUES (?, DATE_FORMAT(UTC_TIMESTAMP(), '%Y-%m-%d %H:00:00'), ?, ?, 'pendente')")
                ->execute([$pontoId, $descricao, $especificar]);
            $relatoId = (int) $this->pdo->lastInsertId();
            $ins = $this->pdo->prepare('INSERT INTO relato_categoria (relato_id, categoria_id) VALUES (?, ?)');
            foreach ($ids as $c) {
                $ins->execute([$relatoId, $c]);
            }
            $this->pdo->commit();
        } catch (\Throwable $e) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            throw $e;
        }
    }

    /** null/"" → null; texto com até 300 caracteres (mb_strlen), sem caractere de controle. */
    private static function texto(mixed $v): ?string
    {
        if ($v === null) {
            return null;
        }
        if (!is_string($v)) {
            throw new ErroHttp(400, 'requisicao_invalida');
        }
        $v = trim($v);
        if ($v === '') {
            return null;
        }
        if (mb_strlen($v, 'UTF-8') > self::MAX_TEXTO) {
            throw new ErroHttp(422, 'texto_longo');
        }
        // Controle ASCII e \p{Cf} (formatação invisível, inclusive os controles
        // bidirecionais U+202A–202E e U+2066–2069, que embaralham o texto no painel).
        if (preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]|\p{Cf}/u', $v) !== 0) {
            throw new ErroHttp(400, 'requisicao_invalida');
        }
        if (self::pareceDadoPessoal($v)) {
            throw new ErroHttp(422, 'possivel_dado_pessoal');
        }
        return $v;
    }

    /**
     * Heurística contra dado pessoal no texto livre: e-mail, ou 8+ dígitos
     * numa mesma sequência (com espaço, ponto, hífen ou parênteses no
     * meio), o que cobre CPF (11), RG e telefone fixo ou celular, com ou sem DDD/+55.
     * Números curtos (horário, "2 kits", número da rua) passam.
     */
    public static function pareceDadoPessoal(string $v): bool
    {
        if (preg_match('/[^\s@]+@[^\s@]+\.[^\s@]{2,}/u', $v) === 1) {
            return true;
        }
        preg_match_all('/[+(]?\d[\d\s().-]*\d/u', $v, $m);
        foreach ($m[0] as $trecho) {
            if (preg_match_all('/\d/', $trecho) >= 8) {
                return true;
            }
        }
        return false;
    }

    // ------------------------------------------------------------------ painel

    /**
     * Lista para moderação (só no painel). Pendentes primeiro, depois os mais
     * recentes. A rota só chama com null (admin geral); o filtro por ponto fica
     * para uso interno.
     * @return list<array<string,mixed>>
     */
    public function listar(?int $pontoAdmin): array
    {
        $sql = 'SELECT r.id, r.ponto_id, p.nome AS ponto_nome, r.criado_em, r.descricao, r.especificar_outros,
                       r.status_moderacao, r.moderado_em
                  FROM relatos r JOIN pontos_apoio p ON p.id = r.ponto_id';
        $params = [];
        if ($pontoAdmin !== null) {
            $sql .= ' WHERE r.ponto_id = ?';
            $params[] = $pontoAdmin;
        }
        $sql .= " ORDER BY r.status_moderacao = 'pendente' DESC, r.criado_em DESC, r.id DESC LIMIT 500";
        $st = $this->pdo->prepare($sql);
        $st->execute($params);
        $linhas = $st->fetchAll();
        if ($linhas === []) {
            return [];
        }

        $ids = array_map(static fn ($l) => (int) $l['id'], $linhas);
        $marcas = implode(',', array_fill(0, count($ids), '?'));
        $st = $this->pdo->prepare("SELECT rc.relato_id, c.id, c.nome FROM relato_categoria rc
                                     JOIN categorias_barreira c ON c.id = rc.categoria_id
                                    WHERE rc.relato_id IN ($marcas) ORDER BY c.id");
        $st->execute($ids);
        $cats = [];
        foreach ($st->fetchAll() as $c) {
            $cats[(int) $c['relato_id']][] = ['id' => Pontos::idPublico((int) $c['id']), 'nome' => $c['nome']];
        }

        return array_map(static fn ($l) => [
            'id' => (int) $l['id'],
            'ponto_id' => Pontos::idPublico((int) $l['ponto_id']),
            'ponto_nome' => $l['ponto_nome'],
            'criado_em' => Db::isoUtc($l['criado_em']),
            'categorias' => $cats[(int) $l['id']] ?? [],
            'descricao' => $l['descricao'],
            'especificar_outros' => $l['especificar_outros'],
            'status_moderacao' => $l['status_moderacao'],
            'moderado_em' => $l['moderado_em'] === null ? null : Db::isoUtc($l['moderado_em']),
        ], $linhas);
    }

    /**
     * Aprova ou rejeita (também permite corrigir uma moderação anterior).
     * @param array{admin_id:int, ponto_id:?int} $admin
     * @return array{id:int, status_moderacao:string}
     */
    public function moderar(int $id, array $corpo, array $admin): array
    {
        $status = $corpo['status'] ?? null;
        if (array_diff(array_keys($corpo), ['status']) !== [] || !in_array($status, ['aprovado', 'rejeitado'], true)) {
            throw new ErroHttp(400, 'requisicao_invalida');
        }
        $st = $this->pdo->prepare('SELECT ponto_id FROM relatos WHERE id = ?');
        $st->execute([$id]);
        $ponto = $st->fetchColumn();
        if ($ponto === false) {
            throw new ErroHttp(404, 'relato_inexistente');
        }
        if ($admin['ponto_id'] !== null && $admin['ponto_id'] !== (int) $ponto) {
            throw new ErroHttp(403, 'outro_ponto');
        }
        // O texto livre só serve para moderar: aprovar ou rejeitar o ZERA no mesmo
        // UPDATE (ficam ponto, categorias e data, para os agregados).
        // moderado_em guarda a PRIMEIRA moderação: remoderar não adia a retenção
        // (rejeitado é apagado 30 dias após moderado_em).
        $this->pdo->prepare('UPDATE relatos SET status_moderacao = ?, moderado_em = COALESCE(moderado_em, NOW()), moderado_por = ?,
                                    descricao = NULL, especificar_outros = NULL
                              WHERE id = ?')
            ->execute([$status, $admin['admin_id'], $id]);
        return ['id' => $id, 'status_moderacao' => $status];
    }
}
