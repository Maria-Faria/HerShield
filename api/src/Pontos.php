<?php
declare(strict_types=1);

namespace HerShield;

use DateTimeImmutable;
use PDO;

/**
 * Leitura pública dos pontos de apoio (só leitura, sem lock).
 *
 * - kits_disponiveis vem de v_estoque_disponivel (saldo_fisico − reservas
 *   ativas, já com expira_em > NOW()); null se o ponto não tem estoque.
 * - Recursos: lista dos 7 recursos para ponto com banheiro; recurso sem linha
 *   vira 'nao_informado', NUNCA 'disponivel'. Sem `descricao` (a do catálogo
 *   tem termo explícito). Ponto sem banheiro: recursos = null.
 * - Sem filtro de busca (decisão nº 12): o front filtra localmente.
 */
final class Pontos
{
    /** ttl e teto vêm do Config: aceita_reserva usa a mesma regra do POST /api/reservas. */
    public function __construct(
        private PDO $pdo,
        private int $ttlMin = Config::TTL_PADRAO,
        private int $tetoPct = Config::TETO_PADRAO,
    ) {
    }

    /** @return list<array<string,mixed>> */
    public function listar(DateTimeImmutable $agora): array
    {
        return $this->montar(null, $agora);
    }

    /** @return array<string,mixed>|null */
    public function buscar(int $id, DateTimeImmutable $agora): ?array
    {
        return $this->montar($id, $agora)[0] ?? null;
    }

    /**
     * Ponto e horários (para a reserva decidir "aberto agora").
     * @return array{id:int, horario:array<string,mixed>}|null
     */
    public function horarioDe(int $id): ?array
    {
        $st = $this->pdo->prepare('SELECT id FROM pontos_apoio WHERE id = ?');
        $st->execute([$id]);
        if ($st->fetchColumn() === false) {
            return null;
        }
        return ['id' => $id, 'horario' => $this->horarios([$id])[$id]];
    }

    /** @return list<array<string,mixed>> */
    private function montar(?int $id, DateTimeImmutable $agora): array
    {
        $sql = 'SELECT p.id, p.nome, p.rua, p.numero, p.bairro, p.cidade, p.possui_banheiro,
                       v.saldo_fisico, v.reservas_ativas, v.disponivel
                  FROM pontos_apoio p
                  LEFT JOIN v_estoque_disponivel v ON v.ponto_id = p.id';
        if ($id !== null) {
            $st = $this->pdo->prepare($sql . ' WHERE p.id = ?');
            $st->execute([$id]);
        } else {
            $st = $this->pdo->query($sql . ' ORDER BY p.id');
        }
        $linhas = $st->fetchAll();
        if ($linhas === []) {
            return [];
        }

        $ids = array_map(static fn ($l) => (int) $l['id'], $linhas);
        $horarios = $this->horarios($ids);
        $recursos = $this->recursos($ids);

        $saida = [];
        foreach ($linhas as $l) {
            $pid = (int) $l['id'];
            $banheiro = (int) $l['possui_banheiro'] === 1;
            $saida[] = [
                'id' => self::idPublico($pid),
                'nome' => $l['nome'],
                'rua' => $l['rua'],
                'numero' => $l['numero'],
                'bairro' => $l['bairro'],
                'cidade' => $l['cidade'],
                'horario' => $horarios[$pid],
            ] + Horario::situacao($horarios[$pid], $agora) + [
                'kits_disponiveis' => $l['disponivel'] === null ? null : max(0, (int) $l['disponivel']),
                'aceita_reserva' => $this->aceitaReserva($horarios[$pid], $l, $agora),
                'possui_banheiro' => $banheiro,
                'recursos' => $banheiro ? ($recursos[$pid] ?? []) : null,
            ];
        }
        return $saida;
    }

    /**
     * Dica para o botão do front, com a mesma regra do POST /api/reservas:
     * horário (aberto e sem fecha_em_breve), disponível > 0 e teto por ponto.
     * A API continua sendo a fonte de verdade: a reserva refaz a conta com lock.
     */
    private function aceitaReserva(array $semana, array $l, DateTimeImmutable $agora): bool
    {
        if ($l['saldo_fisico'] === null || Horario::recusaReserva($semana, $agora, $this->ttlMin) !== null) {
            return false;
        }
        $saldo = (int) $l['saldo_fisico'];
        $ativas = (int) $l['reservas_ativas'];
        return $saldo - $ativas > 0 && $ativas < Reservas::teto($saldo, $this->tetoPct);
    }

    /** "1" → "01" (mesmo formato de id do catálogo e do front). */
    public static function idPublico(int $id): string
    {
        return str_pad((string) $id, 2, '0', STR_PAD_LEFT);
    }

    /** Aceita "01", "1" ou 1; null se não for um id válido. */
    public static function idInterno(mixed $v): ?int
    {
        if (is_int($v)) {
            return $v >= 1 && $v <= 4294967295 ? $v : null;
        }
        if (is_string($v) && preg_match('/^\d{1,10}$/D', $v)) {
            $n = (int) $v;
            return $n >= 1 && $n <= 4294967295 ? $n : null;
        }
        return null;
    }

    /**
     * @param list<int> $ids
     * @return array<int, array<string, array{abre:string,fecha:string}|null>>
     */
    private function horarios(array $ids): array
    {
        $vazio = array_fill_keys(Horario::DIAS, null);
        $saida = array_fill_keys($ids, $vazio);
        $marcas = implode(',', array_fill(0, count($ids), '?'));
        $st = $this->pdo->prepare("SELECT ponto_id, dias, TIME_FORMAT(abre, '%H:%i') AS abre, TIME_FORMAT(fecha, '%H:%i') AS fecha
                                     FROM horarios WHERE ponto_id IN ($marcas)");
        $st->execute($ids);
        foreach ($st->fetchAll() as $h) {
            $saida[(int) $h['ponto_id']][$h['dias']] = ['abre' => $h['abre'], 'fecha' => $h['fecha']];
        }
        return $saida;
    }

    /**
     * Todos os recursos para cada ponto; sem linha em ponto_recurso = nao_informado.
     * @param list<int> $ids
     * @return array<int, list<array{id:string,nome:string,status:string}>>
     */
    private function recursos(array $ids): array
    {
        $marcas = implode(',', array_fill(0, count($ids), '?'));
        $st = $this->pdo->prepare("SELECT p.id AS ponto_id, r.id, r.nome, COALESCE(pr.status, 'nao_informado') AS status
                                     FROM pontos_apoio p
                               CROSS JOIN recursos r
                                LEFT JOIN ponto_recurso pr ON pr.ponto_id = p.id AND pr.recurso_id = r.id
                                    WHERE p.id IN ($marcas)
                                 ORDER BY p.id, r.id");
        $st->execute($ids);
        $saida = [];
        foreach ($st->fetchAll() as $r) {
            $saida[(int) $r['ponto_id']][] = [
                'id' => self::idPublico((int) $r['id']),
                'nome' => $r['nome'],
                'status' => in_array($r['status'], ['disponivel', 'indisponivel'], true) ? $r['status'] : 'nao_informado',
            ];
        }
        return $saida;
    }
}
