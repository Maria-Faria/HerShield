---
name: catalogo-para-banco
description: Converte `catalogo_hershield.json` no seed MySQL do HerShield (pontos_apoio, horarios, recursos, ponto_recurso, estoque, categorias_barreira) e valida o resultado contra o bloco `resumo` do catálogo. Use sempre que for criar ou alterar `database/seed.sql` ou `database/schema.sql`, importar ou atualizar dados do catálogo, mapear true/false/null de recursos de banheiro, horários de funcionamento ou kits, ou conferir se o banco bate com o catálogo (10 pontos, 95 kits), mesmo que o pedido só diga "popular o banco".
---

# Catálogo → banco

Fonte: `catalogo_hershield.json` v1.4, na raiz do repositório. Destino: `database/seed.sql`, que deve importar sem erro depois de `database/schema.sql`.

## Gerar o seed

Python não está instalado na máquina; o gerador é em Node:

```bash
node .claude/skills/catalogo-para-banco/scripts/gerar-seed.mjs catalogo_hershield.json database/seed.sql
```

O script mapeia tudo como descrito abaixo, confere os totais contra `resumo` e **falha (exit 1)** se algum número divergir. Se mudar o schema, ajuste o script em vez de editar o `seed.sql` à mão, porque o seed deve sempre ser reproduzível a partir do catálogo.

## Mapeamento

| Catálogo | Tabela.coluna | Regra |
| --- | --- | --- |
| `pontos_de_apoio[].id` ("01"…"10") | `pontos_apoio.id` | Inteiro (`parseInt`), mantendo a ordem |
| `.nome`, `.bairro`, `.possui_banheiro` | `pontos_apoio.*` | Direto |
| `.cidade` | `pontos_apoio.cidade` | Direto (desde a v1.3). Três cidades fictícias: Porto Lilás (01, 03, 04, 10), Serra Violeta (02, 05, 06, 09) e Lagoa Magenta (07, 08). O script **falha (exit 1)** se algum ponto vier sem cidade |
| `.rua`, `.numero` | `pontos_apoio.rua`, `pontos_apoio.numero` | Direto (desde a v1.4), com `trim`. Endereço **fictício** do estabelecimento (nomes neutros de flores e árvores, ex.: "Rua das Violetas", "120"); `numero` é texto. Colunas `NOT NULL` sem `DEFAULT`: o script **falha (exit 1)** e lista `ponto.campo` se `nome`, `bairro`, `cidade`, `rua` ou `numero` vier ausente ou vazio. A validação confere `sem_rua = 0` e `sem_numero = 0` |
| `.kits_absorventes` | `estoque.saldo_fisico` | Direto; `versao = 0`. **Reservas começam vazias** (decisão 8 do briefing) |
| `.horario_funcionamento.{segunda_a_sexta,sabado,domingo}` | `horarios (ponto_id, dias, abre, fecha)` | Uma linha por faixa não nula. `null` → **sem linha** = fechado no dia. `00:00–23:59` = 24 horas (mantenha assim; a regra de "aberto agora" trata `fecha = 23:59` como até o fim do dia) |
| `recursos_dos_banheiros.itens[]` (7) | `recursos (id, nome, descricao)` | Direto |
| `.recursos_banheiro["NN"]` | `ponto_recurso.status` | `true` → `'disponivel'`, `false` → `'indisponivel'`, `null` → `'nao_informado'` |
| `recursos_banheiro: null` (ponto sem banheiro) | `ponto_recurso` | **Nenhuma linha**. Não é "não informado": o ponto simplesmente não tem banheiro |
| `problemas_de_atendimento.categorias[]` (8) | `categorias_barreira` | Direto (01 Absorventes indisponíveis … 08 Outros) |
| `orientacoes_sobre_cuidados`, `sintomas` | — | **Não vão ao banco.** Ficam como JSON estático no front (§3.1) |

Por que `null` ≠ `false`: a interface precisa mostrar "Não informado" de forma diferente de "Indisponível", e a recomendação nunca pode tratar desconhecido como disponível (§2.1, §7). Converter `null` em `false` ou em `true` apaga essa distinção para sempre.

## Valores de referência (`resumo` do catálogo)

O seed precisa reproduzir exatamente estes números:

| Métrica | Valor | Como conferir no banco |
| --- | --- | --- |
| estabelecimentos | 10 | `COUNT(*) FROM pontos_apoio` |
| kits | 95 | `SUM(saldo_fisico) FROM estoque` |
| com_absorventes | 9 | `saldo_fisico > 0` (só a Biblioteca Municipal tem 0) |
| com_banheiro | 7 | `possui_banheiro = 1` |
| com_ambos | 6 | banheiro **e** saldo > 0 |
| bairros | 8 | `COUNT(DISTINCT cidade, bairro)`: pares (cidade, bairro), porque o mesmo nome de bairro pode existir em cidades diferentes |
| cidades | 3 | `COUNT(DISTINCT cidade)` |
| abertos_sabado | 8 | pontos com linha `dias='sabado'` |
| abertos_domingo | 3 | pontos com linha `dias='domingo'` |
| funcionamento_24h | 1 | as 3 faixas com `00:00–23:59` (Farmácia do Povo) |

Por recurso (`disponivel / indisponivel / nao_informado`, entre os 7 pontos com banheiro):

| Recurso | D | I | NI |
| --- | --- | --- | --- |
| 01 Água corrente | 7 | 0 | 0 |
| 02 Sabonete | 5 | 2 | 0 |
| 03 Papel higiênico | 6 | 1 | 0 |
| 04 Lixeira | 7 | 0 | 0 |
| 05 Tranca na porta | 6 | 1 | 0 |
| 06 Acessibilidade | 4 | 2 | 1 (Universidade) |
| 07 Privacidade | 7 | 0 | 0 |

As consultas SQL de conferência estão em `references/validacao.sql`. Rode-as depois de importar.

## Armadilhas

- Charset: use `utf8mb4` na conexão e nas tabelas (nomes como "Centro Comunitário", "Farmácia Solidária").
- Em SQL, escape aspas simples (`'` → `''`). O script já faz isso.
- `horarios.dias` é ENUM com os mesmos nomes das chaves do catálogo (`segunda_a_sexta`, `sabado`, `domingo`), o que evita uma tabela de tradução.
- Se o catálogo mudar de versão, regenere o seed e confira se `resumo` também foi atualizado. Se só um dos dois mudou, o script acusa.
