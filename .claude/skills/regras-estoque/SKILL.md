---
name: regras-estoque
description: Invariantes de estoque, reserva e retirada de kits do HerShield, com padrões SQL/PDO transacionais para MySQL e os casos de teste obrigatórios. Use sempre que for escrever ou revisar código que toque em estoque, saldo, reservas, códigos de retirada, expiração, reposição ou baixa (tabelas `estoque`, `reservas`, `movimentacoes`, endpoints `/api/reservas`, `/api/admin/retiradas`, `/api/admin/reposicoes`), e também ao escrever testes de concorrência ou ao calcular "kits disponíveis" na API ou no painel, mesmo que o pedido não fale em "invariante".
---

# Regras de estoque do HerShield

O estoque é a parte do sistema que a banca vai testar com mais rigor (BRIEFING-CONSTRUCAO.md §3.3 e §7). As metas são **zero saldo negativo** e **zero retirada duplicada**. Tudo aqui existe para que duas pessoas disputando o último kit nunca recebam o mesmo kit, e para que um código nunca libere dois kits.

A fonte de verdade do modelo é `database/schema.sql` (os comentários de cada tabela explicam as regras). Esta skill mostra como a API deve usar esse schema. Se os dois divergirem, vale o schema; corrija a skill.

## As 5 invariantes

1. `disponivel = saldo_fisico − reservas_ativas`, e esse valor nunca fica abaixo de 0.
2. Uma reserva só é criada se `disponivel > 0`, verificado **dentro da transação** com `SELECT … FOR UPDATE` na linha de `estoque`.
3. A retirada reduz `saldo_fisico`, encerra a reserva (`status = 'retirada'`) e grava a movimentação **na mesma transação**.
4. Retirada duplicada e disputa pelo último kit são bloqueadas. Código vencido, inválido ou já usado é rejeitado.
5. A expiração libera a reserva: na leitura (`expira_em > NOW()`) e, para higiene e indicadores, pelo cron da HostGator.

Por que isso importa: `disponivel` nunca é armazenado. É sempre derivado. Guardar um contador "disponível" separado cria duas fontes de verdade que divergem sob concorrência.

## Modelo relevante (resumo de `database/schema.sql`)

```
estoque       (ponto_id PK, saldo_fisico INT UNSIGNED, versao INT UNSIGNED)
reservas      (id, ponto_id, codigo_hash CHAR(64) ascii_bin UNIQUE,
               status ENUM('ativa','retirada','cancelada','expirada'),
               criada_em, expira_em, finalizada_em NULL)
movimentacoes (id, ponto_id, tipo ENUM('reposicao','retirada','ajuste'),
               quantidade INT (variação COM SINAL), reserva_id NULL UNIQUE, admin_id NULL, criada_em)
tentativas_codigo (ip_hash, acao ENUM('reserva','reserva_tentativa','cancelamento','status','validacao','relato','login','evento'),
                   janela, contagem; PK (ip_hash, acao, janela))
v_estoque_disponivel (ponto_id, saldo_fisico, reservas_ativas, disponivel)   -- view, só leitura
```

Regras que o código precisa respeitar:

- **"Reserva ativa" = `status = 'ativa' AND expira_em > NOW()`.** Sempre essa definição, inclusive nas contagens e no painel, para que uma reserva vencida e ainda não varrida pelo cron não segure estoque. `status = 'ativa'` sozinho não basta.
- **`finalizada_em` é obrigatório fora de `ativa`.** Todo `UPDATE` que muda o status para `retirada`, `cancelada` ou `expirada` preenche `finalizada_em` no mesmo comando. Reserva `ativa` tem `finalizada_em = NULL`.
- **`movimentacoes.quantidade` é a variação aplicada ao saldo, com sinal:** `reposicao` > 0, `retirada` = **−1**, `ajuste` ≠ 0 (positivo ou negativo). A soma das movimentações de um ponto explica a variação do `saldo_fisico`.
- **`movimentacoes.reserva_id`** é preenchido só na retirada e é `UNIQUE`: uma segunda retirada da mesma reserva falha no banco (erro 1062), em qualquer versão. Reposição e ajuste gravam `reserva_id = NULL` (vários NULL são permitidos).
- **Não dependa de `CHECK`.** O MySQL 5.7 aceita a sintaxe e ignora. Os `CHECK` do schema (saldo ≥ 0, sinal da quantidade, `finalizada_em` coerente com o status) são só uma rede extra. A garantia vem da API (transação, `FOR UPDATE`, update condicional) e de `UNSIGNED`, `UNIQUE` e FKs, que valem em todas as versões.
- **Não use `FOR UPDATE SKIP LOCKED` nem `NOWAIT`.** Não existem no MySQL 5.7 (nem no MariaDB antes da 10.6). Use `FOR UPDATE` simples: quem chega depois espera o lock.
- Tudo em InnoDB; sem isso não há transação nem lock de linha.

## Conexão PDO

```php
$pdo = new PDO("mysql:host=$host;dbname=$db;charset=utf8mb4", $user, $pass, [
    PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_EMULATE_PREPARES   => false,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
]);
$pdo->exec("SET time_zone = '+00:00'");
$pdo->exec("SET SESSION sql_mode = 'STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION'");
```

- **Fuso: UTC na conexão, sempre.** Todo `DATETIME` do banco está em UTC; `NOW()` só fala UTC depois do `SET time_zone = '+00:00'`. Sem ele, `NOW()` usa o fuso do servidor da HostGator e a expiração fica deslocada em horas. A conversão para America/Sao_Paulo (−03:00) acontece só na saída; datas vão ao front em ISO 8601 com fuso (`2026-12-18T14:30:00Z`).
- A exceção é `horarios.abre/fecha` (`TIME`): horário local de America/Sao_Paulo, como no catálogo.
- O modo estrito faz um negativo em `saldo_fisico UNSIGNED` virar erro em vez de ser truncado para 0.

## Padrões SQL/PDO

### Criar reserva (lock na linha do estoque)

```php
const TTL_RESERVA_MIN = 30;              // ou TTL_RESERVA_MIN do .env (validado no bootstrap)
const MAX_TENTATIVAS_CODIGO = 3;
const TETO_RESERVAS_PCT = 50;            // ou TETO_RESERVAS_PCT do .env; ver "Teto de reservas por ponto"

// $cfg vem do bootstrap (ver "Segredos obrigatórios"): a API nem chega aqui sem os peppers.

$pdo->beginTransaction();
try {
    // Trava a linha do ponto: quem chegar depois espera aqui.
    $st = $pdo->prepare('SELECT saldo_fisico FROM estoque WHERE ponto_id = ? FOR UPDATE');
    $st->execute([$pontoId]);
    $saldo = $st->fetchColumn();
    if ($saldo === false) { $pdo->rollBack(); return resposta(404, ['erro' => 'ponto_inexistente']); }

    // Contagem DEPOIS do lock, com a definição completa de "ativa".
    $st = $pdo->prepare("SELECT COUNT(*) FROM reservas
                         WHERE ponto_id = ? AND status = 'ativa' AND expira_em > NOW()");
    $st->execute([$pontoId]);
    $ativas = (int) $st->fetchColumn();

    if ((int) $saldo - $ativas <= 0) {
        $pdo->rollBack();
        registrarEvento($pdo, 'reserva_sem_estoque', $pontoId); // fora da transação
        return resposta(409, ['erro' => 'sem_estoque']);       // o front sugere outro ponto
    }

    // Teto de reservas simultâneas no ponto (defesa contra quem segura o estoque).
    $teto = max(1, intdiv((int) $saldo * TETO_RESERVAS_PCT, 100));
    if ($ativas >= $teto) {
        $pdo->rollBack();
        // Sem evento reserva_sem_estoque: há kit físico, só não há vaga de reserva.
        return resposta(409, ['erro' => 'sem_estoque']);       // mesma resposta neutra ao público
    }

    $ins = $pdo->prepare("INSERT INTO reservas (ponto_id, codigo_hash, status, criada_em, expira_em)
                          VALUES (?, ?, 'ativa', NOW(), NOW() + INTERVAL ? MINUTE)");
    $codigo = null;
    for ($i = 1; $i <= MAX_TENTATIVAS_CODIGO; $i++) {
        $tentativa = gerarCodigo();
        try {
            $ins->execute([$pontoId, hashCodigo($tentativa, $cfg['codigo_pepper']), TTL_RESERVA_MIN]);
            $codigo = $tentativa;
            break;
        } catch (PDOException $e) {
            // 1062 = colisão em uq_reservas_codigo_hash. No InnoDB só o INSERT é
            // desfeito; a transação e o lock no estoque continuam valendo.
            if (($e->errorInfo[1] ?? null) !== 1062) { throw $e; }
        }
    }
    if ($codigo === null) { $pdo->rollBack(); return resposta(503, ['erro' => 'tente_novamente']); }

    $id = (int) $pdo->lastInsertId();
    $st = $pdo->prepare('SELECT expira_em FROM reservas WHERE id = ?');
    $st->execute([$id]);
    $expiraEm = $st->fetchColumn();                // UTC
    $pdo->commit();
    // Único momento em que o código em claro existe. Nunca em log, URL ou banco.
    return resposta(201, ['codigo' => $codigo, 'expira_em' => isoUtc($expiraEm)]);
} catch (Throwable $e) {
    if ($pdo->inTransaction()) { $pdo->rollBack(); }
    throw $e;
}
```

`registrarEvento` grava `eventos.criado_em` **na hora cheia, em UTC**. A coluna não tem `DEFAULT` e tem `CHECK` de hora cheia: sem ela, o `INSERT` falha com 1364; com minuto ou segundo, falha com 3819 (MySQL 8.0.16+ e MariaDB). O minuto exato, cruzado com o access log, ligaria o evento a um IP. Rode fora da transação da reserva e não deixe uma falha aqui trocar o 409 por 500:

```php
function registrarEvento(PDO $pdo, string $tipo, ?int $pontoId): void {
    try {
        $pdo->prepare("INSERT INTO eventos (tipo, ponto_id, criado_em)
                       VALUES (?, ?, DATE_FORMAT(UTC_TIMESTAMP(), '%Y-%m-%d %H:00:00'))")
            ->execute([$tipo, $pontoId]);
    } catch (Throwable $e) {
        error_log('evento_nao_registrado tipo=' . $tipo);   // sem dado da usuária
    }
}
```

O `FOR UPDATE` na linha de `estoque` serializa todas as reservas do mesmo ponto. Por isso a contagem de reservas ativas logo depois é segura. Sem ele, duas transações leem "1 disponível" ao mesmo tempo.

Para **criar** reservas, use sempre esse lock: um `INSERT … SELECT` condicional com contagem de outras linhas não é seguro sob REPEATABLE READ sem lock.

### Teto de reservas por ponto

Reservar não custa nada e não pede identificação. Uma pessoa (ou um script trocando de IP) pode reservar todos os kits de um ponto, nunca retirar e renovar as reservas a cada 30 minutos. O estoque fica "ocupado" sem que ninguém leve um kit, e quem precisa de verdade vê "sem estoque". O rate limit por IP (2 reservas por 30 min, ver `privacidade-dados-minimos`) reduz esse risco, mas não resolve sozinho, porque trocar de IP é barato.

Defesa: no máximo `TETO_RESERVAS_PCT` % do `saldo_fisico` do ponto pode estar em reserva ativa ao mesmo tempo (padrão 50, configurável no `.env`, inteiro de 1 a 100). O teto é `max(1, floor(saldo_fisico × pct / 100))`, para que um ponto com 1 kit ainda aceite uma reserva. A conferência acontece **dentro da transação, depois do `FOR UPDATE`**, junto com a de `disponivel > 0` (ver o exemplo acima). O resto do estoque continua disponível para quem vai direto ao balcão. Acima do teto, o público recebe a mesma resposta `sem_estoque`, mas a API **não** grava `reserva_sem_estoque`, para não inflar o indicador de falta de kit.

### Retirada atômica (validação do código + baixa)

```php
$codigoNorm = normalizarCodigo($codigoInformado);   // null se malformado
if ($codigoNorm === null) → 404 'codigo_invalido' (a tentativa já contou no rate limit)

$pdo->beginTransaction();
$st = $pdo->prepare("SELECT id, ponto_id, status, expira_em > NOW() AS vigente
                     FROM reservas WHERE codigo_hash = ? FOR UPDATE");
$st->execute([hashCodigo($codigoNorm, $cfg['codigo_pepper'])]);
$r = $st->fetch();
// Respostas distintas só para o admin autenticado; nunca registrar o código em log.
if (!$r)                                → rollback, 404 'codigo_invalido'
if ($adminPontoId !== null && $r['ponto_id'] != $adminPontoId)
                                        → rollback, 404 'codigo_invalido'   // igual a inexistente: o admin
                                          // de um ponto não descobre códigos vivos nos outros (revisão 18/12)
// Rate limit 'validacao' contado por IP E por admin_id (chave HMAC de "admin:<id>").
if ($r['status'] !== 'ativa')           → rollback, 409 'codigo_ja_usado' / 'reserva_cancelada' / 'codigo_vencido'
if (!$r['vigente']) {
    UPDATE reservas SET status = 'expirada', finalizada_em = expira_em
    WHERE id = ? AND status = 'ativa';
    commit, 410 'codigo_vencido'
}

$pdo->prepare('SELECT saldo_fisico FROM estoque WHERE ponto_id = ? FOR UPDATE')->execute([$r['ponto_id']]);
$upd = $pdo->prepare('UPDATE estoque SET saldo_fisico = saldo_fisico - 1, versao = versao + 1
                      WHERE ponto_id = ? AND saldo_fisico > 0');
$upd->execute([$r['ponto_id']]);
if ($upd->rowCount() !== 1) → rollback, 409 'inconsistencia_estoque'   // nunca deveria acontecer

$fim = $pdo->prepare("UPDATE reservas SET status = 'retirada', finalizada_em = NOW()
                      WHERE id = ? AND status = 'ativa'");
$fim->execute([$r['id']]);
if ($fim->rowCount() !== 1) → rollback, 409 'codigo_ja_usado'

// quantidade = -1 (variação com sinal) e reserva_id preenchido (UNIQUE).
$pdo->prepare("INSERT INTO movimentacoes (ponto_id, tipo, quantidade, reserva_id, admin_id, criada_em)
               VALUES (?, 'retirada', -1, ?, ?, NOW())")
    ->execute([$r['ponto_id'], $r['id'], $adminId]);
$pdo->commit();
```

O `FOR UPDATE` na reserva impede que dois balcões validem o mesmo código ao mesmo tempo. O segundo espera, depois lê `status = 'retirada'` e é rejeitado. Se algo escapar disso, o `UNIQUE(movimentacoes.reserva_id)` faz o segundo `INSERT` falhar com 1062 e a transação inteira volta (trate como `codigo_ja_usado`).

Ordem dos locks: reserva → estoque. A criação trava só o estoque e não lê reservas com lock, então não há ciclo de deadlock entre as duas. Mesmo assim, trate o erro 1213 (deadlock) repetindo a transação uma vez.

### Alternativa: update condicional (sem SELECT prévio)

Serve para a baixa quando não for preciso distinguir os motivos da recusa:

```sql
UPDATE reservas SET status = 'retirada', finalizada_em = NOW()
WHERE codigo_hash = ? AND status = 'ativa' AND expira_em > NOW();
-- rowCount() === 1 → na mesma transação: baixa do estoque + INSERT em movimentacoes
--                    (quantidade = -1, reserva_id = id da reserva); 0 → rejeita
```

### Cancelar (`POST /api/reservas/cancelamento`)

O código vai **no corpo JSON**, nunca no path nem na query string: `POST /api/reservas/cancelamento` com `{ "codigo": "482 913" }`. Não existe `DELETE /api/reservas/{codigo}`: o access log da HostGator grava a URL inteira, e o código ficaria lá em claro.

```php
// 1. Rate limit acao = 'cancelamento' ANTES de tudo (inclusive com corpo malformado).
// 2. $codigoNorm = normalizarCodigo($corpo['codigo'] ?? '')  → null: 404 neutro.
$st = $pdo->prepare("UPDATE reservas SET status = 'cancelada', finalizada_em = NOW()
                     WHERE codigo_hash = ? AND status = 'ativa' AND expira_em > NOW()");
$st->execute([hashCodigo($codigoNorm, $cfg['codigo_pepper'])]);
// rowCount() === 1 → 200 {"status":"cancelada"}; 0 → 404 neutro
```

`rowCount() === 0` → 404 neutro (não revele se o código existiu, se venceu ou se já foi usado). O kit volta sozinho ao disponível, porque o disponível é derivado.

### Status (`POST /api/reservas/status`)

O app da usuária descobre se o kit já foi retirado no balcão. Código no corpo (`{ "codigo": "482 913" }`), rate limit `status` (30 por 10 min por IP), só leitura:

```sql
SELECT IF(status = 'ativa' AND expira_em <= NOW(), 'expirada', status) FROM reservas WHERE codigo_hash = ?;
-- linha → 200 {"status": ...} (nada além disso); sem linha ou código malformado → 404 neutro
```

A consulta nunca muda o banco (a expiração continua com o cron e a leitura derivada).

### Expiração e cron

- **Na leitura:** toda contagem usa `expira_em > NOW()`. Isso basta para a correção; o cron não é necessário para nenhuma invariante.
- **Cron** (HostGator, a cada 5 min, script PHP com a mesma conexão em UTC), para higiene e para o painel contar "reservas expiradas":

```sql
-- 1. Expira as vencidas. finalizada_em = expira_em (o momento real da expiração).
UPDATE reservas SET status = 'expirada', finalizada_em = expira_em
WHERE status = 'ativa' AND expira_em <= NOW();

-- 2. Retenção do rate limit: apaga janelas com mais de 24 h (usa idx_tentativas_janela).
DELETE FROM tentativas_codigo WHERE janela < NOW() - INTERVAL 24 HOUR;
```

Os dois comandos são `UPDATE`/`DELETE` simples, sem `SKIP LOCKED`: se uma linha estiver travada por uma retirada em andamento, o cron espera alguns milissegundos e segue. Rodar duas vezes seguidas não causa dano (ambos são idempotentes).

### Cron de retenção (dados mínimos)

O que não precisa mais existir é apagado. Rode uma vez por dia (por exemplo às 03:00 UTC), com a mesma conexão em UTC. O script grava no log só o nome de cada passo e o número de linhas afetadas.

| Dado | Prazo | Ação |
| --- | --- | --- |
| Reservas finalizadas (`retirada`, `cancelada`, `expirada`) | 7 dias após `finalizada_em` | apagar; a movimentação da retirada fica, com `reserva_id = NULL` |
| Relatos `rejeitado` | 30 dias após `moderado_em` | apagar (as linhas de `relato_categoria` saem por `ON DELETE CASCADE`) |
| Relatos `pendente` nunca moderados | 30 dias após `criado_em` | apagar (decisão da usuária, 18/12) |
| `descricao` e `especificar_outros` de relatos | na moderação (aprovar ou rejeitar) | zerar (`NULL`) no mesmo `UPDATE` da moderação; categorias e contagens ficam. O R3 abaixo (90 dias) fica como rede |
| `eventos` | 180 dias após `criado_em` | apagar |
| `tentativas_codigo` | 24 horas após `janela` | apagar (já está no cron de 5 min acima) |
| Arquivos de sessão do painel (`SESSION_SAVE_PATH`) | 8 horas após a última gravação | apagar `sess_*` (cron diário, quando a variável estiver definida) |

```sql
-- R1. Reservas finalizadas há mais de 7 dias. Uma transação: primeiro solta a
--     ligação da movimentação, depois apaga a reserva. O UPDATE explícito funciona
--     com ou sem ON DELETE SET NULL na FK fk_movimentacoes_reserva.
START TRANSACTION;
UPDATE movimentacoes m
  JOIN reservas r ON r.id = m.reserva_id
   SET m.reserva_id = NULL
 WHERE r.status <> 'ativa' AND r.finalizada_em < NOW() - INTERVAL 7 DAY;
DELETE FROM reservas
 WHERE status <> 'ativa' AND finalizada_em < NOW() - INTERVAL 7 DAY;
COMMIT;

-- R2. Relatos rejeitados há mais de 30 dias.
DELETE FROM relatos
 WHERE status_moderacao = 'rejeitado' AND moderado_em < NOW() - INTERVAL 30 DAY;

-- R2b. Relatos pendentes que ninguém moderou em 30 dias.
DELETE FROM relatos
 WHERE status_moderacao = 'pendente' AND criado_em < NOW() - INTERVAL 30 DAY;

-- R3. Rede: a moderação já zera o texto. Isto pega o que tiver escapado
--     (ex.: relato moderado antes dessa regra).
UPDATE relatos SET descricao = NULL, especificar_outros = NULL
 WHERE status_moderacao <> 'pendente' AND moderado_em < NOW() - INTERVAL 90 DAY
   AND (descricao IS NOT NULL OR especificar_outros IS NOT NULL);

-- R4. Eventos com mais de 180 dias.
DELETE FROM eventos WHERE criado_em < NOW() - INTERVAL 180 DAY;
```

- Nunca apague reserva `ativa`: o filtro `status <> 'ativa'` é obrigatório. Rode a expiração (passo 1 do cron de 5 min) antes, para que as vencidas já estejam `expirada`.
- A movimentação de retirada sobrevive sem `reserva_id`: o `saldo_fisico` continua explicado pela soma das movimentações. O `UNIQUE(reserva_id)` segue protegendo as reservas que ainda existem (vários `NULL` são permitidos).
- Depois de 7 dias não há mais reserva para cruzar com o access log. Indicadores de reservas (criadas, retiradas, expiradas, canceladas) só cobrem os últimos 7 dias; o painel deve dizer isso junto do denominador. Retiradas antigas continuam contáveis por `movimentacoes`.
- Todos os comandos são idempotentes. Se o volume crescer, quebre em lotes com `LIMIT 1000` repetido até `rowCount() = 0`.

### Reposição e ajuste (admin)

Na mesma transação, com `SELECT saldo_fisico FROM estoque WHERE ponto_id = ? FOR UPDATE`:

- **Reposição:** quantidade inteira > 0, validada no servidor. `UPDATE estoque SET saldo_fisico = saldo_fisico + ?, versao = versao + 1` e `INSERT movimentacoes (tipo 'reposicao', quantidade = +n, reserva_id NULL, admin_id)`.
- **Ajuste:** quantidade ≠ 0, com sinal. Um ajuste negativo **nunca** pode deixar `saldo_fisico` abaixo das reservas ativas: conte as ativas (`status = 'ativa' AND expira_em > NOW()`) depois do lock e rejeite com 409 se `saldo + quantidade < ativas`. Grave `tipo 'ajuste'` com a mesma quantidade com sinal.
- Admin com `ponto_id` preenchido só mexe no próprio ponto (403 nos outros).

## Código de retirada

Decisão da usuária (17/12/2026): **6 dígitos numéricos**, exibidos como `482 913`. É o mesmo formato que o front já usa (`DIGITOS_CODIGO = 6`).

```php
const DIGITOS_CODIGO = 6;

function gerarCodigo(): string {
    // CSPRNG. Nunca rand, mt_rand, uniqid nem microtime.
    return str_pad((string) random_int(0, 999999), DIGITOS_CODIGO, '0', STR_PAD_LEFT);
}

// Aceita "482913", "482 913" ou "482-913"; devolve null se não forem 6 dígitos.
function normalizarCodigo(string $entrada): ?string {
    $c = preg_replace('/[\s-]/', '', $entrada);
    return preg_match('/^\d{6}$/', $c) ? $c : null;
}

// O pepper chega já validado pelo bootstrap (64 hex). Nunca leia getenv() aqui:
// getenv() devolve false quando a variável falta, e hash_hmac aceitaria chave vazia.
function hashCodigo(string $codigoNormalizado, string $pepperHex): string {
    return hash_hmac('sha256', $codigoNormalizado, hex2bin($pepperHex));  // 64 hex
}
```

### Segredos obrigatórios (bootstrap)

A API **falha fechada**: sem os dois peppers válidos, ela não atende nenhuma rota. Isso roda em `api/config/` antes do roteador, depois de carregar o `.env`.

```php
function pepperValido($v): bool {
    return is_string($v) && strlen($v) === 64 && ctype_xdigit($v);   // 32 bytes em hex
}

function carregarSegredos(): array {
    $codigo = getenv('CODIGO_PEPPER');
    $rate   = getenv('RATE_LIMIT_PEPPER');
    if (!pepperValido($codigo) || !pepperValido($rate)
        || hash_equals(strtolower($codigo), strtolower($rate))) {
        // Log sem o valor: só o nome do problema.
        error_log('config_invalida: CODIGO_PEPPER/RATE_LIMIT_PEPPER ausente, malformado ou repetido');
        http_response_code(500);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['erro' => 'erro_interno']);                  // 500 genérico
        exit;
    }
    return ['codigo_pepper' => $codigo, 'rate_limit_pepper' => $rate];
}

$cfg = carregarSegredos();
```

- Cada pepper tem exatamente 64 caracteres hexadecimais. Gere com `php -r "echo bin2hex(random_bytes(32)), PHP_EOL;"`, um por variável.
- Os dois precisam ser **diferentes**: um vazamento de um não pode servir para o outro.
- Vazio, ausente, curto, com caractere não hex ou repetido → 500 genérico em todas as rotas, e o log diz só qual regra falhou, nunca o valor.
- O teste "pepper ausente" faz parte dos casos obrigatórios (caso 13).

Um milhão de combinações é pouco para resistir sozinho a força bruta. A segurança vem do conjunto:

1. **HMAC com `CODIGO_PEPPER`** (segredo do `.env`, fora do banco): quem vazar o banco não consegue testar o milhão de códigos offline, porque não tem o pepper. Um SHA-256 puro seria quebrado em segundos.
2. **Uso único:** depois de `retirada`, `cancelada` ou `expirada`, o código não serve mais (o `UPDATE` exige `status = 'ativa'`).
3. **TTL de 30 minutos** (`TTL_RESERVA_MIN`): cada código só vale nessa janela, e só existem tantos códigos ativos quanto kits reservados no momento.
4. **Rate limit por `acao` em `tentativas_codigo`:** no `POST /api/reservas`, `reserva_tentativa` (10 por 10 min por IP, toda tentativa, antes de tudo) e `reserva` (2 por 30 min por IP, **só reservas criadas**: decisão da usuária de 18/12, por causa do CGNAT; conferida e incrementada na transação da reserva **logo depois** do `FOR UPDATE` no estoque (nunca antes: sob REPEATABLE READ a primeira leitura comum fixa o snapshot, e a contagem de ativas veria um estado anterior ao lock; o último kit saiu 3 vezes no teste quando a ordem era a inversa), então uma recusa faz rollback e não gasta a cota, e o lock da linha do IP impede que reservas paralelas do mesmo IP passem de 2), `cancelamento` no `POST /api/reservas/cancelamento`, `validacao` na retirada do balcão (sempre atrás do login de admin). O IP vem só de `REMOTE_ADDR`, e IPv6 é agrupado por /64 (função `ipHash` na skill `privacidade-dados-minimos`). Conte a tentativa **antes** de consultar o banco, inclusive para entrada malformada. Acima do limite: 429 com mensagem neutra. Incremento atômico com `INSERT … ON DUPLICATE KEY UPDATE contagem = contagem + 1` (detalhes na skill `privacidade-dados-minimos`).
5. **Colisão no `UNIQUE(codigo_hash)`:** gere outro código, no máximo 3 vezes (ver "Criar reserva"). O índice cobre todas as reservas guardadas, inclusive as finalizadas dos últimos 7 dias (o cron de retenção apaga as mais antigas); três tentativas sobram para esse volume.

Regras de manuseio:

- Guarde só o hash. O código em claro aparece só na resposta da criação. Não vai para log, URL, query string, mensagem de erro nem banco.
- **Nada da usuária em URL.** Nenhum código, termo de busca ou dado da usuária vai em path ou query string, porque o access log da HostGator grava a URL inteira e a API não controla esse log. O código vai sempre no corpo JSON de um `POST` (cancelamento em `POST /api/reservas/cancelamento`, retirada em `POST /api/admin/retiradas`). Não há exceção nem "documentar o risco".
- **Decisão nº 12:** `GET /api/pontos` não recebe termo de busca nem bairro. A API devolve a lista completa (são 10 pontos) e o front filtra localmente.
- Para o público, recusas por código inexistente, malformado ou vencido usam a mesma resposta neutra. Respostas distintas só no painel do admin.

## Casos de teste obrigatórios

Escreva todos (PHPUnit ou scripts). Os de concorrência precisam de **conexões reais em paralelo**, não de chamadas sequenciais.

| # | Cenário | Esperado |
| --- | --- | --- |
| 1 | Ponto com `saldo_fisico = 1` e nenhuma reserva; N (ex.: 20) requisições simultâneas de reserva | Exatamente 1 cria a reserva; N−1 recebem `sem_estoque`; disponível = 0 |
| 2 | Mesmo código validado por 2 balcões ao mesmo tempo | 1 retirada; a outra recebe `codigo_ja_usado`; `saldo_fisico` cai só 1; 1 linha em `movimentacoes` com `quantidade = -1` |
| 3 | Código já retirado, validado de novo | Rejeitado; estoque intacto |
| 4 | Código vencido | Rejeitado (`codigo_vencido`); a reserva vira `expirada` com `finalizada_em = expira_em`; o kit volta ao disponível |
| 5 | Código inexistente ou malformado (`12345`, `abcdef`, `1234567`) | Rejeitado sem revelar se existiu; conta tentativa no rate limit |
| 6 | Estoque zerado (ex.: Biblioteca Municipal, 0 kits no catálogo) | Reserva negada; evento `reserva_sem_estoque` registrado; o front sugere outro ponto |
| 7 | Cancelamento | Reserva `cancelada` com `finalizada_em`; disponível sobe 1; o código não serve mais |
| 8 | Ajuste negativo que deixaria saldo < reservas ativas | Rejeitado |
| 9 | Colisão de código (gerador forçado a repetir) | Nova tentativa; após 3 colisões, erro 503 sem reserva criada |
| 10 | Reserva vencida e ainda não varrida pelo cron | Não conta como ativa em `v_estoque_disponivel` nem na criação |
| 11 | Fim de todos os testes | As consultas abaixo devolvem 0 |
| 12 | Ponto com `saldo_fisico = 10`, `TETO_RESERVAS_PCT = 50`; 6 reservas seguidas (vindas de IPs diferentes) | 5 criadas; a 6ª recebe `sem_estoque` sem gravar `reserva_sem_estoque`; disponível = 5 |
| 13 | `CODIGO_PEPPER` ou `RATE_LIMIT_PEPPER` vazio, ausente, com 63 caracteres, não hex, ou os dois iguais | Toda rota devolve 500 `erro_interno`; nenhuma reserva criada; o log não contém o valor |
| 14 | Cancelamento por `POST /api/reservas/cancelamento` com o código no corpo | Funciona como o caso 7; `DELETE /api/reservas/...` não existe (404/405) |
| 15 | 3ª reserva **criada** do mesmo IP dentro de 30 min; recusas antes (409, 404, 400) não contam; 8 reservas em paralelo do mesmo IP | 429 com mensagem neutra; exatamente 2 criadas; a 11ª tentativa em 10 min (`reserva_tentativa`) também recebe 429 |
| 16 | Cron de retenção com reserva retirada há 8 dias | Reserva apagada; a movimentação continua, com `reserva_id = NULL`; `saldo_fisico` intacto |

Conferências do caso 11:

```sql
SELECT COUNT(*) FROM estoque WHERE saldo_fisico < 0;                          -- 0
SELECT COUNT(*) FROM reservas WHERE status <> 'ativa' AND finalizada_em IS NULL;  -- 0
SELECT COUNT(*) FROM reservas WHERE status = 'ativa' AND finalizada_em IS NOT NULL; -- 0
SELECT COUNT(*) FROM reservas r
 LEFT JOIN movimentacoes m ON m.reserva_id = r.id
 WHERE (r.status = 'retirada') <> (m.id IS NOT NULL);                         -- 0 (retirada <=> 1 movimentação)
-- Retirada sem reserva_id só é aceita depois da retenção (reserva com mais de 7 dias).
SELECT COUNT(*) FROM movimentacoes
 WHERE (tipo = 'retirada' AND quantidade <> -1)
    OR (tipo = 'retirada' AND reserva_id IS NULL AND criada_em > NOW() - INTERVAL 7 DAY)
    OR (tipo = 'reposicao' AND quantidade <= 0)
    OR (tipo = 'ajuste' AND quantidade = 0);                                  -- 0
```

Ideia para o teste 1 sem framework: um script PHP que dispara `curl_multi` com 20 requisições ao endpoint local, ou que abre 20 processos (`proc_open`), cada um com sua própria conexão PDO. Como o limite de `reserva` é 2 por 30 min por IP, o teste de concorrência roda contra a camada de serviço (sem o rate limit) ou com a tabela `tentativas_codigo` limpa e um limite de teste configurado só no ambiente de teste; nunca afrouxe o limite de produção para o teste passar.
