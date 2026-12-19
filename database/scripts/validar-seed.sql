-- =============================================================================
-- HerShield: conferência do banco contra o `resumo` de catalogo_hershield.json v1.4
-- Base: .claude/skills/catalogo-para-banco/references/validacao.sql
-- Rode DEPOIS de importar schema.sql + seed.sql. Só leitura.
-- Compatível com MySQL 5.7/8.0 e MariaDB 10.2+ (sem CTE, sem funções de janela).
-- Pronto quando todas as linhas da consulta 1 mostram situacao = 'OK' e as
-- consultas 2 a 4 batem com o esperado escrito acima de cada uma.
-- =============================================================================
SET NAMES utf8mb4;
SET time_zone = '+00:00';

-- 1. Totais do `resumo` e integridade do seed -----------------------------------
SELECT metrica, esperado, obtido,
       CASE WHEN esperado = obtido THEN 'OK' ELSE 'DIVERGE' END AS situacao
FROM (
            SELECT  1 AS ordem, 'estabelecimentos' AS metrica, 10 AS esperado, COUNT(*) AS obtido FROM pontos_apoio
  UNION ALL SELECT  2, 'kits', 95, COALESCE(SUM(saldo_fisico), 0) FROM estoque
  UNION ALL SELECT  3, 'com_absorventes', 9, COUNT(*) FROM estoque WHERE saldo_fisico > 0
  UNION ALL SELECT  4, 'com_banheiro', 7, COUNT(*) FROM pontos_apoio WHERE possui_banheiro = 1
  UNION ALL SELECT  5, 'com_ambos', 6, COUNT(*) FROM pontos_apoio p JOIN estoque e ON e.ponto_id = p.id
                    WHERE p.possui_banheiro = 1 AND e.saldo_fisico > 0
  UNION ALL SELECT  6, 'bairros (pares cidade+bairro)', 8, COUNT(DISTINCT cidade, bairro) FROM pontos_apoio
  UNION ALL SELECT  7, 'cidades', 3, COUNT(DISTINCT cidade) FROM pontos_apoio
  UNION ALL SELECT  8, 'abertos_sabado', 8, COUNT(DISTINCT ponto_id) FROM horarios WHERE dias = 'sabado'
  UNION ALL SELECT  9, 'abertos_domingo', 3, COUNT(DISTINCT ponto_id) FROM horarios WHERE dias = 'domingo'
  UNION ALL SELECT 10, 'funcionamento_24h', 1, COUNT(*) FROM (
                      SELECT ponto_id FROM horarios WHERE abre = '00:00:00' AND fecha = '23:59:00'
                      GROUP BY ponto_id HAVING COUNT(*) = 3) t24
  -- Integridade do seed
  UNION ALL SELECT 11, 'sem_cidade', 0, COUNT(*) FROM pontos_apoio WHERE cidade IS NULL OR TRIM(cidade) = ''
  UNION ALL SELECT 12, 'sem_rua', 0, COUNT(*) FROM pontos_apoio WHERE rua IS NULL OR TRIM(rua) = ''
  UNION ALL SELECT 13, 'sem_numero', 0, COUNT(*) FROM pontos_apoio WHERE numero IS NULL OR TRIM(numero) = ''
  UNION ALL SELECT 14, 'pontos_sem_estoque', 0, COUNT(*) FROM pontos_apoio p
                    LEFT JOIN estoque e ON e.ponto_id = p.id WHERE e.ponto_id IS NULL
  UNION ALL SELECT 15, 'linhas_horarios', 21, COUNT(*) FROM horarios
  UNION ALL SELECT 16, 'linhas_ponto_recurso (7 pontos x 7)', 49, COUNT(*) FROM ponto_recurso
  UNION ALL SELECT 17, 'recurso_em_ponto_sem_banheiro', 0, COUNT(*) FROM ponto_recurso pr
                    JOIN pontos_apoio p ON p.id = pr.ponto_id WHERE p.possui_banheiro = 0
  UNION ALL SELECT 18, 'recursos', 7, COUNT(*) FROM recursos
  UNION ALL SELECT 19, 'categorias_barreira', 8, COUNT(*) FROM categorias_barreira
  UNION ALL SELECT 20, 'saldo_negativo', 0, COUNT(*) FROM estoque WHERE saldo_fisico < 0
  UNION ALL SELECT 21, 'disponivel_total (view, sem reservas)', 95, COALESCE(SUM(disponivel), 0) FROM v_estoque_disponivel
  -- Tabelas que começam vazias (decisão 8; sem admin com senha no repositório)
  UNION ALL SELECT 22, 'reservas_iniciais', 0, COUNT(*) FROM reservas
  UNION ALL SELECT 23, 'movimentacoes_iniciais', 0, COUNT(*) FROM movimentacoes
  UNION ALL SELECT 24, 'relatos_iniciais', 0, COUNT(*) FROM relatos
  UNION ALL SELECT 25, 'eventos_iniciais', 0, COUNT(*) FROM eventos
  UNION ALL SELECT 26, 'tentativas_iniciais', 0, COUNT(*) FROM tentativas_codigo
  UNION ALL SELECT 27, 'administradores_no_seed', 0, COUNT(*) FROM administradores
  -- Estrutura: só InnoDB e só utf8mb4_unicode_ci (hashes em ascii_bin)
  UNION ALL SELECT 28, 'tabelas_nao_innodb', 0, COUNT(*) FROM information_schema.TABLES
                    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE' AND ENGINE <> 'InnoDB'
  UNION ALL SELECT 29, 'tabelas_fora_utf8mb4_unicode_ci', 0, COUNT(*) FROM information_schema.TABLES
                    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE'
                      AND TABLE_COLLATION <> 'utf8mb4_unicode_ci'
  UNION ALL SELECT 30, 'colunas_texto_fora_do_padrao', 0, COUNT(*) FROM information_schema.COLUMNS
                    WHERE TABLE_SCHEMA = DATABASE() AND COLLATION_NAME IS NOT NULL
                      AND COLLATION_NAME NOT IN ('utf8mb4_unicode_ci', 'ascii_bin')
                      AND TABLE_NAME IN (SELECT TABLE_NAME FROM information_schema.TABLES
                                         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE')
  -- Privacidade: criado_em de relatos e eventos sem DEFAULT (a API envia a hora cheia)
  UNION ALL SELECT 32, 'acao_enum_desatualizado (reserva_tentativa, status)', 0, COUNT(*) FROM information_schema.COLUMNS
                    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'tentativas_codigo'
                      AND COLUMN_NAME = 'acao' AND (COLUMN_TYPE NOT LIKE '%''reserva_tentativa''%' OR COLUMN_TYPE NOT LIKE '%''status''%')
  UNION ALL SELECT 31, 'criado_em_com_default (relatos, eventos)', 0, COUNT(*) FROM information_schema.COLUMNS
                    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN ('relatos', 'eventos')
                      AND COLUMN_NAME = 'criado_em' AND COLUMN_DEFAULT IS NOT NULL
) conferencia
ORDER BY ordem;

-- 2. Recursos por status, entre os 7 pontos com banheiro
-- Esperado (disponivel/indisponivel/nao_informado):
--   1 Água corrente 7/0/0 · 2 Sabonete 5/2/0 · 3 Papel higiênico 6/1/0 · 4 Lixeira 7/0/0
--   5 Tranca na porta 6/1/0 · 6 Acessibilidade 4/2/1 (Universidade) · 7 Privacidade 7/0/0
SELECT r.id, r.nome,
       SUM(pr.status = 'disponivel')    AS disponivel,
       SUM(pr.status = 'indisponivel')  AS indisponivel,
       SUM(pr.status = 'nao_informado') AS nao_informado
FROM recursos r LEFT JOIN ponto_recurso pr ON pr.recurso_id = r.id
GROUP BY r.id, r.nome ORDER BY r.id;

-- 3. Pontos por cidade
-- Esperado: Lagoa Magenta 2 pontos / 2 bairros (Martim, Poiares)
--           Porto Lilás   4 pontos / 2 bairros (Centro, Vila Nova)
--           Serra Violeta 4 pontos / 4 bairros (Aruan, Indaiá, Jardim América, Tinga)
SELECT cidade, COUNT(*) AS pontos, COUNT(DISTINCT bairro) AS bairros,
       GROUP_CONCAT(DISTINCT bairro ORDER BY bairro SEPARATOR ', ') AS lista_bairros
FROM pontos_apoio GROUP BY cidade ORDER BY cidade;

-- 4. Kits por ponto (esperado: 15, 8, 0, 10, 5, 10, 20, 8, 15, 4 para os ids 1 a 10;
--    só a Biblioteca Municipal, id 3, com 0)
SELECT p.id, p.nome, p.rua, p.numero, p.cidade, p.bairro, v.saldo_fisico, v.reservas_ativas, v.disponivel
FROM pontos_apoio p JOIN v_estoque_disponivel v ON v.ponto_id = p.id
ORDER BY p.id;
