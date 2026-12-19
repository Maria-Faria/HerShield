<?php
declare(strict_types=1);

namespace HerShield;

use DateTimeImmutable;
use HerShield\Http\ErroHttp;
use PDO;
use PDOException;

/**
 * Reserva e cancelamento (skill regras-estoque). Sem rate limit aqui: o
 * controller conta a tentativa antes de chamar o serviço.
 *
 * Invariantes:
 *  1. disponivel = saldo_fisico − ativas, nunca armazenado.
 *  2. Cria só com disponivel > 0, contado DEPOIS do SELECT … FOR UPDATE no estoque.
 *  5. "Ativa" é sempre status = 'ativa' AND expira_em > NOW().
 * O código em claro existe só no retorno de criar(); no banco vai o HMAC.
 */
final class Reservas
{
    public const MAX_TENTATIVAS_CODIGO = 3;

    /** @var callable():string */
    private $gerador;

    /**
     * @param array<string,mixed> $cfg  já validado (peppers, ttl, teto)
     * @param (callable():string)|null $gerador  só os testes trocam (colisão forçada)
     */
    public function __construct(private PDO $pdo, private array $cfg, ?callable $gerador = null)
    {
        $this->gerador = $gerador ?? [Seguranca::class, 'gerarCodigo'];
    }

    /** Máximo de reservas ativas no ponto: max(1, floor(saldo × pct / 100)). */
    public static function teto(int $saldo, int $pct): int
    {
        return max(1, intdiv($saldo * $pct, 100));
    }

    /**
     * @return array{codigo:string, ponto_id:string, criada_em:string, expira_em:string}
     * @throws ErroHttp ponto_inexistente (404), fechado / fecha_em_breve (409), sem_estoque (409), tente_novamente (503)
     */
    /**
     * @param RateLimit|null $cota cota 'reserva' (só reservas criadas): conferida
     *        e incrementada na MESMA transação; recusa = rollback = cota intacta.
     */
    public function criar(int $pontoId, DateTimeImmutable $agora, ?RateLimit $cota = null): array
    {
        $ponto = (new Pontos($this->pdo))->horarioDe($pontoId);
        if ($ponto === null) {
            throw new ErroHttp(404, 'ponto_inexistente');
        }
        // Fechado, ou fecha antes de a reserva vencer (decisão de 18/12): 409.
        $recusa = Horario::recusaReserva($ponto['horario'], $agora, (int) $this->cfg['ttl_reserva_min']);
        if ($recusa !== null) {
            throw new ErroHttp(409, $recusa);
        }

        // 1213 (deadlock): repete a transação uma vez.
        for ($tentativa = 1; ; $tentativa++) {
            try {
                return $this->criarNaTransacao($pontoId, $cota);
            } catch (PDOException $e) {
                if (Db::codigoMysql($e) === 1213 && $tentativa < 2) {
                    continue;
                }
                throw $e;
            }
        }
    }

    /** @return array{codigo:string, ponto_id:string, criada_em:string, expira_em:string} */
    private function criarNaTransacao(int $pontoId, ?RateLimit $cota): array
    {
        $pdo = $this->pdo;
        $semEstoqueReal = false;
        $pdo->beginTransaction();
        try {
            // Trava a linha do ponto: quem chegar depois espera aqui. TEM de ser o
            // primeiro comando: sob REPEATABLE READ, a primeira leitura comum fixa o
            // snapshot, e a contagem de ativas abaixo precisa vê-lo DEPOIS do lock.
            $st = $pdo->prepare('SELECT saldo_fisico FROM estoque WHERE ponto_id = ? FOR UPDATE');
            $st->execute([$pontoId]);

            $saldo = $st->fetchColumn();
            if ($saldo === false) {
                // Ponto sem estoque cadastrado: "não informado" nunca vira disponível.
                throw new ErroHttp(409, 'sem_estoque');
            }
            $saldo = (int) $saldo;

            // Cota de reservas criadas do IP (ordem fixa: estoque → cota; nada trava
            // na ordem inversa). O upsert trava a linha do IP até o commit: reservas
            // paralelas do mesmo IP se enfileiram e a terceira recebe 429. Em qualquer
            // recusa abaixo, o rollback desfaz o incremento.
            $cota?->registrar('reserva');

            // Contagem DEPOIS do lock, com a definição completa de "ativa".
            $st = $pdo->prepare("SELECT COUNT(*) FROM reservas
                                  WHERE ponto_id = ? AND status = 'ativa' AND expira_em > NOW()");
            $st->execute([$pontoId]);
            $ativas = (int) $st->fetchColumn();

            if ($saldo - $ativas <= 0) {
                $semEstoqueReal = true;
                throw new ErroHttp(409, 'sem_estoque');
            }

            // Teto de reservas simultâneas: mesma resposta neutra, sem evento.
            if ($ativas >= self::teto($saldo, (int) $this->cfg['teto_reservas_pct'])) {
                throw new ErroHttp(409, 'sem_estoque');
            }

            $ins = $pdo->prepare("INSERT INTO reservas (ponto_id, codigo_hash, status, criada_em, expira_em)
                                  VALUES (?, ?, 'ativa', NOW(), NOW() + INTERVAL ? MINUTE)");
            $codigo = null;
            for ($i = 1; $i <= self::MAX_TENTATIVAS_CODIGO; $i++) {
                $candidato = ($this->gerador)();
                try {
                    $ins->execute([$pontoId, Seguranca::hashCodigo($candidato, $this->cfg['codigo_pepper']), (int) $this->cfg['ttl_reserva_min']]);
                    $codigo = $candidato;
                    break;
                } catch (PDOException $e) {
                    // 1062 = colisão em uq_reservas_codigo_hash: só o INSERT é desfeito,
                    // a transação e o lock continuam valendo.
                    if (Db::codigoMysql($e) !== 1062) {
                        throw $e;
                    }
                }
            }
            if ($codigo === null) {
                throw new ErroHttp(503, 'tente_novamente');
            }

            $st = $pdo->prepare('SELECT criada_em, expira_em FROM reservas WHERE id = ?');
            $st->execute([(int) $pdo->lastInsertId()]);
            $r = $st->fetch();
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            if ($semEstoqueReal) {
                // Fora da transação: o indicador conta só falta real de kit.
                try {
                    Eventos::registrar($pdo, 'reserva_sem_estoque', $pontoId);
                } catch (\Throwable) {
                    error_log('evento_nao_registrado tipo=reserva_sem_estoque');
                }
            }
            throw $e;
        }

        // Único momento em que o código em claro existe. Nunca em log, URL ou banco.
        return [
            'codigo' => $codigo,
            'ponto_id' => Pontos::idPublico($pontoId),
            'criada_em' => Db::isoUtc($r['criada_em']),
            'expira_em' => Db::isoUtc($r['expira_em']),
        ];
    }

    /**
     * Cancela uma reserva ativa e vigente. Resposta neutra: inexistente,
     * malformado, vencido, já usado ou já cancelado dão o mesmo 404.
     * @throws ErroHttp codigo_invalido (404)
     */
    public function cancelar(mixed $codigoInformado): void
    {
        $codigo = Seguranca::normalizarCodigo($codigoInformado);
        if ($codigo === null) {
            throw new ErroHttp(404, 'codigo_invalido');
        }
        $st = $this->pdo->prepare("UPDATE reservas SET status = 'cancelada', finalizada_em = NOW()
                                    WHERE codigo_hash = ? AND status = 'ativa' AND expira_em > NOW()");
        $st->execute([Seguranca::hashCodigo($codigo, $this->cfg['codigo_pepper'])]);
        if ($st->rowCount() !== 1) {
            throw new ErroHttp(404, 'codigo_invalido');
        }
    }

    /**
     * Status da reserva para o app da usuária (só leitura). 'ativa' já vencida
     * sai 'expirada' (o cron ainda não varreu). Inexistente, malformado ou já
     * apagado pela retenção: o mesmo 404 neutro do cancelamento. Nenhum outro
     * dado sai (nem horário, nem ponto).
     * @return 'ativa'|'retirada'|'cancelada'|'expirada'
     */
    public function status(mixed $codigoInformado): string
    {
        $codigo = Seguranca::normalizarCodigo($codigoInformado);
        if ($codigo === null) {
            throw new ErroHttp(404, 'codigo_invalido');
        }
        $st = $this->pdo->prepare("SELECT IF(status = 'ativa' AND expira_em <= NOW(), 'expirada', status) FROM reservas WHERE codigo_hash = ?");
        $st->execute([Seguranca::hashCodigo($codigo, $this->cfg['codigo_pepper'])]);
        $status = $st->fetchColumn();
        if ($status === false) {
            throw new ErroHttp(404, 'codigo_invalido');
        }
        return (string) $status;
    }
}
