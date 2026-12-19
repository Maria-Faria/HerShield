-- Gerado por .claude/skills/catalogo-para-banco/scripts/gerar-seed.mjs
-- Fonte: catalogo_hershield.json (versão 1.4). Não edite à mão: regenere.
SET NAMES utf8mb4;
SET time_zone = '+00:00'; -- DATETIME em UTC (ver database/schema.sql)
START TRANSACTION;

INSERT INTO recursos (id, nome, descricao) VALUES
  (1, 'Água corrente', 'Água para higiene pessoal.'),
  (2, 'Sabonete', 'Sabonete para higienização das mãos.'),
  (3, 'Papel higiênico', 'Papel higiênico disponível para uso.'),
  (4, 'Lixeira', 'Recipiente para descarte de absorventes e outros resíduos.'),
  (5, 'Tranca na porta', 'Possibilidade de trancar a porta por dentro.'),
  (6, 'Acessibilidade', 'Estrutura adaptada para pessoas com deficiência ou mobilidade reduzida.'),
  (7, 'Privacidade', 'Proteção contra exposição visual indevida.');

INSERT INTO categorias_barreira (id, nome, descricao) VALUES
  (1, 'Absorventes indisponíveis', 'O estabelecimento está sem absorventes para distribuição.'),
  (2, 'Estabelecimento fechado', 'O local está fechado durante o horário informado.'),
  (3, 'Banheiro interditado', 'Banheiro em manutenção, interditado ou indisponível.'),
  (4, 'Falta de materiais de higiene', 'Faltam sabonete, papel higiênico ou outros materiais essenciais.'),
  (5, 'Falta de privacidade', 'Falta de tranca, portas danificadas ou outras condições que comprometem a privacidade.'),
  (6, 'Atendimento recusado', 'Recusa de entrega de absorventes ou de acesso ao banheiro.'),
  (7, 'Local não encontrado', 'Endereço incorreto, estabelecimento inexistente ou dificuldade de localização.'),
  (8, 'Outros', 'Problemas fora das categorias anteriores.');

INSERT INTO pontos_apoio (id, nome, rua, numero, bairro, cidade, possui_banheiro, atualizado_em) VALUES
  (1, 'UBS Central', 'Rua das Violetas', '120', 'Centro', 'Porto Lilás', 1, NOW()),
  (2, 'Centro Comunitário', 'Rua dos Girassóis', '45', 'Jardim América', 'Serra Violeta', 1, NOW()),
  (3, 'Biblioteca Municipal', 'Rua das Hortênsias', '310', 'Centro', 'Porto Lilás', 1, NOW()),
  (4, 'Farmácia Solidária', 'Avenida dos Ipês', '1580', 'Vila Nova', 'Porto Lilás', 0, NOW()),
  (5, 'UBS Tinga', 'Rua das Orquídeas', '72', 'Tinga', 'Serra Violeta', 1, NOW()),
  (6, 'Instituto Federal', 'Avenida das Palmeiras', '2100', 'Indaiá', 'Serra Violeta', 1, NOW()),
  (7, 'Farmácia do Povo', 'Rua dos Jacarandás', '389', 'Poiares', 'Lagoa Magenta', 0, NOW()),
  (8, 'Escola Estadual', 'Rua das Margaridas', '55', 'Martim', 'Lagoa Magenta', 1, NOW()),
  (9, 'Comunidade Cultural', 'Travessa das Acácias', '18', 'Aruan', 'Serra Violeta', 0, NOW()),
  (10, 'Universidade', 'Avenida das Magnólias', '900', 'Centro', 'Porto Lilás', 1, NOW());

INSERT INTO horarios (ponto_id, dias, abre, fecha) VALUES
  (1, 'segunda_a_sexta', '07:00:00', '19:00:00'),
  (1, 'sabado', '08:00:00', '12:00:00'),
  (2, 'segunda_a_sexta', '08:00:00', '20:00:00'),
  (2, 'sabado', '09:00:00', '13:00:00'),
  (3, 'segunda_a_sexta', '09:00:00', '18:00:00'),
  (3, 'sabado', '09:00:00', '13:00:00'),
  (4, 'segunda_a_sexta', '08:00:00', '22:00:00'),
  (4, 'sabado', '08:00:00', '22:00:00'),
  (4, 'domingo', '09:00:00', '18:00:00'),
  (5, 'segunda_a_sexta', '07:00:00', '17:00:00'),
  (6, 'segunda_a_sexta', '07:00:00', '23:00:00'),
  (6, 'sabado', '08:00:00', '12:00:00'),
  (7, 'segunda_a_sexta', '00:00:00', '23:59:00'),
  (7, 'sabado', '00:00:00', '23:59:00'),
  (7, 'domingo', '00:00:00', '23:59:00'),
  (8, 'segunda_a_sexta', '07:00:00', '22:30:00'),
  (9, 'segunda_a_sexta', '13:00:00', '21:00:00'),
  (9, 'sabado', '09:00:00', '17:00:00'),
  (9, 'domingo', '09:00:00', '13:00:00'),
  (10, 'segunda_a_sexta', '07:30:00', '22:30:00'),
  (10, 'sabado', '08:00:00', '12:00:00');

INSERT INTO ponto_recurso (ponto_id, recurso_id, status, atualizado_em) VALUES
  (1, 1, 'disponivel', NOW()),
  (1, 2, 'disponivel', NOW()),
  (1, 3, 'disponivel', NOW()),
  (1, 4, 'disponivel', NOW()),
  (1, 5, 'disponivel', NOW()),
  (1, 6, 'disponivel', NOW()),
  (1, 7, 'disponivel', NOW()),
  (2, 1, 'disponivel', NOW()),
  (2, 2, 'indisponivel', NOW()),
  (2, 3, 'disponivel', NOW()),
  (2, 4, 'disponivel', NOW()),
  (2, 5, 'disponivel', NOW()),
  (2, 6, 'indisponivel', NOW()),
  (2, 7, 'disponivel', NOW()),
  (3, 1, 'disponivel', NOW()),
  (3, 2, 'disponivel', NOW()),
  (3, 3, 'disponivel', NOW()),
  (3, 4, 'disponivel', NOW()),
  (3, 5, 'disponivel', NOW()),
  (3, 6, 'disponivel', NOW()),
  (3, 7, 'disponivel', NOW()),
  (5, 1, 'disponivel', NOW()),
  (5, 2, 'disponivel', NOW()),
  (5, 3, 'indisponivel', NOW()),
  (5, 4, 'disponivel', NOW()),
  (5, 5, 'disponivel', NOW()),
  (5, 6, 'disponivel', NOW()),
  (5, 7, 'disponivel', NOW()),
  (6, 1, 'disponivel', NOW()),
  (6, 2, 'disponivel', NOW()),
  (6, 3, 'disponivel', NOW()),
  (6, 4, 'disponivel', NOW()),
  (6, 5, 'disponivel', NOW()),
  (6, 6, 'disponivel', NOW()),
  (6, 7, 'disponivel', NOW()),
  (8, 1, 'disponivel', NOW()),
  (8, 2, 'indisponivel', NOW()),
  (8, 3, 'disponivel', NOW()),
  (8, 4, 'disponivel', NOW()),
  (8, 5, 'indisponivel', NOW()),
  (8, 6, 'indisponivel', NOW()),
  (8, 7, 'disponivel', NOW()),
  (10, 1, 'disponivel', NOW()),
  (10, 2, 'disponivel', NOW()),
  (10, 3, 'disponivel', NOW()),
  (10, 4, 'disponivel', NOW()),
  (10, 5, 'disponivel', NOW()),
  (10, 6, 'nao_informado', NOW()),
  (10, 7, 'disponivel', NOW());

INSERT INTO estoque (ponto_id, saldo_fisico, versao) VALUES
  (1, 15, 0),
  (2, 8, 0),
  (3, 0, 0),
  (4, 10, 0),
  (5, 5, 0),
  (6, 10, 0),
  (7, 20, 0),
  (8, 8, 0),
  (9, 15, 0),
  (10, 4, 0);

COMMIT;
