<?php
declare(strict_types=1);

namespace HerShield\Admin;

use HerShield\Pontos;
use PDO;

/**
 * GET /api/admin/indicadores: só agregados, sempre com denominador
 * ({"valor": n, "de": d}) e "dados_simulados": true.
 *
 * Admin de um ponto vê só o próprio ponto; admin geral vê a rede inteira.
 * Reservas: a retenção apaga as finalizadas 7 dias após o fim, então os
 * números de reservas cobrem só os últimos 7 dias. Retiradas de períodos
 * maiores vêm de movimentacoes; eventos guardam 180 dias.
 * Relatos: só para o admin geral (admin de ponto recebe "relatos": null).
 * Só os aprovados entram nas contagens por categoria e por ponto, e qualquer
 * contagem de 0 a 4 sai como o texto "<5" (denominador mantido): com tão
 * poucos relatos, um número exato ajudaria a apontar quem relatou.
 * Formato: {"valor": 7, "de": 20} ou {"valor": "<5", "de": 20}.
 * Supressão secundária: se num bloco (por_categoria ou por_ponto) só UMA
 * célula sairia "<5", ela seria descoberta subtraindo do total; então a menor
 * célula visível do mesmo bloco também sai "<5" (protegerBloco).
 */
final class Indicadores
{
    public const JANELA_RESERVAS_DIAS = 7;
    public const JANELA_LONGA_DIAS = 30;
    /** Abaixo disto, a contagem de relatos sai como "<5". */
    public const MINIMO_RELATOS = 5;

    public function __construct(private PDO $pdo)
    {
    }

    /** @return array<string,mixed> */
    public function calcular(?int $pontoAdmin): array
    {
        [$filtro, $p] = $pontoAdmin === null ? ['', []] : [' AND ponto_id = ?', [$pontoAdmin]];
        $um = function (string $sql, array $params = []) {
            $st = $this->pdo->prepare($sql);
            $st->execute($params);
            return $st->fetch();
        };

        // Estoque agora.
        $e = $um('SELECT COUNT(*) AS pontos, COALESCE(SUM(saldo_fisico),0) AS saldo, COALESCE(SUM(reservas_ativas),0) AS ativas,
                         COALESCE(SUM(disponivel),0) AS disponivel, COALESCE(SUM(disponivel = 0),0) AS sem_kit
                    FROM v_estoque_disponivel WHERE 1 = 1' . $filtro, $p);
        $pontos = (int) $e['pontos'];

        // Reservas criadas nos últimos 7 dias, pelo desfecho.
        $r = $um("SELECT COUNT(*) AS criadas,
                         COALESCE(SUM(status = 'retirada'),0) AS retiradas,
                         COALESCE(SUM(status = 'cancelada'),0) AS canceladas,
                         COALESCE(SUM(status = 'expirada' OR (status = 'ativa' AND expira_em <= NOW())),0) AS expiradas,
                         COALESCE(SUM(status = 'ativa' AND expira_em > NOW()),0) AS ativas
                    FROM reservas WHERE criada_em > NOW() - INTERVAL 7 DAY" . $filtro, $p);
        $criadas = (int) $r['criadas'];
        $semEstoque7 = (int) $um("SELECT COUNT(*) AS n FROM eventos
                                   WHERE tipo = 'reserva_sem_estoque' AND criado_em > NOW() - INTERVAL 7 DAY" . $filtro, $p)['n'];

        $retiradas30 = (int) $um("SELECT COUNT(*) AS n FROM movimentacoes
                                   WHERE tipo = 'retirada' AND criada_em > NOW() - INTERVAL 30 DAY" . $filtro, $p)['n'];
        $reposto30 = (int) $um("SELECT COALESCE(SUM(quantidade),0) AS n FROM movimentacoes
                                 WHERE tipo = 'reposicao' AND criada_em > NOW() - INTERVAL 30 DAY" . $filtro, $p)['n'];
        $semOpcao30 = $pontoAdmin === null
            ? (int) $um("SELECT COUNT(*) AS n FROM eventos WHERE tipo = 'busca_sem_opcao' AND criado_em > NOW() - INTERVAL 30 DAY")['n']
            : null;   // não tem ponto: só a rede inteira

        return [
            'dados_simulados' => true,
            'gerado_em' => gmdate('Y-m-d\TH:i:s\Z'),
            'escopo' => ['ponto_id' => $pontoAdmin === null ? null : Pontos::idPublico($pontoAdmin)],
            'observacoes' => [
                'Dados simulados: pontos e estoque fictícios, só para demonstração.',
                'Reservas finalizadas são apagadas 7 dias depois do fim: os números de reservas cobrem só os últimos 7 dias.',
                'Retiradas e reposições de 30 dias vêm do histórico de movimentações.',
                'Relatos contam só depois de aprovados. Um relato pode ter mais de uma categoria, por isso a soma das categorias pode passar do total.',
                'Recusas pelo teto de reservas por ponto não entram em "sem estoque".',
            ],
            'estoque' => [
                'pontos' => $pontos,
                'saldo_fisico' => (int) $e['saldo'],
                'reservas_ativas' => ['valor' => (int) $e['ativas'], 'de' => (int) $e['saldo']],
                'kits_disponiveis' => ['valor' => (int) $e['disponivel'], 'de' => (int) $e['saldo']],
                'pontos_sem_kit' => ['valor' => (int) $e['sem_kit'], 'de' => $pontos],
            ],
            'reservas_7_dias' => [
                'criadas' => $criadas,
                'retiradas' => ['valor' => (int) $r['retiradas'], 'de' => $criadas],
                'canceladas' => ['valor' => (int) $r['canceladas'], 'de' => $criadas],
                'expiradas' => ['valor' => (int) $r['expiradas'], 'de' => $criadas],
                'ativas' => ['valor' => (int) $r['ativas'], 'de' => $criadas],
                'recusadas_sem_estoque' => ['valor' => $semEstoque7, 'de' => $criadas + $semEstoque7],
            ],
            'movimentacoes_30_dias' => [
                'retiradas' => $retiradas30,
                'kits_repostos' => $reposto30,
            ],
            'buscas_sem_opcao_30_dias' => $semOpcao30,
            'relatos' => $pontoAdmin === null ? $this->relatos() : null,
        ];
    }

    /**
     * Aplica "<5" a uma lista de contagens (0 a 4) e a supressão secundária:
     * com uma só célula escondida, esconde também a menor visível.
     * @param list<int> $valores
     * @return list<int|string>
     */
    public static function protegerBloco(array $valores): array
    {
        $marca = '<' . self::MINIMO_RELATOS;
        $saida = array_map(static fn (int $n) => $n < self::MINIMO_RELATOS ? $marca : $n, $valores);
        $visiveis = array_filter($saida, 'is_int');
        if (count($saida) - count($visiveis) === 1 && $visiveis !== []) {
            $saida[array_search(min($visiveis), $visiveis, true)] = $marca;
        }
        return $saida;
    }

    /**
     * @param list<array<string,mixed>> $linhas com 'n'
     * @return list<array<string,mixed>> com 'valor' no lugar de 'n'
     */
    private static function comValores(array $linhas, int $de, callable $montar): array
    {
        $valores = self::protegerBloco(array_map(static fn ($l) => (int) $l['n'], $linhas));
        $saida = [];
        foreach ($linhas as $i => $l) {
            $saida[] = $montar($l) + ['valor' => $valores[$i], 'de' => $de];
        }
        return $saida;
    }

    /** @return array<string,mixed> */
    private function relatos(): array
    {
        $st = $this->pdo->query('SELECT status_moderacao, COUNT(*) AS n FROM relatos GROUP BY status_moderacao');
        $porStatus = ['pendente' => 0, 'aprovado' => 0, 'rejeitado' => 0];
        foreach ($st->fetchAll() as $l) {
            $porStatus[$l['status_moderacao']] = (int) $l['n'];
        }
        $aprovados = $porStatus['aprovado'];
        $total = array_sum($porStatus);

        $st = $this->pdo->query("SELECT c.id, c.nome, COUNT(r.id) AS n
                                     FROM categorias_barreira c
                                LEFT JOIN relato_categoria rc ON rc.categoria_id = c.id
                                LEFT JOIN relatos r ON r.id = rc.relato_id AND r.status_moderacao = 'aprovado'
                                 GROUP BY c.id, c.nome ORDER BY c.id");
        $porCategoria = self::comValores($st->fetchAll(), $aprovados, static fn ($l) => [
            'id' => Pontos::idPublico((int) $l['id']),
            'nome' => $l['nome'],
        ]);

        $st = $this->pdo->query("SELECT p.id, p.nome, COUNT(r.id) AS n
                                   FROM pontos_apoio p
                              LEFT JOIN relatos r ON r.ponto_id = p.id AND r.status_moderacao = 'aprovado'
                               GROUP BY p.id, p.nome ORDER BY p.id");
        $porPonto = self::comValores($st->fetchAll(), $aprovados, static fn ($l) => [
            'ponto_id' => Pontos::idPublico((int) $l['id']),
            'nome' => $l['nome'],
        ]);

        return [
            'aprovados' => ['valor' => $aprovados, 'de' => $total],
            'pendentes' => ['valor' => $porStatus['pendente'], 'de' => $total],
            'rejeitados' => ['valor' => $porStatus['rejeitado'], 'de' => $total],
            'por_categoria' => $porCategoria,
            'por_ponto' => $porPonto,
        ];
    }
}
