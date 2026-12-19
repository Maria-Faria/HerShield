# Banco de dados do HerShield

MySQL 8 (aprovado), compatível com **MySQL 5.7** e **MariaDB 10.2+**, porque a versão da HostGator ainda não foi confirmada.

**Versão testada:** MySQL Community Server **8.4.13** (Windows, serviço local), em 18/12/2026: `schema.sql`, `seed.sql` e `scripts/validar-seed.sql` importados sem erro, com todas as linhas `OK`, e as checagens de invariantes (CHECK, `UNIQUE(reserva_id)`, `ON DELETE SET NULL`, saldo negativo, `relatos.criado_em`, `eventos.criado_em`) conferidas numa transação com `ROLLBACK`.

| Arquivo | O que é |
| --- | --- |
| `schema.sql` | DDL completo. Recria tudo do zero (**apaga os dados**: só para desenvolvimento) |
| `seed.sql` | Dados do `catalogo_hershield.json`. **Gerado, não edite à mão** |
| `scripts/validar-seed.sql` | Conferência contra o `resumo` do catálogo |
| `scripts/gerar-hash-admin.php` | Lê uma senha sem eco e imprime só o hash para criar um administrador |

## Criar o banco local e importar

Banco `hershield` e usuário de aplicação `hershield_app`. A senha fica só no `.env` (`DB_PASS`), nunca no Git.

> **Só para desenvolvimento local.** Aqui o `hershield_app` recebe também permissões de DDL (`CREATE`, `DROP`, `ALTER`…) para importar o `schema.sql` com o mesmo usuário. **Em produção não faça assim**: veja "Usuários em produção" abaixo.

```sql
-- como root, uma vez (SÓ LOCAL)
CREATE DATABASE hershield CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'hershield_app'@'localhost' IDENTIFIED BY '<senha do .env>';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, DROP, ALTER, INDEX, REFERENCES, CREATE VIEW, SHOW VIEW
  ON hershield.* TO 'hershield_app'@'localhost';
```

Importe nesta ordem (schema, seed, validação):

```bash
mysql --default-character-set=utf8mb4 -u hershield_app -p hershield < database/schema.sql
mysql --default-character-set=utf8mb4 -u hershield_app -p hershield < database/seed.sql
mysql --default-character-set=utf8mb4 -u hershield_app -p --table hershield < database/scripts/validar-seed.sql
```

No phpMyAdmin (HostGator), importe os três arquivos na mesma ordem, com o conjunto de caracteres `utf8mb4`. Pronto quando todas as linhas da primeira consulta da validação mostram `OK` e as outras batem com o esperado comentado no arquivo.

## Usuários em produção

Em produção, dois usuários separados. A API nunca tem permissão para mudar a estrutura nem apagar tabelas:

| Usuário | Permissões | Usado por |
| --- | --- | --- |
| `hershield_migracao` | DDL + DML no banco | Só você, para importar `schema.sql`/`seed.sql` ou rodar migrações. A senha **não** vai para o `.env` do servidor |
| `hershield_app` | `SELECT, INSERT, UPDATE, DELETE` | A API e o cron (`DB_USER`/`DB_PASS` do `.env`) |

```sql
-- Usuário de migração: só para importar e migrar
CREATE USER 'hershield_migracao'@'localhost' IDENTIFIED BY '<senha forte, fora do Git e do .env>';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, DROP, ALTER, INDEX, REFERENCES, CREATE VIEW, SHOW VIEW
  ON hershield.* TO 'hershield_migracao'@'localhost';

-- Usuário da aplicação: só DML
CREATE USER 'hershield_app'@'localhost' IDENTIFIED BY '<senha do .env>';
GRANT SELECT, INSERT, UPDATE, DELETE ON hershield.* TO 'hershield_app'@'localhost';
```

Importe com o usuário de migração (`mysql -u hershield_migracao -p hershield < database/schema.sql` e o mesmo para `seed.sql`). A view `v_estoque_disponivel` é `SQL SECURITY INVOKER`, então o `hershield_app` a lê com o próprio `SELECT`.

Na HostGator (cPanel), o prefixo da conta entra nos nomes (ex.: `conta_hershield`, `conta_hsapp`). Em **Bancos de dados MySQL**, crie os dois usuários e, ao vincular cada um ao banco, marque só as permissões da tabela acima. Se o plano só permitir um usuário com todas as permissões durante a importação, importe com ele e depois retire `CREATE`, `DROP`, `ALTER`, `INDEX`, `REFERENCES`, `CREATE VIEW` e `SHOW VIEW` em "Gerenciar privilégios do usuário".

### Regenerar o seed

```bash
node .claude/skills/catalogo-para-banco/scripts/gerar-seed.mjs catalogo_hershield.json database/seed.sql
```

O script confere os totais com o `resumo` e sai com erro se algo divergir. Se o schema mudar, ajuste o script, não o `seed.sql`.

### Administrador de demonstração

O seed **não** cria administrador, porque nenhuma senha pode ir para o repositório. Para criar um, gere o hash com o script (o PHP local está em `C:\xampp\php\php.exe`). Rode num **PowerShell ou cmd** (no Git Bash, use `winpty php ...`):

```powershell
C:\xampp\php\php.exe database\scripts\gerar-hash-admin.php
```

O script pede a senha duas vezes **sem mostrar o que é digitado** (no Windows usa `Read-Host -AsSecureString` do PowerShell; em Unix, `stty -echo`), exige pelo menos 12 caracteres e imprime **só** o hash de `password_hash(..., PASSWORD_DEFAULT)`, algo como `$2y$10$...`. A senha não passa por argumento, não fica no histórico do terminal e não é gravada em lugar nenhum. Ele recusa entrada por pipe.

Copie o hash para o `INSERT` (como `hershield_app` ou no phpMyAdmin):

```sql
INSERT INTO administradores (email, senha_hash, ponto_id)
VALUES ('admin@demo.invalid', '$2y$10$...hash impresso pelo script...', NULL);  -- NULL = todos os pontos
-- Admin de um ponto só: troque NULL pelo id do ponto (ex.: 1 = UBS Central).
```

Para trocar a senha de um admin, gere um hash novo e rode `UPDATE administradores SET senha_hash = '<hash>' WHERE email = '...';`.

Não salve a senha em arquivo versionado. Para a banca, informe-a fora do Git.

## Fuso horário

- **O banco guarda tudo em UTC.** Isso vale para todo `DATETIME`: `criada_em`, `expira_em`, `finalizada_em`, `criado_em`, `janela`, `atualizado_em`.
- **A exceção é `horarios.abre` e `horarios.fecha` (`TIME`).** Eles são horário **local de America/Sao_Paulo**, como no catálogo.
- O que o backend-php precisa fazer:
  1. Logo depois de conectar, rodar `SET time_zone = '+00:00'` em toda conexão PDO. Sem isso, `NOW()` usa o fuso do servidor da HostGator.
  2. Rodar `date_default_timezone_set('America/Sao_Paulo')` no bootstrap. O XAMPP local está com `Europe/Berlin`.
  3. Calcular prazos no SQL (`NOW() + INTERVAL ? MINUTE`), nunca com `date()` do PHP. Assim só existe um relógio.
  4. Devolver datas em ISO 8601 com fuso (`2026-12-18T14:30:00Z` ou `-03:00`). O front calcula o contador a partir disso.
  5. Para "aberto agora", converter o horário atual para America/Sao_Paulo no PHP e comparar com `horarios`. `fecha = 23:59:00` vale até o fim do dia.
- O nome `America/Sao_Paulo` não é usado no SQL porque exige as tabelas de fuso do MySQL, que a hospedagem compartilhada pode não ter. Como o Brasil não tem horário de verão desde 2019, o deslocamento fixo de −03:00 basta para exibir.

## MySQL 8 × MySQL 5.7 × MariaDB

O schema usa só o que funciona nos três: InnoDB, `utf8mb4_unicode_ci` (nunca `utf8mb4_0900_ai_ci`), `DATETIME DEFAULT CURRENT_TIMESTAMP`, `ENUM`, views sem `DEFINER`, e nada de CTE, funções de janela ou `JSON_TABLE`.

| Recurso | MySQL 8.0.16+ | MySQL 5.7 | MariaDB 10.2+ | Consequência |
| --- | --- | --- | --- | --- |
| `CHECK` | aplica | **ignora** | aplica | Nenhuma invariante depende de `CHECK` |
| `SELECT … FOR UPDATE` | sim | sim | sim | É o mecanismo das reservas |
| `FOR UPDATE SKIP LOCKED` / `NOWAIT` | sim | **não** | 10.6+ | **Não use.** O cron expira com um `UPDATE … WHERE` simples |
| `utf8mb4_0900_ai_ci` | padrão | **não existe** | **não existe** | O schema fixa `utf8mb4_unicode_ci` em todas as tabelas |
| Índice com mais de 767 bytes | sim | sim (DYNAMIC) | sim | `administradores.email` tem `VARCHAR(191)` por segurança |

O `schema.sql` liga o modo estrito na própria sessão (`STRICT_TRANS_TABLES`, `NO_ENGINE_SUBSTITUTION`). A API deve fazer o mesmo na conexão: `SET SESSION sql_mode = 'STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION'`. Sem modo estrito, um negativo em `UNSIGNED` vira 0 em silêncio em vez de dar erro.

## Onde cada invariante é garantida

| Invariante | Garantia principal | Rede no banco (todas as versões) |
| --- | --- | --- |
| 1. `disponivel = saldo_fisico − reservas_ativas`, ≥ 0 | Nunca armazenado. A leitura usa a view `v_estoque_disponivel` e a decisão refaz a conta na transação | `GREATEST(0, …)` na view; `saldo_fisico INT UNSIGNED` |
| 2. Reserva só com `disponivel > 0` | API: `SELECT … FROM estoque WHERE ponto_id = ? FOR UPDATE`, conta as ativas e insere na mesma transação | `UNIQUE(codigo_hash)` |
| 3. A retirada baixa o estoque e encerra a reserva juntas | API: uma transação com `UPDATE estoque … WHERE saldo_fisico > 0` (rowCount = 1) e `UPDATE reservas … WHERE status = 'ativa'` | `saldo_fisico UNSIGNED` (modo estrito) |
| 4. Sem retirada duplicada nem código inválido | API: `FOR UPDATE` na reserva por `codigo_hash` e checagem de `status`/`expira_em` | `UNIQUE(movimentacoes.reserva_id)`: uma segunda retirada da mesma reserva falha |
| 5. A expiração libera o kit | Na leitura: "ativa" é sempre `status = 'ativa' AND expira_em > NOW()` | Cron: `UPDATE reservas SET status='expirada', finalizada_em=expira_em WHERE status='ativa' AND expira_em <= NOW()` |

Os `CHECK` (`saldo_fisico >= 0`, `expira_em > criada_em`, sinal da `quantidade`, `finalizada_em` coerente com `status`) são documentação executável. Eles só valem no MySQL 8.0.16+ e no MariaDB.

## Retenção

Política de retenção (M3), também comentada no `schema.sql`:

| Dado | Regra | Base de tempo |
| --- | --- | --- |
| Reservas finalizadas (`retirada`, `cancelada`, `expirada`) | Apagadas depois de **7 dias** | `finalizada_em` |
| Relatos rejeitados | Apagados depois de **30 dias** (as categorias saem junto, `ON DELETE CASCADE`) | `moderado_em` |
| Relatos pendentes, nunca moderados | Apagados depois de **30 dias** (decisão de 18/12/2026) | `criado_em` |
| Texto livre dos relatos (`descricao`, `especificar_outros`) | Zerado (`NULL`) **no momento da moderação**, na aprovação e na rejeição, pela API no mesmo `UPDATE` que grava `status_moderacao`, `moderado_em` e `moderado_por`; ponto, categorias e data ficam para os agregados | moderação |
| Relatos moderados que ainda tenham texto (rede de segurança, se a API falhar) | `descricao` e `especificar_outros` viram `NULL` depois de **90 dias** | `moderado_em` |
| Eventos | Apagados depois de **180 dias** | `criado_em` |
| `tentativas_codigo` | Apagadas depois de **24 horas** | `janela` |

Reservas apagadas não somem do histórico de estoque: `movimentacoes.reserva_id` tem `ON DELETE SET NULL`, então a movimentação de retirada fica, com `reserva_id = NULL`. O `UNIQUE(reserva_id)` continua valendo, porque `NULL` não colide. Consequência: uma conferência do tipo "toda retirada tem `reserva_id`" só vale para retiradas de reservas que ainda existem.

### Comandos do cron de retenção

Uma vez por dia (a expiração das reservas continua no cron de 5 minutos), com o usuário `hershield_app` e a conexão em UTC. Compatível com MySQL 5.7, 8.x e MariaDB 10.2+: `DELETE`/`UPDATE` simples, sem `SKIP LOCKED`, sem CTE, sem `DELETE` com várias tabelas. Todos são idempotentes.

```sql
SET time_zone = '+00:00';

-- 0. Expira as vencidas antes (finalizada_em = momento real da expiração).
UPDATE reservas SET status = 'expirada', finalizada_em = expira_em
WHERE status = 'ativa' AND expira_em <= NOW();

-- 1. Reservas finalizadas há mais de 7 dias (movimentacoes.reserva_id vira NULL).
DELETE FROM reservas
WHERE status <> 'ativa' AND finalizada_em < NOW() - INTERVAL 7 DAY;

-- 2. Relatos rejeitados há mais de 30 dias (relato_categoria sai em cascata).
DELETE FROM relatos
WHERE status_moderacao = 'rejeitado' AND moderado_em < NOW() - INTERVAL 30 DAY;

-- 2b. Relatos pendentes (nunca moderados) com mais de 30 dias.
DELETE FROM relatos
WHERE status_moderacao = 'pendente' AND criado_em < NOW() - INTERVAL 30 DAY;

-- 3. Rede de segurança: texto livre que sobrou em relato moderado há mais de 90 dias.
--    O normal é a API já ter zerado tudo na moderação, e este UPDATE afetar 0 linhas.
UPDATE relatos SET descricao = NULL, especificar_outros = NULL
WHERE status_moderacao <> 'pendente'
  AND moderado_em < NOW() - INTERVAL 90 DAY
  AND (descricao IS NOT NULL OR especificar_outros IS NOT NULL);

-- 4. Eventos com mais de 180 dias.
DELETE FROM eventos WHERE criado_em < NOW() - INTERVAL 180 DAY;

-- 5. Rate limit: janelas com mais de 24 horas.
DELETE FROM tentativas_codigo WHERE janela < NOW() - INTERVAL 24 HOUR;
```

Índices usados: `idx_reservas_finalizada`, `idx_relatos_moderacao_moderado`, `idx_relatos_moderacao_criado`, `idx_eventos_criado` e `idx_tentativas_janela`. Se o volume crescer muito, acrescente `LIMIT 1000` a cada `DELETE` e repita até `rowCount() = 0` (`DELETE … LIMIT` funciona nas três versões).

Os indicadores do painel que contam reservas (retiradas, canceladas, expiradas) só enxergam os últimos 7 dias de reservas finalizadas. Para períodos maiores, use `movimentacoes` (retiradas) e `eventos`.

## Horário dos relatos e dos eventos

`relatos.criado_em` e `eventos.criado_em` são gravados **arredondados para a hora** (minutos e segundos zerados). O access log da HostGator guarda o IP e o horário exato de cada requisição; com o segundo exato no banco, daria para ligar um IP a um relato ou a "procurou kit no ponto Y" (`eventos`). A API arredonda e envia o valor:

```sql
INSERT INTO relatos (ponto_id, criado_em, descricao, especificar_outros)
VALUES (?, DATE_FORMAT(NOW(), '%Y-%m-%d %H:00:00'), ?, ?);   -- NOW() em UTC

INSERT INTO eventos (tipo, ponto_id, criado_em)
VALUES (?, ?, DATE_FORMAT(UTC_TIMESTAMP(), '%Y-%m-%d %H:00:00'));
```

`UTC_TIMESTAMP()` dá UTC mesmo se a conexão esquecer o `SET time_zone = '+00:00'`; com ele, `NOW()` dá o mesmo valor.

O banco garante isso assim, sem trigger (na hospedagem compartilhada, `CREATE TRIGGER` pode exigir `SUPER` com o binlog ligado e quebrar o import):

- As duas colunas **não têm `DEFAULT`**. Em modo estrito, um `INSERT` sem `criado_em` dá erro 1364 em todas as versões, então ninguém grava o horário exato por esquecimento. Um `DEFAULT CURRENT_TIMESTAMP` faria o contrário: gravaria minuto e segundo em silêncio.
- `chk_relatos_criado_hora` e `chk_eventos_criado_hora` (`CHECK (MINUTE(criado_em) = 0 AND SECOND(criado_em) = 0)`) recusam o valor não arredondado (erro 3819) no MySQL 8.0.16+ e no MariaDB. O MySQL 5.7 ignora o `CHECK`; lá a garantia é só a da API.

## Privacidade

Nenhuma tabela guarda dado da usuária. Reservas guardam só `codigo_hash` (HMAC-SHA256 com `CODIGO_PEPPER`). O rate limit guarda só `ip_hash` (HMAC com `RATE_LIMIT_PEPPER`), por ação (`reserva`, `reserva_tentativa`, `cancelamento`, `status`, `validacao`, `relato`, `login`, `evento`). Na reserva, `reserva_tentativa` conta toda tentativa (10 a cada 10 min por IP, antes de consultar o estoque) e `reserva` conta só as reservas criadas (2 a cada 30 min por IP; recusas por falta de kit ou ponto fechado não gastam esse limite, decisão de 18/12/2026). `status` limita a consulta de status da reserva a 30 a cada 10 min por IP. Relatos não têm IP, aparelho nem contato, e o horário é arredondado para a hora. `eventos` guarda só tipo, ponto (quando faz sentido) e a hora cheia, sem texto de busca e sem bairro (D16). O único cadastro é `administradores`.
