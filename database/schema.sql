-- =============================================================================
-- HerShield: schema do banco (BRIEFING-CONSTRUCAO.md §3.1, decisões da §8)
-- =============================================================================
-- Compatível com MySQL 8.0, MySQL 5.7 e MariaDB 10.2+.
-- Só InnoDB, utf8mb4 / utf8mb4_unicode_ci (nunca utf8mb4_0900_ai_ci, que não
-- existe no 5.7 nem no MariaDB). Sem CTE, sem funções de janela, sem JSON_TABLE.
--
-- Idempotente para DESENVOLVIMENTO: apaga e recria todas as tabelas.
-- NUNCA rode em produção com dados reais (apaga reservas, relatos e admins).
--
-- Ordem de importação: schema.sql -> seed.sql -> scripts/validar-seed.sql
--
-- Convenções
-- * FUSO: todo DATETIME está em UTC. A API faz `SET time_zone = '+00:00'` em
--   toda conexão, para que NOW(), CURRENT_TIMESTAMP e as colunas falem UTC, e
--   converte para America/Sao_Paulo só na saída. A exceção é `horarios`
--   (TIME): é horário LOCAL de America/Sao_Paulo, como no catálogo.
--   DATETIME (e não TIMESTAMP) para não haver conversão implícita na leitura
--   nem o limite de 2038.
-- * Hashes (HMAC-SHA256 em hex) são CHAR(64) ascii_bin: 64 bytes fixos,
--   comparação exata.
-- * CHECK: MySQL 8.0.16+ e MariaDB 10.2+ aplicam; MySQL 5.7 aceita a sintaxe e
--   IGNORA. Por isso nenhuma invariante depende de CHECK: elas são garantidas
--   pela API (transações, FOR UPDATE, updates condicionais) e por UNSIGNED,
--   UNIQUE e FKs, que valem em todas as versões. Os CHECKs são documentação
--   executável e uma rede extra onde existirem.
--
-- RETENÇÃO (M3): o cron diário apaga ou zera o que não é mais necessário.
-- Os comandos estão em database/README.md, seção "Retenção".
--   reservas finalizadas (status <> 'ativa')  apagadas 7 dias após finalizada_em
--   relatos rejeitados                         apagados 30 dias após moderado_em
--   relatos pendentes (nunca moderados)        apagados 30 dias após criado_em
--   relatos: descricao e especificar_outros    zerados (NULL) PELA API no próprio
--                                              UPDATE da moderação (aprovar ou rejeitar)
--   relatos moderados com texto (rede de
--     segurança, se a API falhar)              zerados 90 dias após moderado_em
--   eventos                                    apagados 180 dias após criado_em
--   tentativas_codigo                          apagadas 24 horas após janela
-- =============================================================================

SET NAMES utf8mb4;
SET time_zone = '+00:00';
-- Modo estrito nesta sessão: valor inválido (ENUM fora da lista, negativo em
-- UNSIGNED, texto acima do tamanho) vira ERRO em vez de ser truncado.
-- NO_ENGINE_SUBSTITUTION: falha se InnoDB não existir, em vez de cair em MyISAM
-- (que não tem transação nem lock de linha).
SET SESSION sql_mode = 'STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION';
SET FOREIGN_KEY_CHECKS = 0;

DROP VIEW  IF EXISTS v_estoque_disponivel;
DROP TABLE IF EXISTS tentativas_codigo;
DROP TABLE IF EXISTS eventos;
DROP TABLE IF EXISTS relato_categoria;
DROP TABLE IF EXISTS relatos;
DROP TABLE IF EXISTS movimentacoes;
DROP TABLE IF EXISTS reservas;
DROP TABLE IF EXISTS estoque;
DROP TABLE IF EXISTS ponto_recurso;
DROP TABLE IF EXISTS horarios;
DROP TABLE IF EXISTS administradores;
DROP TABLE IF EXISTS categorias_barreira;
DROP TABLE IF EXISTS recursos;
DROP TABLE IF EXISTS pontos_apoio;

SET FOREIGN_KEY_CHECKS = 1;

-- -----------------------------------------------------------------------------
-- Pontos de apoio (10 no catálogo v1.4, em 3 cidades fictícias)
-- rua e numero (desde a v1.4): endereço FICTÍCIO do estabelecimento, vindo do
--   catálogo. Obrigatórios e sem DEFAULT: o gerador do seed falha se vierem
--   vazios. É o endereço do ponto, nunca da usuária. numero é texto ("s/n",
--   "120-A").
-- -----------------------------------------------------------------------------
CREATE TABLE pontos_apoio (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nome            VARCHAR(120) NOT NULL,
  rua             VARCHAR(120) NOT NULL,
  numero          VARCHAR(20)  NOT NULL,
  bairro          VARCHAR(100) NOT NULL,
  cidade          VARCHAR(100) NOT NULL,
  possui_banheiro TINYINT(1)   NOT NULL DEFAULT 0,
  atualizado_em   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  -- Busca manual por cidade/bairro (sem GPS). O mesmo nome de bairro pode
  -- existir em cidades diferentes, por isso o par.
  KEY idx_pontos_cidade_bairro (cidade, bairro),
  KEY idx_pontos_bairro (bairro),
  CONSTRAINT chk_pontos_banheiro CHECK (possui_banheiro IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- Horários: uma linha por faixa. SEM LINHA no dia = FECHADO no dia.
-- 00:00–23:59 = aberto 24 horas (a regra "aberto agora" trata fecha = 23:59
-- como até o fim do dia). Horário LOCAL de America/Sao_Paulo (não UTC).
-- -----------------------------------------------------------------------------
CREATE TABLE horarios (
  ponto_id INT UNSIGNED NOT NULL,
  dias     ENUM('segunda_a_sexta','sabado','domingo') NOT NULL,
  abre     TIME NOT NULL,
  fecha    TIME NOT NULL,
  PRIMARY KEY (ponto_id, dias),
  CONSTRAINT fk_horarios_ponto FOREIGN KEY (ponto_id) REFERENCES pontos_apoio (id) ON DELETE CASCADE,
  CONSTRAINT chk_horarios_faixa CHECK (abre < fecha)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- Recursos de banheiro (7 itens, ids do catálogo)
-- -----------------------------------------------------------------------------
CREATE TABLE recursos (
  id        TINYINT UNSIGNED NOT NULL,
  nome      VARCHAR(60)      NOT NULL,
  descricao VARCHAR(255)     NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Status de cada recurso por ponto. 'nao_informado' NUNCA equivale a
-- 'disponivel' (nem na recomendação, nem na tela).
-- Ponto SEM banheiro não tem linhas aqui (não é "não informado": não existe).
CREATE TABLE ponto_recurso (
  ponto_id      INT UNSIGNED     NOT NULL,
  recurso_id    TINYINT UNSIGNED NOT NULL,
  status        ENUM('disponivel','indisponivel','nao_informado') NOT NULL DEFAULT 'nao_informado',
  atualizado_em DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (ponto_id, recurso_id),
  KEY idx_ponto_recurso_recurso (recurso_id, status),
  CONSTRAINT fk_ponto_recurso_ponto   FOREIGN KEY (ponto_id)   REFERENCES pontos_apoio (id) ON DELETE CASCADE,
  CONSTRAINT fk_ponto_recurso_recurso FOREIGN KEY (recurso_id) REFERENCES recursos (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- Estoque físico de kits por ponto
-- -----------------------------------------------------------------------------
-- INVARIANTE 1: disponivel = saldo_fisico - reservas_ativas, nunca < 0.
--   'disponivel' NUNCA é armazenado (seria uma segunda fonte de verdade que
--   diverge sob concorrência). Use a view v_estoque_disponivel para ler, ou a
--   mesma conta dentro da transação para decidir.
-- saldo_fisico UNSIGNED: em modo estrito, ficar negativo é ERRO em todas as
--   versões (última linha de defesa; o CHECK abaixo é redundante e o 5.7 o
--   ignora). A garantia de verdade é o update condicional da API:
--     UPDATE estoque SET saldo_fisico = saldo_fisico - 1, versao = versao + 1
--     WHERE ponto_id = ? AND saldo_fisico > 0      -- rowCount() tem de ser 1
-- versao: locking otimista. Toda escrita faz versao = versao + 1; quem leu sem
--   lock pode condicionar o update a "AND versao = ?" e repetir se
--   rowCount() = 0. Para reserva e retirada, a regra é SELECT ... FOR UPDATE.
-- Ajuste negativo (admin) nunca pode deixar saldo_fisico < reservas_ativas:
--   a API confere com a linha travada (FOR UPDATE), como na reserva.
CREATE TABLE estoque (
  ponto_id     INT UNSIGNED NOT NULL,
  saldo_fisico INT UNSIGNED NOT NULL DEFAULT 0,
  versao       INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (ponto_id),
  CONSTRAINT fk_estoque_ponto FOREIGN KEY (ponto_id) REFERENCES pontos_apoio (id),
  CONSTRAINT chk_estoque_saldo CHECK (saldo_fisico >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- Administradores: o ÚNICO cadastro do sistema (a usuária não se cadastra).
-- senha_hash = password_hash(..., PASSWORD_DEFAULT) do PHP (bcrypt hoje; 255
-- para algoritmos futuros). ponto_id NULL = admin geral; preenchido = só altera
-- aquele ponto. O seed NÃO cria admin (ver database/README.md).
-- -----------------------------------------------------------------------------
CREATE TABLE administradores (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  -- 191 caracteres: o índice único cabe no limite de 767 bytes de versões antigas.
  email      VARCHAR(191) NOT NULL,
  senha_hash VARCHAR(255) NOT NULL,
  ponto_id   INT UNSIGNED NULL,
  criado_em  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_administradores_email (email),
  KEY idx_administradores_ponto (ponto_id),
  CONSTRAINT fk_administradores_ponto FOREIGN KEY (ponto_id) REFERENCES pontos_apoio (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- Reservas de kit (começam vazias: decisão 8 da §8)
-- -----------------------------------------------------------------------------
-- codigo_hash = HMAC-SHA256(código normalizado, CODIGO_PEPPER do .env), hex.
--   O código em claro NUNCA é gravado: existe só na resposta do POST /api/reservas.
--   UNIQUE: a busca na retirada acha no máximo uma reserva; colisão no INSERT
--   => a API gera outro código (até 3 tentativas).
-- "Reserva ativa" = status = 'ativa' AND expira_em > NOW(). Sempre essa
--   definição, inclusive nas contagens: reserva vencida e ainda não varrida
--   pelo cron não segura estoque (INVARIANTE 5, expiração na leitura).
-- INVARIANTE 2: criar só se disponivel > 0, com a linha de `estoque` do ponto
--   travada (SELECT saldo_fisico FROM estoque WHERE ponto_id = ? FOR UPDATE)
--   e a contagem de ativas feita DEPOIS do lock, na mesma transação.
-- INVARIANTES 3 e 4: a retirada trava a reserva (FOR UPDATE por codigo_hash),
--   exige status = 'ativa' e expira_em > NOW(), baixa o estoque com update
--   condicional, muda para 'retirada' e grava a movimentação, tudo numa
--   transação. Ver também uq_movimentacoes_reserva.
-- Cron (higiene e indicadores):
--   UPDATE reservas SET status = 'expirada', finalizada_em = expira_em
--   WHERE status = 'ativa' AND expira_em <= NOW();
-- RETENÇÃO: reserva finalizada é apagada 7 dias após finalizada_em
--   (idx_reservas_finalizada). A movimentação de retirada continua, com
--   reserva_id = NULL (fk_movimentacoes_reserva ON DELETE SET NULL).
CREATE TABLE reservas (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  ponto_id      INT UNSIGNED    NOT NULL,
  codigo_hash   CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  status        ENUM('ativa','retirada','cancelada','expirada') NOT NULL DEFAULT 'ativa',
  criada_em     DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expira_em     DATETIME        NOT NULL,
  finalizada_em DATETIME        NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_reservas_codigo_hash (codigo_hash),
  -- Contagem de ativas por ponto (reserva, disponível, painel).
  KEY idx_reservas_ponto_status_expira (ponto_id, status, expira_em),
  -- Varredura do cron (status = 'ativa' AND expira_em <= NOW()) sem ponto.
  KEY idx_reservas_status_expira (status, expira_em),
  -- Indicadores por ponto e período.
  KEY idx_reservas_ponto_criada (ponto_id, criada_em),
  -- Retenção: DELETE ... WHERE status <> 'ativa' AND finalizada_em < NOW() - INTERVAL 7 DAY.
  KEY idx_reservas_finalizada (finalizada_em),
  CONSTRAINT fk_reservas_ponto FOREIGN KEY (ponto_id) REFERENCES pontos_apoio (id),
  CONSTRAINT chk_reservas_prazo CHECK (expira_em > criada_em),
  CONSTRAINT chk_reservas_finalizacao CHECK (
    (status = 'ativa' AND finalizada_em IS NULL) OR
    (status <> 'ativa' AND finalizada_em IS NOT NULL)
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- Movimentações de estoque (auditoria; saldo_fisico continua sendo a verdade)
-- -----------------------------------------------------------------------------
-- quantidade = VARIAÇÃO aplicada ao saldo_fisico, com sinal:
--   reposicao > 0 | retirada = -1 | ajuste <> 0 (positivo ou negativo).
-- reserva_id: preenchido só na retirada. UNIQUE => no máximo UMA movimentação
--   por reserva: uma retirada duplicada falha no banco em qualquer versão
--   (vários NULL são permitidos num índice UNIQUE). Rede extra da INVARIANTE 4.
--   ON DELETE SET NULL: a retenção apaga reservas finalizadas há 7 dias sem
--   perder o histórico de estoque. A movimentação fica com reserva_id = NULL,
--   e o UNIQUE continua valendo porque NULL não colide com nada. Portanto,
--   "retirada com reserva_id NULL" é normal depois da retenção; a garantia
--   contra retirada duplicada vale enquanto a reserva existe (e uma reserva
--   apagada já estava finalizada, então o código não serve mais).
-- admin_id: quem registrou.
CREATE TABLE movimentacoes (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  ponto_id   INT UNSIGNED    NOT NULL,
  tipo       ENUM('reposicao','retirada','ajuste') NOT NULL,
  quantidade INT             NOT NULL,
  reserva_id BIGINT UNSIGNED NULL,
  admin_id   INT UNSIGNED    NULL,
  criada_em  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_movimentacoes_reserva (reserva_id),
  KEY idx_movimentacoes_ponto_criada (ponto_id, criada_em),
  KEY idx_movimentacoes_admin (admin_id),
  CONSTRAINT fk_movimentacoes_ponto   FOREIGN KEY (ponto_id)   REFERENCES pontos_apoio (id),
  CONSTRAINT fk_movimentacoes_reserva FOREIGN KEY (reserva_id) REFERENCES reservas (id) ON DELETE SET NULL,
  CONSTRAINT fk_movimentacoes_admin   FOREIGN KEY (admin_id)   REFERENCES administradores (id),
  CONSTRAINT chk_movimentacoes_sinal CHECK (
    (tipo = 'reposicao' AND quantidade > 0) OR
    (tipo = 'retirada'  AND quantidade = -1) OR
    (tipo = 'ajuste'    AND quantidade <> 0)
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- Barreiras de atendimento (relatos anônimos)
-- -----------------------------------------------------------------------------
CREATE TABLE categorias_barreira (
  id        TINYINT UNSIGNED NOT NULL,
  nome      VARCHAR(80)      NOT NULL,
  descricao VARCHAR(255)     NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- PRIVACIDADE: nenhuma coluna identifica a usuária (sem nome, contato, IP,
-- aparelho ou localização). criado_em é definido pelo servidor.
-- descricao e especificar_outros: opcionais, até 300 CARACTERES (VARCHAR conta
-- caracteres em utf8mb4, igual a mb_strlen); a API valida antes e mostra o
-- aviso contra dados pessoais. especificar_outros só com a categoria 8 (Outros).
-- status_moderacao começa 'pendente'; só relato 'aprovado' altera informação
-- pública. A área pública vê só agregados, nunca o texto.
-- criado_em (B6): gravado ARREDONDADO PARA A HORA (minutos e segundos = 0),
--   para que o horário exato não ajude a identificar quem relatou. A API
--   arredonda e envia o valor no INSERT:
--     INSERT INTO relatos (ponto_id, criado_em, ...)
--     VALUES (?, DATE_FORMAT(NOW(), '%Y-%m-%d %H:00:00'), ...)   -- NOW() em UTC
--   Garantia no banco: a coluna NÃO tem DEFAULT (em modo estrito, omitir o
--   valor é erro em todas as versões, então ninguém grava o horário exato
--   por esquecimento) e chk_relatos_criado_hora recusa minuto ou segundo
--   diferente de 0 no MySQL 8.0.16+ e no MariaDB (o 5.7 ignora o CHECK; lá
--   vale só a API). Não usamos trigger: na hospedagem compartilhada, CREATE
--   TRIGGER pode exigir SUPER com binlog ligado e o import falharia.
-- RETENÇÃO: rejeitados são apagados 30 dias após moderado_em (as categorias
--   saem junto, ON DELETE CASCADE); pendentes nunca moderados são apagados
--   30 dias após criado_em (idx_relatos_moderacao_criado). TEXTO LIVRE: a API
--   zera descricao e especificar_outros NO MOMENTO DA MODERAÇÃO, no mesmo UPDATE
--   que grava status_moderacao ('aprovado' ou 'rejeitado'), moderado_em e
--   moderado_por; o texto só existe enquanto o relato está pendente. O cron
--   de 90 dias após moderado_em fica só como rede de segurança. As contagens
--   agregadas (ponto, categoria, data) continuam.
CREATE TABLE relatos (
  id                 BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  ponto_id           INT UNSIGNED    NOT NULL,
  criado_em          DATETIME        NOT NULL,
  descricao          VARCHAR(300)    NULL,
  especificar_outros VARCHAR(300)    NULL,
  status_moderacao   ENUM('pendente','aprovado','rejeitado') NOT NULL DEFAULT 'pendente',
  moderado_em        DATETIME        NULL,
  moderado_por       INT UNSIGNED    NULL,
  PRIMARY KEY (id),
  KEY idx_relatos_ponto_criado (ponto_id, criado_em),
  KEY idx_relatos_moderacao_criado (status_moderacao, criado_em),
  KEY idx_relatos_moderado_por (moderado_por),
  -- Retenção por status e data de moderação.
  KEY idx_relatos_moderacao_moderado (status_moderacao, moderado_em),
  CONSTRAINT fk_relatos_ponto     FOREIGN KEY (ponto_id)     REFERENCES pontos_apoio (id),
  CONSTRAINT fk_relatos_moderador FOREIGN KEY (moderado_por) REFERENCES administradores (id),
  CONSTRAINT chk_relatos_criado_hora CHECK (MINUTE(criado_em) = 0 AND SECOND(criado_em) = 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Um relato tem 1 ou mais categorias (o mínimo de 1 é validado na API, na
-- mesma transação do INSERT em relatos).
CREATE TABLE relato_categoria (
  relato_id    BIGINT UNSIGNED  NOT NULL,
  categoria_id TINYINT UNSIGNED NOT NULL,
  PRIMARY KEY (relato_id, categoria_id),
  KEY idx_relato_categoria_categoria (categoria_id),
  CONSTRAINT fk_relato_categoria_relato    FOREIGN KEY (relato_id)    REFERENCES relatos (id) ON DELETE CASCADE,
  CONSTRAINT fk_relato_categoria_categoria FOREIGN KEY (categoria_id) REFERENCES categorias_barreira (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- Eventos agregáveis (painel). SEM dado pessoal: nem texto de busca, nem
-- bairro, nem IP, nem aparelho. Uma linha = uma ocorrência.
--   busca_sem_opcao     D16: nenhum ponto com kits na tela "Encontrar kit".
--                       ponto_id = NULL (não se guarda onde se buscou).
--   reserva_sem_estoque reserva recusada por disponivel = 0 (ponto_id preenchido).
-- Lista fechada de propósito: um tipo novo exige ALTER TABLE.
-- criado_em: gravado ARREDONDADO PARA A HORA, como em relatos. Com o segundo
--   exato, cruzar com o access log da HostGator (IP + horário de cada POST)
--   ligaria um IP a "procurou kit no ponto Y". A API envia o valor:
--     INSERT INTO eventos (tipo, ponto_id, criado_em)
--     VALUES (?, ?, DATE_FORMAT(UTC_TIMESTAMP(), '%Y-%m-%d %H:00:00'))
--   Sem DEFAULT (omitir o valor é erro 1364 em modo estrito) e com
--   chk_eventos_criado_hora (recusa minuto/segundo <> 0 no MySQL 8.0.16+ e no
--   MariaDB; o 5.7 ignora o CHECK e lá vale só a API).
-- RETENÇÃO: apagados 180 dias após criado_em (idx_eventos_criado).
-- -----------------------------------------------------------------------------
CREATE TABLE eventos (
  id        BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  tipo      ENUM('busca_sem_opcao','reserva_sem_estoque') NOT NULL,
  ponto_id  INT UNSIGNED    NULL,
  criado_em DATETIME        NOT NULL,
  PRIMARY KEY (id),
  KEY idx_eventos_tipo_criado (tipo, criado_em),
  KEY idx_eventos_ponto_criado (ponto_id, criado_em),
  KEY idx_eventos_criado (criado_em),
  CONSTRAINT fk_eventos_ponto FOREIGN KEY (ponto_id) REFERENCES pontos_apoio (id),
  CONSTRAINT chk_eventos_criado_hora CHECK (MINUTE(criado_em) = 0 AND SECOND(criado_em) = 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- Rate limit. ip_hash = HMAC-SHA256(ip, RATE_LIMIT_PEPPER): IP em claro NUNCA.
-- janela = início da janela truncada (ex.: múltiplo de 10 min, em UTC).
-- acao separa o limite de cada endpoint (ex.: 5 relatos; 10 logins).
--   reserva: 2 reservas CRIADAS a cada 30 min por IP. Só conta quando a reserva
--     é de fato criada; recusas (sem kit, ponto fechado ou fechando) não gastam
--     esse limite, para que quem divide IP (rede de celular) não bloqueie outra
--     pessoa. Junto vale o teto por ponto (TETO_RESERVAS_PCT).
--   reserva_tentativa: toda tentativa de POST /api/reservas, criada ou não,
--     10 a cada 10 min por IP, contada antes de consultar o estoque (freio
--     contra varredura e insistência).
--   status: consulta de status da reserva, 30 a cada 10 min por IP.
--   evento: POST de eventos (contagem D16, busca_sem_opcao), para que ninguém
--   infle o indicador do painel com requisições em massa.
-- Incremento atômico, depois leia o valor:
--   INSERT INTO tentativas_codigo (ip_hash, acao, janela, contagem) VALUES (?, ?, ?, 1)
--   ON DUPLICATE KEY UPDATE contagem = contagem + 1;
-- RETENÇÃO: o cron apaga janelas com mais de 24 h (idx_tentativas_janela).
-- -----------------------------------------------------------------------------
CREATE TABLE tentativas_codigo (
  ip_hash  CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  acao     ENUM('reserva','reserva_tentativa','cancelamento','status','validacao','relato','login','evento') NOT NULL,
  janela   DATETIME     NOT NULL,
  contagem INT UNSIGNED NOT NULL DEFAULT 1,
  PRIMARY KEY (ip_hash, acao, janela),
  KEY idx_tentativas_janela (janela)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- View de leitura: disponível por ponto (INVARIANTE 1, expiração na leitura).
-- Só para LEITURA (listas, detalhe, painel). Para decidir se cria uma reserva,
-- a API refaz a conta com a linha do estoque travada (FOR UPDATE): a view
-- sozinha não trava nada.
-- GREATEST(0, ...) garante que a exibição nunca fique negativa.
-- SQL SECURITY INVOKER e sem DEFINER: o import na HostGator não depende do
-- usuário que criou a view.
-- -----------------------------------------------------------------------------
CREATE SQL SECURITY INVOKER VIEW v_estoque_disponivel AS
SELECT e.ponto_id,
       e.saldo_fisico,
       COUNT(r.id) AS reservas_ativas,
       GREATEST(0, CAST(e.saldo_fisico AS SIGNED) - COUNT(r.id)) AS disponivel
FROM estoque e
LEFT JOIN reservas r
       ON r.ponto_id = e.ponto_id
      AND r.status = 'ativa'
      AND r.expira_em > NOW()
GROUP BY e.ponto_id, e.saldo_fisico;
