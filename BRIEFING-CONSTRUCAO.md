# HerShield: briefing de construção do sistema

**Saúde e dignidade menstrual para mulheres**
Hackathon Tech Girls 2026 · Trilha de Saúde Pública · Entrega individual até **21/12/2026, 23h59**

Este documento junta o que dizem o `README.md`, o `HerShield-briefing.pdf` (v2.0) e o `catalogo_hershield.json` (v1.4). O nome oficial do produto é **HerShield**; o nome "Âmparo", que aparece no PDF, não é mais usado. Ele define **o que será construído**, **quais agentes** do Claude Code cuidam de cada parte e **quais skills** cada um usa.

---

## 1. Visão do produto

| Item | Definição |
| --- | --- |
| Proposta de valor | Promover saúde menstrual com informação confiável, acesso discreto a produtos, mapeamento de barreiras de infraestrutura e orientação sobre serviços de saúde, **sem acompanhar o ciclo menstrual**. |
| Público | Qualquer mulher que precise de apoio menstrual, sem recorte por idade ou ocupação. Os pontos de apoio são os das cidades fictícias do catálogo (UBS, farmácias, escolas, biblioteca, centros comunitários). |
| Objetivo central | Ligar uma necessidade imediata a uma ação concreta e mostrar as barreiras coletivas de acesso. |
| Premissas | Sem cadastro da usuária, sem dados clínicos, **sem GPS** (busca manual por cidade ou bairro), dados fictícios, IA opcional e fora do núcleo. |
| Mensagem | Menstruar não deveria interromper a saúde, a educação ou a liberdade de ninguém. |

### Quatro pilares

| Pilar | Entrega no sistema |
| --- | --- |
| Prevenção | Cartões de cuidados (10 itens no catálogo) |
| Saúde menstrual | Cartões de sintomas (10 itens, com classificação Autocuidado / Atenção / Urgência) |
| Acesso ao cuidado | Busca de pontos, filtros de banheiro, reserva discreta de kit |
| Saúde coletiva | Registro agregado de barreiras e painel institucional |

---

## 2. Escopo funcional

### 2.1 Área pública (sem login)

| Tela inicial (modo normal / discreto) | Função | Fonte de dados |
| --- | --- | --- |
| Preciso de absorvente / Preciso de um kit | Lista de pontos com saldo disponível, reserva e código de retirada | `pontos_de_apoio[].kits_absorventes` |
| Preciso me higienizar / Encontrar banheiro | Filtros por água, sabonete, papel, lixeira, tranca, acessibilidade e privacidade. Mostra separadamente **Disponível / Indisponível / Não informado** | `recursos_dos_banheiros` |
| Dúvidas sobre cuidados / Cuidados pessoais | Cartões educativos com fontes oficiais, sem pedir localização | `orientacoes_sobre_cuidados` |
| Tenho dúvidas sobre sintomas / Informações de saúde | Cartões informativos com aviso "não substitui profissional" e SAMU 192 | `sintomas` |
| Não consegui atendimento / Relatar dificuldade | Formulário anônimo: ponto (automático ou manual), uma ou mais categorias, descrição opcional de até 300 caracteres (com aviso para não incluir dados pessoais) e campo "especificar" para a categoria Outros. Os relatos passam por moderação antes de alterar informações públicas | `problemas_de_atendimento` |

**Busca:** por cidade ou bairro, com seleção manual do ponto e proximidade simulada.
**Horário:** cada ponto tem `horario_funcionamento` no catálogo (segunda a sexta, sábado e domingo, no horário de Brasília). Mostrar "Aberto agora" ou "Fechado agora" e o próximo horário de abertura.
**Recomendação:** filtrar pela necessidade, pelo horário e pela disponibilidade; colocar primeiro os requisitos essenciais (água e privacidade para higiene); explicar por que cada ponto aparece; nunca tratar "não informado" como "disponível".
**Sem alternativa:** sugerir outro ponto; se nenhum servir, avisar que não há opção e mostrar canal de apoio simulado, contando a barreira de forma agregada.

### 2.2 Fluxo de reserva

1. A usuária escolhe o ponto e reserva 1 kit.
2. O sistema gera um código aleatório (CSPRNG), temporário e de uso único, e guarda **apenas o hash**.
3. No balcão, a equipe valida o código. A entrega do kit e a baixa no estoque físico acontecem **na mesma transação**.
4. Quando a reserva expira ou é cancelada, o kit volta ao saldo disponível.

### 2.3 Modo discreto

* Botão no cabeçalho que mostra a **ação** ao tocar: olho riscado com "Modo discreto" no modo normal, olho aberto com "Modo normal" no modo discreto.
* A troca é imediata, sem recarregar a página e sem pedir confirmação. As ações são as mesmas nos dois modos.
* Vocabulário alternativo conforme a tabela do README (por exemplo, "Kit menstrual reservado" vira "Reserva confirmada").
* O ícone `caixa` substitui o `absorvente`. O código de retirada fica oculto até a usuária tocar em **Mostrar código** e pode voltar a ser ocultado com **Ocultar código**.
* Ícones disponíveis em `Icons/` e `Icons/HerShield-reserva-36x36/`.

### 2.4 Área institucional (com login)

* Autenticação de administradores, com o painel protegido.
* Atualização de estoque, registro de reposições e condições dos banheiros.
* Validação de código e baixa de retirada.
* Moderação dos relatos antes de alterar informações públicas, como pede o catálogo.
* **Painel coletivo** (Recharts): retiradas concluídas sobre solicitações válidas, reservas expiradas, tentativas sem opção, pontos sem estoque, proporção de locais com recurso essencial ausente ou desconhecido, e barreiras por categoria. Mostrar sempre os denominadores e o selo "dados simulados".

### 2.5 Priorização

| Prioridade | Módulos |
| --- | --- |
| **P0** | Assistente (menu e conteúdo), catálogo e infraestrutura com filtros, reserva discreta, gestão de estoque transacional, painel coletivo, segurança e acessibilidade, modo discreto |
| **P1** | Mapa esquemático, leitura em voz alta, índice experimental de adequação (Higiene 25%, Privacidade 25%, Produtos 20%, Infraestrutura 20%, Acessibilidade 10%), exportação agregada |
| **P2** | Rede real de parceiros, rotas, previsão de demanda, validação com público e profissionais |
| **Fora do escopo** | Cadastro de usuárias, dados clínicos, histórico menstrual, GPS, diagnóstico, triagem automatizada, pagamentos, integração com o SUS, garantia de segurança dos locais |

---

## 3. Arquitetura

| Camada | Tecnologia |
| --- | --- |
| Front-end | React, TypeScript, Vite, Tailwind CSS, Recharts |
| Back-end | PHP com API REST, validação no servidor, autorização, consultas parametrizadas (PDO) |
| Banco | MySQL |
| Hospedagem | Build estático e API PHP na HostGator, com HTTPS (confirmar versões de PHP e MySQL no plano) |
| Testes | Vitest (front), testes de API e de concorrência (PHPUnit ou scripts) |
| Versionamento | GitHub público, **sem credenciais** no repositório (`.env` fora do Git) |

### 3.1 Modelo de dados sugerido

```
pontos_apoio        (id, nome, bairro, cidade, possui_banheiro, atualizado_em)
horarios            (ponto_id, dias ENUM('segunda_a_sexta','sabado','domingo'), abre TIME, fecha TIME)  -- sem linha = fechado no dia
recursos            (id, nome, descricao)                         -- 7 itens do catálogo
ponto_recurso       (ponto_id, recurso_id, status ENUM('disponivel','indisponivel','nao_informado'), atualizado_em)
estoque             (ponto_id, saldo_fisico, versao)              -- disponível = físico − reservas ativas
reservas            (id, ponto_id, codigo_hash, status ENUM('ativa','retirada','cancelada','expirada'), criada_em, expira_em, finalizada_em)
movimentacoes       (id, ponto_id, tipo ENUM('reposicao','retirada','ajuste'), quantidade, admin_id, criada_em)
categorias_barreira (id, nome, descricao)                         -- 8 categorias
relatos             (id, ponto_id, criado_em, descricao VARCHAR(300) NULL, especificar_outros NULL, status_moderacao)
relato_categoria    (relato_id, categoria_id)
eventos             (id, tipo, ponto_id, criado_em)               -- busca sem opção, etc. (agregável)
administradores     (id, email, senha_hash, ponto_id NULL)
tentativas_codigo   (ip_hash, janela, contagem)                   -- rate limit
```

Os conteúdos de cuidados e sintomas podem continuar como **JSON estático** no front-end, porque são fixos e referenciados.

### 3.2 Endpoints

| Método | Rota | Acesso |
| --- | --- | --- |
| GET | `/api/pontos` (lista completa, sem parâmetros de busca; o front filtra localmente, decisão nº 12) | público |
| GET | `/api/pontos/{id}` | público |
| POST | `/api/reservas` → `{codigo, expira_em}` | público, com rate limit |
| POST | `/api/reservas/cancelamento` (corpo JSON `{ "codigo": "482913" }`) | público, com rate limit |
| POST | `/api/relatos` | público, com rate limit |
| POST | `/api/tentativas-sem-opcao` (contagem D16: grava só o tipo do evento, sem texto nem bairro) | público, com rate limit (`acao = 'evento'`) |
| POST | `/api/admin/login` | público |
| POST | `/api/admin/retiradas` (valida o código e dá baixa) | admin |
| POST | `/api/admin/reposicoes` | admin |
| PATCH | `/api/admin/pontos/{id}/recursos` | admin |
| GET | `/api/admin/indicadores` | admin |
| PATCH | `/api/admin/relatos/{id}` | admin |

### 3.3 Regras críticas do estoque (invariantes)

1. `disponivel = saldo_fisico − reservas_ativas`, que nunca pode ser menor que 0.
2. Uma reserva só é criada se `disponivel > 0`, usando `SELECT … FOR UPDATE` ou update condicional dentro da transação.
3. A retirada reduz o saldo físico e encerra a reserva **na mesma transação**.
4. Bloquear retirada duplicada e disputa pelo último kit. Rejeitar código vencido, inválido ou já usado.
5. A expiração libera a reserva (calculada na leitura ou por rotina agendada no cron da HostGator).

**Metas de teste:** zero saldo negativo e zero retirada duplicada.

### 3.4 Privacidade e segurança

* Nunca pedir nome, CPF, telefone, e-mail, localização real, ciclo ou histórico de saúde.
* Gerar códigos com `random_bytes`, guardar com hash, limitar tentativas e nunca registrar códigos em log.
* Nenhum código de retirada, termo de busca ou dado da usuária vai em URL ou query string. Na hospedagem compartilhada, os logs do servidor (access log) não são configuráveis e gravariam esses valores. Use o corpo da requisição.
* HTTPS, validação no servidor, CORS restrito, sessões seguras no painel, retenção limitada.
* Mostrar avisos de limite: conteúdo educativo, não substitui profissional, SAMU 192, códigos válidos apenas na demonstração e sem vínculo com o Meu SUS Digital. Não prometer anonimato absoluto.

### 3.5 Acessibilidade

Navegação por teclado, foco visível, botões grandes, contraste AA, `aria-label` em ícones, linguagem simples e layout responsivo com prioridade para celular. A retirada sem celular deve continuar possível numa implantação real.

---

## 4. Agentes necessários

Os agentes abaixo devem ser criados como subagentes do Claude Code em `.claude/agents/<nome>.md`. Cada um tem responsabilidade, arquivos e critério de pronto bem definidos.

| # | Agente | Responsabilidade | Entradas | Saídas / pronto quando |
| --- | --- | --- | --- | --- |
| 1 | **orquestrador-produto** | Guarda o escopo: cobra P0 antes de P1 e barra itens fora do escopo, quebra tarefas, aciona os outros agentes e acompanha o cronograma | README, briefing, este documento | Backlog por dia; nenhuma feature fora do escopo entra |
| 2 | **arquiteto-dados** | Schema MySQL, migrations, seed gerado do `catalogo_hershield.json`, índices e invariantes | catálogo, seção 3.1 | `database/schema.sql` e `database/seed.sql` importam sem erro; o resumo do seed confere com `resumo` do catálogo (10 pontos, 95 kits) |
| 3 | **backend-php** | API REST, transações de estoque e reserva, autenticação do painel, rate limit, PDO parametrizado | schema, seção 3.2 a 3.4 | Todos os endpoints respondem; os testes de concorrência passam |
| 4 | **frontend-react** | App React/TS/Vite/Tailwind: telas públicas, fluxo de reserva, painel com Recharts, integração com a API | ícones, conteúdos, API | Jornada ponta a ponta funcionando no navegador |
| 5 | **design-acessibilidade** | Design system (cores da marca `#411942`, `#57134F`, `#B92C59`, `#CA3C6D`), componentes, modo discreto, revisão WCAG AA | logos, `Icons/`, tabela do modo discreto | Checklist de acessibilidade aprovado; o modo discreto cobre todos os textos e ícones explícitos |
| 6 | **curador-conteudo-saude** | Transforma o catálogo em cartões; verifica fontes oficiais, avisos e linguagem simples; **não gera instruções médicas novas** | `orientacoes_sobre_cuidados`, `sintomas` | Todo cartão tem fonte; avisos de limite e SAMU presentes; nada diagnóstico |
| 7 | **seguranca-privacidade** | Revisa LGPD e dados mínimos, segredos fora do Git, hashing, logs, autenticação, injeção e XSS | código do back e do front | `/security-review` sem achados críticos; nenhum dado pessoal coletado |
| 8 | **qa-testes** | Vitest, testes de API, concorrência pelo último kit, código duplicado ou vencido, estoque vazio, recurso desconhecido, acesso indevido, teclado | critérios do briefing (seção 7) | Suíte verde; metas "zero saldo negativo / zero retirada duplicada" demonstradas |
| 9 | **devops-hostgator** | Build, `.htaccess` (SPA e API), deploy por FTP/Git, variáveis de ambiente, HTTPS, cron de expiração | build e API | URL pública funcionando com HTTPS |
| 10 | **documentacao-entrega** | README final, descrição (problema, solução, relevância, tecnologias), checklist de submissão por e-mail | tudo | E-mail de entrega pronto para a usuária enviar até 21/12, 23h59 |

**Agentes nativos que apoiam o trabalho:**

* `Plan`: planejar a arquitetura antes do código (arquiteto-dados e backend-php).
* `Explore`: localizar código e convenções conforme o repositório cresce.
* `general-purpose`: tarefas avulsas e pesquisa.
* `web-fetch`: conferir as URLs das fontes oficiais do catálogo (curador-conteudo-saude).

### 4.1 Fluxo entre agentes

```
orquestrador-produto
 ├─► arquiteto-dados ──► backend-php ──┐
 ├─► design-acessibilidade ──► frontend-react ──┤
 ├─► curador-conteudo-saude ──► frontend-react  │
 │                                              ▼
 │                       qa-testes ◄── seguranca-privacidade
 │                           ▼
 └─────────────► devops-hostgator ──► documentacao-entrega
```

---

## 5. Skills necessárias

### 5.1 Skills já disponíveis no ambiente

| Skill | Uso no projeto | Agente principal |
| --- | --- | --- |
| `init` | Criar o `CLAUDE.md` com stack, comandos e regras de privacidade | orquestrador-produto |
| `pdf` | Reler o briefing em PDF quando necessário | orquestrador-produto |
| `dataviz` | Gráficos do painel coletivo (Recharts), cards de KPI e paleta acessível | frontend-react / design-acessibilidade |
| `run` | Subir o app e conferir a jornada real | frontend-react / qa-testes |
| `claude-in-chrome` | Testar telas, teclado e modo discreto no navegador real | qa-testes / design-acessibilidade |
| `code-review` | Revisão de correção antes de cada merge | qa-testes |
| `security-review` | Revisão de segurança das mudanças (reserva, painel, relatos) | seguranca-privacidade |
| `simplify` | Limpeza e reuso de código ao fim de cada dia | todos |
| `humanizer` | Revisar textos do README, da descrição de entrega e dos cartões | documentacao-entrega / curador-conteudo-saude |
| `skill-creator` | Criar as skills do projeto listadas em 5.2 | orquestrador-produto |
| `fewer-permission-prompts` | Reduzir prompts de permissão em comandos recorrentes (npm, php, mysql) | orquestrador-produto |

### 5.2 Skills do projeto a criar (`.claude/skills/`)

| Skill | Conteúdo | Usada por |
| --- | --- | --- |
| **regras-estoque** | As 5 invariantes da seção 3.3, padrões SQL transacionais e casos de teste obrigatórios | backend-php, qa-testes |
| **catalogo-para-banco** | Como converter `catalogo_hershield.json` em seed (mapear `true/false/null` para `disponivel/indisponivel/nao_informado`, `kits_absorventes` para `saldo_fisico`, `horario_funcionamento` para a tabela `horarios`) e validar contra `resumo` | arquiteto-dados |
| **modo-discreto** | Tabela de vocabulário normal/discreto, troca de ícones (`absorvente` → `caixa`, `olho-riscado` / `olho-normal`), regra "o botão mostra a ação", ocultar e mostrar código | frontend-react, design-acessibilidade |
| **conteudo-saude-seguro** | Checklist: fonte oficial obrigatória, aviso "não substitui profissional", SAMU 192, sem diagnóstico ou triagem, linguagem simples, nada de geração automática | curador-conteudo-saude |
| **privacidade-dados-minimos** | Lista de dados proibidos, regras de log, hash de código, rate limit, `.env` fora do Git | seguranca-privacidade, backend-php |
| **acessibilidade-checklist** | WCAG AA: teclado, foco, contraste, `aria-label`, tamanho de toque, leitura em voz alta (P1) | design-acessibilidade, qa-testes |
| **deploy-hostgator** | Passo a passo de build, upload, `.htaccess`, configuração do banco, HTTPS e cron | devops-hostgator |
| **checklist-entrega** | E-mail para `comunidade.techgirls@gmail.com`, assunto "Entrega Hackathon Tech Girls — Seu Nome Completo", itens obrigatórios, links da HostGator e do GitHub | documentacao-entrega |

---

## 6. Cronograma com agentes

| Data | Marco | Agentes |
| --- | --- | --- |
| **17/12** | Design system, repositório, teste da HostGator, catálogo e schema/seed | orquestrador, arquiteto-dados, design-acessibilidade, devops-hostgator |
| **18/12** | Assistente (menu), conteúdos educativos, filtros, API de pontos e estoque | frontend-react, curador-conteudo-saude, backend-php |
| **19/12** | Reserva, retirada, painel institucional, integração ponta a ponta | backend-php, frontend-react |
| **20/12** | Testes, indicadores, acessibilidade, segurança, correções e deploy | qa-testes, seguranca-privacidade, design-acessibilidade, devops-hostgator |
| **21/12** | Revisão final, README, descrição e envio até 23h59 | documentacao-entrega, orquestrador |

---

## 7. Critérios de validação (demo para o tech lead)

- [ ] Duas reservas simultâneas pelo último kit: só uma é aceita.
- [ ] Código duplicado, vencido ou inválido é rejeitado; o código não pode ser usado duas vezes.
- [ ] Estoque vazio leva a sugestão de outro ponto ou ao canal de apoio, e a barreira é contada.
- [ ] Recurso "não informado" aparece diferente de "indisponível".
- [ ] Rotas do painel recusam acesso sem login.
- [ ] Jornada completa navegável só com o teclado.
- [ ] Modo discreto troca todos os termos e ícones sem recarregar a página.
- [ ] Todo conteúdo educativo mostra a fonte e o aviso de limite.
- [ ] Painel mostra os denominadores e o selo "dados simulados".
- [ ] Nenhum dado pessoal coletado e nenhum segredo no repositório.

---

## 8. Decisões sobre divergências entre os documentos

As divergências 1 a 11 foram decididas em 17/12/2026; a 12, em 18/12/2026.

| # | Divergência | Decisão |
| --- | --- | --- |
| 1 | O PDF chama o produto de **Âmparo**; README e catálogo usam **HerShield** | O produto se chama **HerShield** em toda a interface, no código e na entrega |
| 2 | Relatos: o PDF diz "sem relato livre", mas o catálogo prevê `descricao` opcional de até 300 caracteres | **Vale o catálogo**: descrição opcional de até 300 caracteres, com aviso para não incluir dados pessoais e moderação antes de alterar informações públicas |
| 3 | O catálogo não trazia **horário de funcionamento**, usado pela recomendação e pela categoria "Estabelecimento fechado" | Horários fictícios incluídos no catálogo v1.2 (`horario_funcionamento` em cada ponto; `null` = fechado no dia; 00:00–23:59 = 24 horas) |
| 4 | Os ícones citados pelo catálogo (`lixeira`, `gota`, `colica`, `fluxo`, `humor` etc.) não existem em `Icons/` | Serão criados conforme a necessidade, durante o desenvolvimento das telas |
| 5 | O PDF foca em **estudantes numa instituição fictícia**; o catálogo traz **UBS, farmácias e escolas** numa cidade | O público é **qualquer mulher**, sem foco em estudantes. A rede de pontos é a do catálogo |
| 6 | GPS está fora do escopo no PDF, mas existe o ícone `minha-localizacao` e o README fala em "dispensar a localização" | **GPS fora do escopo.** O app não pede a localização do dispositivo; a busca é manual por cidade ou bairro, com proximidade simulada. O ícone `minha-localizacao` não é usado no MVP |
| 7 | O cartão de cuidados 10, "Como monitorar seu ciclo menstrual", pode chocar com "sem acompanhar o ciclo" | Manter como conteúdo educativo, **sem** nenhuma função de registro de ciclo no app |
| 8 | O catálogo tem só `kits_absorventes`; o PDF exige saldo físico, reservado e disponível | Seed define `saldo_fisico = kits_absorventes`; reservas começam vazias |
| 9 | Índice de adequação usa "limpeza informada" e "cabine", que não estão entre os 7 recursos do catálogo | No P1, calcular só com os recursos existentes e marcar a avaliação como incompleta |
| 10 | O catálogo não dava nome à cidade dos pontos de apoio, e o ponto 06 usava o nome de uma instituição real ("IFSP") | Catálogo v1.3 com **3 cidades fictícias**: Porto Lilás (pontos 01, 03 e 10 no Centro; 04 em Vila Nova), Serra Violeta (02 Jardim América, 05 Tinga, 06 Indaiá, 09 Aruan) e Lagoa Magenta (07 Poiares, 08 Martim). A cidade fica só nos dados e na busca; o cartão de "Encontrar kit" mostra só o bairro. `resumo.bairros` conta pares (cidade, bairro) e continua 8; novo `resumo.cidades = 3`. O ponto 06 passa a se chamar "Instituto Federal". Os bairros são mantidos, mesmo coincidindo com bairros reais, porque as cidades são inventadas |
| 11 | O endpoint `DELETE /api/reservas/{codigo}` punha o código de retirada na URL, que fica no access log da HostGator (não configurável) | Decidido em 17/12 (revisão de segurança, achado A1): cancelamento por `POST /api/reservas/cancelamento` com o código no corpo JSON (`{ "codigo": "482913" }`), por causa do access log |
| 12 | O endpoint `GET /api/pontos?bairro=&necessidade=&recursos=` punha o bairro e os filtros da busca na query string, o que a §3.4 proíbe (o access log da HostGator grava a URL inteira, com IP e horário, e não é configurável) | Decidido em 18/12 (revisão de segurança): `GET /api/pontos` não recebe termo de busca nem bairro. A API devolve a lista completa dos pontos (são 10) e o front filtra localmente por cidade, bairro, necessidade e recursos, como já faz |

---

## 9. Referências

1. OMS (2022). *WHO statement on menstrual health and rights.*
2. UNICEF (2026). *Garantir dignidade menstrual vai além do acesso a absorventes* (PeNSE 2024).
3. UNICEF/UNFPA (2021). *Pobreza menstrual no Brasil.*
4. Ministério da Saúde. *Dignidade Menstrual.*
5. Fontes por cartão: ver o campo `fontes` em `catalogo_hershield.json`.
