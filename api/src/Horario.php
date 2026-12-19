<?php
declare(strict_types=1);

namespace HerShield;

use DateTimeImmutable;
use DateTimeZone;

/**
 * "Aberto agora" e próxima abertura, em America/Sao_Paulo. Mesma regra de
 * frontend/src/pages/kits/horario.ts (podeReservar):
 *   aberto se abre <= hh:mm < fecha; fecha = 23:59 vale até o fim do dia;
 *   dia sem faixa = fechado; granularidade de minuto.
 */
final class Horario
{
    public const FUSO = 'America/Sao_Paulo';
    public const DIAS = ['segunda_a_sexta', 'sabado', 'domingo'];

    /**
     * @param array<string, array{abre:string,fecha:string}|null> $semana  "HH:MM"
     * @return array{aberto_agora:bool, fecha_as:?string, proxima_abertura:?string}
     */
    public static function situacao(array $semana, DateTimeImmutable $agora): array
    {
        $local = $agora->setTimezone(new DateTimeZone(self::FUSO));
        $minutos = (int) $local->format('G') * 60 + (int) $local->format('i');
        $hoje = $semana[self::chaveDia((int) $local->format('w'))] ?? null;

        if ($hoje !== null) {
            $abre = self::minutos($hoje['abre']);
            $fecha = self::minutos($hoje['fecha']) + ($hoje['fecha'] === '23:59' ? 1 : 0);
            if ($minutos >= $abre && $minutos < $fecha) {
                return ['aberto_agora' => true, 'fecha_as' => $hoje['fecha'], 'proxima_abertura' => null];
            }
            if ($minutos < $abre) {
                return ['aberto_agora' => false, 'fecha_as' => null, 'proxima_abertura' => self::em($local, 0, $hoje['abre'])];
            }
        }

        for ($passo = 1; $passo <= 7; $passo++) {
            $dia = $local->modify("+{$passo} day");
            $faixa = $semana[self::chaveDia((int) $dia->format('w'))] ?? null;
            if ($faixa !== null) {
                return ['aberto_agora' => false, 'fecha_as' => null, 'proxima_abertura' => self::em($local, $passo, $faixa['abre'])];
            }
        }
        return ['aberto_agora' => false, 'fecha_as' => null, 'proxima_abertura' => null];
    }

    /**
     * Regra de horário da reserva (decisão da usuária, 18/12): só com o ponto
     * aberto agora e com pelo menos TTL minutos até o FECHAMENTO REAL, para a
     * reserva não vencer com o ponto fechado.
     *
     * Fechamento real: o "fecha" de hoje ("23:59" = meia-noite). Se hoje fecha
     * às 23:59 e o dia seguinte tem faixa que abre às "00:00", o ponto não fecha
     * na virada: o fechamento real passa a ser o "fecha" do dia seguinte (e
     * assim por diante, enquanto a cadeia 23:59 → 00:00 continuar). Por isso um
     * ponto 24 h com o dia seguinte também 24 h (ou abrindo às 00:00) não recebe
     * fecha_em_breve; já um ponto 24 h com o dia seguinte fechado (ou abrindo
     * depois das 00:00) recebe fecha_em_breve nos últimos TTL minutos antes da
     * meia-noite.
     * @return null|'fechado'|'fecha_em_breve'  null = o horário permite reservar
     */
    public static function recusaReserva(array $semana, DateTimeImmutable $agora, int $ttlMin): ?string
    {
        $local = $agora->setTimezone(new DateTimeZone(self::FUSO));
        $hoje = $semana[self::chaveDia((int) $local->format('w'))] ?? null;
        if ($hoje === null) {
            return 'fechado';
        }
        $segundos = ((int) $local->format('G') * 60 + (int) $local->format('i')) * 60 + (int) $local->format('s');
        $abre = self::minutos($hoje['abre']) * 60;
        $fecha = (self::minutos($hoje['fecha']) + ($hoje['fecha'] === '23:59' ? 1 : 0)) * 60;
        if ($segundos < $abre || $segundos >= $fecha) {
            return 'fechado';
        }
        $restante = $fecha - $segundos;
        $fim = $hoje['fecha'];
        // Segue a cadeia 23:59 → 00:00 só enquanto ela importa (TTL ≤ 240 min).
        for ($passo = 1; $fim === '23:59' && $restante < $ttlMin * 60 && $passo <= 7; $passo++) {
            $prox = $semana[self::chaveDia((int) $local->modify("+{$passo} day")->format('w'))] ?? null;
            if ($prox === null || $prox['abre'] !== '00:00') {
                break;
            }
            $restante += (self::minutos($prox['fecha']) + ($prox['fecha'] === '23:59' ? 1 : 0)) * 60;
            $fim = $prox['fecha'];
        }
        return $restante < $ttlMin * 60 ? 'fecha_em_breve' : null;
    }

    /** 0 = domingo … 6 = sábado. */
    private static function chaveDia(int $w): string
    {
        return match ($w) {
            0 => 'domingo',
            6 => 'sabado',
            default => 'segunda_a_sexta',
        };
    }

    private static function minutos(string $hhmm): int
    {
        [$h, $m] = array_map('intval', explode(':', $hhmm));
        return $h * 60 + $m;
    }

    /** ISO 8601 com o fuso local (-03:00). */
    private static function em(DateTimeImmutable $local, int $dias, string $hhmm): string
    {
        [$h, $m] = array_map('intval', explode(':', $hhmm));
        return $local->modify("+{$dias} day")->setTime($h, $m)->format('Y-m-d\TH:i:sP');
    }
}
