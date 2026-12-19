-- Conferência do seed contra o `resumo` de catalogo_hershield.json v1.4.
-- Rode depois de importar schema.sql + seed.sql. Cada linha mostra o esperado e o obtido.

SELECT 'estabelecimentos' AS metrica, 10 AS esperado, COUNT(*) AS obtido FROM pontos_apoio
UNION ALL SELECT 'kits', 95, SUM(saldo_fisico) FROM estoque
UNION ALL SELECT 'com_absorventes', 9, COUNT(*) FROM estoque WHERE saldo_fisico > 0
UNION ALL SELECT 'com_banheiro', 7, COUNT(*) FROM pontos_apoio WHERE possui_banheiro = 1
UNION ALL SELECT 'com_ambos', 6, COUNT(*) FROM pontos_apoio p JOIN estoque e ON e.ponto_id = p.id
          WHERE p.possui_banheiro = 1 AND e.saldo_fisico > 0
UNION ALL SELECT 'bairros', 8, COUNT(DISTINCT cidade, bairro) FROM pontos_apoio  -- pares (cidade, bairro)
UNION ALL SELECT 'cidades', 3, COUNT(DISTINCT cidade) FROM pontos_apoio
UNION ALL SELECT 'sem_cidade', 0, COUNT(*) FROM pontos_apoio WHERE cidade IS NULL OR TRIM(cidade) = ''
UNION ALL SELECT 'sem_rua', 0, COUNT(*) FROM pontos_apoio WHERE rua IS NULL OR TRIM(rua) = ''
UNION ALL SELECT 'sem_numero', 0, COUNT(*) FROM pontos_apoio WHERE numero IS NULL OR TRIM(numero) = ''
UNION ALL SELECT 'abertos_sabado', 8, COUNT(DISTINCT ponto_id) FROM horarios WHERE dias = 'sabado'
UNION ALL SELECT 'abertos_domingo', 3, COUNT(DISTINCT ponto_id) FROM horarios WHERE dias = 'domingo'
UNION ALL SELECT 'funcionamento_24h', 1, COUNT(*) FROM (
          SELECT ponto_id FROM horarios WHERE abre = '00:00:00' AND fecha = '23:59:00'
          GROUP BY ponto_id HAVING COUNT(*) = 3) t
UNION ALL SELECT 'reservas_iniciais', 0, COUNT(*) FROM reservas
UNION ALL SELECT 'saldo_negativo', 0, COUNT(*) FROM estoque WHERE saldo_fisico < 0;

-- Recursos por status (esperado: Água 7/0/0, Sabonete 5/2/0, Papel 6/1/0, Lixeira 7/0/0,
-- Tranca 6/1/0, Acessibilidade 4/2/1, Privacidade 7/0/0)
SELECT r.id, r.nome,
       SUM(pr.status = 'disponivel')    AS disponivel,
       SUM(pr.status = 'indisponivel')  AS indisponivel,
       SUM(pr.status = 'nao_informado') AS nao_informado
FROM recursos r LEFT JOIN ponto_recurso pr ON pr.recurso_id = r.id
GROUP BY r.id, r.nome ORDER BY r.id;

-- Nenhum ponto sem banheiro pode ter linhas em ponto_recurso (esperado: 0)
SELECT COUNT(*) AS recurso_em_ponto_sem_banheiro
FROM ponto_recurso pr JOIN pontos_apoio p ON p.id = pr.ponto_id WHERE p.possui_banheiro = 0;

-- Pontos por cidade (esperado: Lagoa Magenta 2 pontos/2 bairros, Porto Lilás 4/2, Serra Violeta 4/4)
SELECT cidade, COUNT(*) AS pontos, COUNT(DISTINCT bairro) AS bairros,
       GROUP_CONCAT(DISTINCT bairro ORDER BY bairro SEPARATOR ', ') AS lista_bairros
FROM pontos_apoio GROUP BY cidade ORDER BY cidade;
