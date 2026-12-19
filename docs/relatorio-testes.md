# Relatório de testes do HerShield

**Data:** 18/12/2026 (QA final antes do commit) · **Responsável:** qa-testes · **Escopo:** front-end ligado à API (`VITE_FONTE_DADOS=api`), API PHP (`api/`), banco MySQL local (`hershield`). Telas: Início (com "Ver minha reserva"), `/kits`, `/pontos/:id`, `/reserva`, `/cuidados`, `/cuidados/:id`, `/saude`, `/saude/:id`, `/relatar`.

**Veredito:** front, banco e API verdes. As metas **zero saldo negativo** e **zero retirada duplicada** foram demonstradas no banco e pela API, com conexões e requisições paralelas reais. Achados abertos na seção 5.

---

## 0. QA rápido de 19/12 (painel `/equipe` e atualização sem recarregar)

| Item | Resultado |
| --- | --- |
| `npm run typecheck` | OK |
| `npm test` (4 execuções) | 23 arquivos, **365 passaram + 1 falha esperada** (Q1) em 3 delas. Na 1ª, `Reserva.test.tsx > ponto aberto: cria a reserva, abre /reserva e mostra o layout` falhou uma vez e passou sozinho e nas outras 3 execuções da suíte: instabilidade sob carga (Q2) |
| `npm run build` | OK |
| `HERSHIELD_TESTES=1 C:/xampp/php/php.exe api/tests/run.php` (portas 8000 a 8010 livres) | **452/452**, exit 0 |
| Jornada a 402 px, só teclado, API real (`scratchpad/pw/qa-painel.mjs`) | **Passou.** Reserva em `/pontos/07` → Início mostra "Ver minha reserva" → `/reserva`. Uma 2ª aba no detalhe do ponto, sem recarregar, passou de 16 para 15 kits em 60 s (`useAtualizarPontos`, 60 s). Login em `/equipe` com admin temporário (`criar-admin.php`, admin geral), "Confirmar retirada" → "Retirada confirmada"; o mesmo código de novo → "Este kit já foi retirado". A tela `/reserva` da usuária mostrou "Kit retirado!" em 20 s (`useVerificarReserva`, 30 s), e o Início não mostra mais "Ver minha reserva" |
| axe no painel | Login, Retirada (antes e depois de confirmar), Estoque, Banheiro, Relatos, Indicadores, e `/reserva` com "Kit retirado!": **zero violações** |
| Critério 9 | **Passou**: Indicadores mostram o selo "dados simulados" e os denominadores |
| Banco depois | Desfeito: reservas 21 a 24, movimentações 25 a 27, admin 10, 14 linhas novas de `tentativas_codigo` e os 4 arquivos de sessão do admin temporário apagados; `estoque` do ponto 7 voltou a 18 (versão 2); AUTO_INCREMENT restaurado. Conferido: 0 reservas ativas, 0 saldo negativo, 1 admin, 3 movimentações, 1 relato (anterior) |

Notas: no Início, a reserva é conferida só ao abrir a tela e quando a aba volta a ficar visível, sem intervalo (decisão de código: `useVerificarReserva(false)`). Com o Início aberto e visível, "Ver minha reserva" continua até a usuária navegar ou trocar de aba; na `/reserva` atualiza em até 30 s. Os erros 401 (antes do login) e 409 (2ª retirada) no console do painel são esperados.

---

## 1. Suíte automática (QA final, 18/12, noite)

| Comando | Resultado |
| --- | --- |
| `npm run typecheck` (em `frontend/`) | OK (exit 0) |
| `npm test`, execução 1 | 21 arquivos, **330 passaram + 1 falha esperada** (`it.fails`, Q1), 41,9 s |
| `npm test`, execução 2 | igual |
| `npm run build` | OK; JS principal de 350 kB (107 kB gzip) |
| `npm audit` | 0 vulnerabilidades |
| `HERSHIELD_TESTES=1 C:/xampp/php/php.exe api/tests/run.php` (raiz) | **428/428** (3ª execução; ver abaixo) |
| `node database/tests/concorrencia.mjs` (raiz) | **30/30** conferências verdes, 41,8 s |

API: as portas 8000 a 8010 estavam livres. As duas primeiras execuções deram **427/428**; a terceira, às 00:26:48 UTC, depois do vencimento da reserva manual, deu **428/428 (exit 0)**. A única falha foi `GET /api/pontos (antes dos pontos de teste): 95 kits disponíveis (esperado 95, obtido 94)`. A causa é do ambiente, não do código: havia uma reserva **ativa** no banco (id 5, ponto 7, criada às 23:56 UTC, antes deste QA, por uma sessão manual em `localhost:5173`), e o teste supõe banco sem reservas ativas. Ver o achado O3.

## 2. Critérios da §7

| # | Critério | Resultado | Evidência |
| --- | --- | --- | --- |
| 1 | Duas reservas simultâneas pelo último kit: só uma é aceita | **Passou** | API: caso 1, 20 requisições em paralelo em 10 servidores `php -S`, várias rodadas: exatamente 1 reserva criada, 19 `sem_estoque`, disponível 0. Banco: `concorrencia.mjs` (20 sessões `mysql` simultâneas × 5 rodadas; o controle sem `FOR UPDATE` vende o último kit várias vezes, o que prova que o teste detecta a corrida) |
| 2 | Código duplicado, vencido, inválido ou já usado é rejeitado; 2ª retirada falha | **Passou** | API: caso 2 (mesmo código em 10 balcões ao mesmo tempo: 1 retirada, saldo cai 1, 1 movimentação −1), caso 3, casos 4 e 10 (vencido, antes e depois do cron), caso 5 (`12345`, `abcdef`, `1234567`), caso 9 (colisão: 503 após 3 tentativas), mesmo código cancelado por 10 requisições em paralelo. Banco: casos 2, 3, 3b, 4, 5, 9 |
| 3 | Estoque vazio leva a outro ponto ou ao canal de apoio, e a barreira é contada | **Passou** | API caso 6: cada recusa grava `reserva_sem_estoque` (19 eventos por rodada); `POST /api/tentativas-sem-opcao` (D16) com rate limit. Front: `busca.test.ts`, `EncontrarKit.test.tsx`, `AvisoSemOpcao`. Expirar e cancelar devolvem o kit (casos 4, 7, 10 e 14; na jornada, "O kit voltou para o ponto") |
| 4 | "Não informado" diferente de "indisponível" e nunca conta como disponível | **Passou** | `DetalhePonto.test.tsx`, `statusRecurso(null)`, seed `nao_informado`; `kitsDisponiveis: null` nunca vira número |
| 5 | `/api/admin/*` sem login responde 401 ou 403 | **Passou** | API: "toda rota /api/admin/* sem sessão → 401"; na jornada, `GET /api/admin/relatos` pelo proxy do Vite = 401 |
| 6 | Jornada completa só com o teclado | **Passou** (402 px, os dois modos) | Seção 1.2: Início → `/kits` → detalhe → "Reservar 1 kit" → Início → "Ver minha reserva" → código → "Cancelar reserva" → confirmação → `/cuidados/01` → `/saude/01` → `/relatar` (ponto pela lista da seta, categoria, descrição, "Enviar relato" = 201). Tudo por Tab/Enter/Espaço/setas, sem clique |
| 7 | Modo discreto troca termos e ícones sem recarregar; código oculto até "Mostrar código" | **Passou** | Playwright: troca pelo teclado, foco fica no botão ("Modo normal"); código `••• •••` até "Mostrar código", que vira "Ocultar código"; nenhum termo explícito em texto, `alt`, `aria-label`, `title` ou `document.title` nas telas de fluxo. Vitest: `varredura.test.tsx`. Ver achado A5 (nomes das fontes em `/cuidados/01`) |
| 8 | Todo cartão de conteúdo tem fonte e aviso de limite | **Passou** | `/cuidados/01` e `/saude/01` no navegador mostram fonte, "não substitui" e SAMU 192; `Artigo.test.tsx` e `Sintomas.test.tsx` cobrem os 20 cartões |
| 9 | Painel mostra denominadores e o selo "dados simulados" | **Parcial** | API: `dados_simulados = true`, todo indicador com `valor` tem `de`, "<5" com denominador. **Não há tela de painel no front** |
| 10 | Nenhum dado pessoal coletado e nenhum segredo no repositório | **Passou** | `privacidade.test.tsx`; nenhum código em URL na jornada (conferido em todas as requisições); "Nenhum código nem IP em log" (API); peppers do teste só no ambiente do processo |
| — | Rate limit de reservas, relatos e tentativas de código | **Passou** | API: caso 15 (3ª reserva criada do mesmo IP → 429; 8 em paralelo → exatamente 2; 11ª tentativa → 429), cancelamento, `validacao` (por IP e por admin), relatos, login, `evento` |

### 1.1 Metas no banco depois de tudo

Depois do `concorrencia.mjs`, da suíte da API e da jornada: `estoque.saldo_fisico < 0` = **0**; `reserva_id` repetido em `movimentacoes` = **0**; as 2 reservas da jornada (ids 6 e 7) estão `cancelada`; os 2 relatos da jornada (ids 4 e 5) foram apagados com o `hershield_app` (option file temporário, já apagado). Ficaram só dados anteriores a este QA, que não foram tocados: a reserva 5 (venceu às 00:26 UTC; reservas ativas agora = 0) e o relato 3 (pendente).

### 1.2 Jornada real no navegador (Playwright + Edge headless, 402 × 874, só teclado, API real)

API em `127.0.0.1:8000` com peppers aleatórios só no ambiente do processo (`.env` intocado); Vite em `localhost:5180` (`--bypass-lock`, a 5173 da sessão manual não foi tocada). Script: `scratchpad/pw/qa-final.mjs`. Os dois servidores foram parados no fim.

- **axe-core** (wcag2a/aa, wcag21a/aa, best-practice) em Início, Início com reserva, `/kits`, detalhe, `/reserva`, diálogo de cancelar, `/cuidados/01`, `/saude/01`, `/relatar` e `/relatar` depois do envio, nos dois modos: **zero violações**, exceto `scrollable-region-focusable` (serious) na lista aberta do seletor de ponto (A4).
- Console sem erros nos dois modos.
- O "pontinho azul" do campo opcional de relato não apareceu: a `textarea` focada tem `outline` sólido `#411942` e cursor `#21021E`.

## 3. Histórico: jornada por teclado, axe e layout com a reserva simulada (17/12 10h, relógio fixo)

Script (fora do projeto): `C:\Users\maria\AppData\Local\Temp\claude\s\441816486611\scratchpad\pw\qa-jornada.mjs <largura>`, com axe-core 4 injetado a partir do scratchpad. Regras: wcag2a/aa, wcag21a/aa, wcag22aa e best-practice.

A jornada foi feita só com Tab, Shift+Tab, Enter e Esc: Início → modo discreto → `/kits` → busca "Centro" → Esc limpa → sem resultado → "Ver detalhes: UBS Central" → "Escolher este ponto" → Voltar (a busca continua "Centro") → logo → Início ("Trocar ponto de apoio") → item 1 → `/reserva` (código oculto) → Mostrar/Ocultar → modo normal (D32: o código continua oculto, o título vira "Kit reservado!") → Mostrar → modo discreto (oculta de novo) → Cancelar reserva (diálogo: foco em "Não", Tab preso, Esc devolve o foco) → "Sim, cancelar" → "Reserva cancelada" com foco no h1 → Ir para o início → nova reserva → 25 min (anúncio "Faltam 5 minutos") → 30 min ("Reserva expirada", foco no h1, "Reservar de novo") → recarregar ("Nenhuma reserva aberta").

| Verificação | 402 px | 320 px |
| --- | --- | --- |
| Ordem de Tab da Home (9 itens, seção 4 do `home.md`) | OK | OK |
| Foco visível (anel de 3 px `#411942` afastado 2 px; campo de busca com a exceção aceita) | OK em todos | OK em todos |
| Foco escondido atrás do cabeçalho fixo (`elementFromPoint` no elemento focado, inclusive voltando do fim da página com Shift+Tab) | nenhum caso | nenhum caso |
| Páginas abrem no topo (`scrollY = 0`) com foco no `<h1>` | OK | OK |
| Troca de modo sem reload, sem `aria-pressed`, anúncio D5, foco fica no botão | OK | OK |
| axe, 26 telas e estados nos dois modos | **0 violações** | **0 violações** |
| Rolagem horizontal | nenhuma | nenhuma |
| Erros de console e requisições externas | nenhum | nenhum |

Os estados que passaram pelo axe: Início (normal, discreto, com ponto escolhido); `/kits` (vazio, com resultados, sem resultado); detalhe aberto, fechado (09), sem kits (03), não informado (10), sem banheiro (04) e inexistente (99); reserva com código oculto e visível nos dois modos, com o diálogo aberto, cancelada, expirada, vazia e criada pelo "Reservar 1 kit".

Também conferido à parte (`qa-extra*.mjs`): pino `#B92C59`; borda do botão de baixo `#C58AD9` (exceção D7); borda do campo `#A65BC0`; item do menu roxo `#7B209C` no foco por teclado; "Limpar escolha" anuncia "Escolha de ponto removida." e leva o foco a "Escolher ponto de apoio"; `hershield.ponto` inválido é descartado; nenhum anúncio ao abrir `/kits`; virada 18h59 → 19h na UBS Central (ver A3). A 640 px (1280 px com zoom de 200%) não há rolagem horizontal em nenhuma tela.

### Zoom de 200% num celular de 402 px (viewport de 201 px)

| Tela | Rolagem horizontal | Causa |
| --- | --- | --- |
| Início | 56 px | setas de 32 px dos itens do menu |
| `/kits` com resultados | 13 px | selos "15 kits disponíveis" e "Aberto agora · fecha às 22h30" (`whitespace-nowrap`) |
| Detalhe (01, 04, 09, 10) | 56 px | selo "N kits disponíveis" do cartão do produto |
| Detalhe 03 | 32 px | idem |
| Reserva (discreto) | 6 px | não reproduzido no modo normal |

A WCAG 1.4.10 mede o reflow a 320 px CSS, e lá não há rolagem. Por isso o caso não é uma falha AA, mas descumpre o item "zoom de 200%" dos checklists quando a base é um celular de 402 px.

## 4. Histórico: teste de concorrência no banco (`database/tests/concorrencia.mjs`)

Usa só Node 22 e o cliente `mysql`, sem dependência nova. Cada sessão concorrente é um processo `mysql` com conexão própria e começa numa barreira de tempo (`DO SLEEP` até o mesmo instante). Um `SLEEP` dentro da seção crítica alarga a janela da corrida. A credencial vem do `.env` e vai para um `--defaults-extra-file` temporário, apagado no fim; nada é impresso.

O `hershield_app` local não tem permissão para criar `hershield_test`, por isso o script cria um ponto temporário ("QA concorrência (temporário)") no banco `hershield`, trabalha só nele e, no fim, mesmo com erro, apaga tudo e devolve o `AUTO_INCREMENT` de `pontos_apoio`, `reservas` e `movimentacoes`. Depois de cada execução: 10 pontos, 95 kits, 0 reservas, 0 movimentações e AUTO_INCREMENT em 11/1/1.

Saída da execução padrão:

```
servidor: 8.4.13 / REPEATABLE-READ
[1] Último kit: 20 sessões simultâneas, 5 rodadas (com FOR UPDATE)
PASSOU  rodada 1..5: exatamente 1 reserva criada, 19 recusadas, disponível 0  (criadas=1 erros=0 ativas=1 disponivel=0 saldo=1)
[controle] Mesma corrida SEM FOR UPDATE
PASSOU  controle sem lock: o teste detecta a corrida (mais de 1 reserva)  (criadas=20)
[2] Mesmo código validado por 2 balcões ao mesmo tempo, 5 rodadas
PASSOU  rodada 1..5: 1 retirada, saldo 1→0, 1 movimentação  (retiradas_aceitas=1 saldo=0 movimentacoes=1)
[3-10] Casos sequenciais
PASSOU  3: código já retirado é rejeitado na 2ª vez; estoque cai só 1
PASSOU  3b: UNIQUE(reserva_id) barra a 2ª movimentação (erro 1062)
PASSOU  10: reserva vencida e não varrida não conta como ativa na view
PASSOU  4: código vencido é rejeitado; estoque intacto
PASSOU  4: cron marca "expirada" com finalizada_em = expira_em
PASSOU  10: com só uma reserva vencida, a nova reserva do último kit é aceita
PASSOU  5: código inexistente é rejeitado
PASSOU  6: estoque zerado nega a reserva; disponível 0
PASSOU  7: cancelar devolve o kit (disponível 0→1) e o código não retira mais
PASSOU  9: código duplicado (mesmo hash) é rejeitado pelo banco (1062)
PASSOU  saldo nunca negativo: baixa com saldo 0 vira erro (UNSIGNED + modo estrito)  (ERROR 1690)
[11] Conferências globais (todas devem dar 0)
PASSOU  saldo negativo / finalizada sem finalizada_em / ativa com finalizada_em /
        retirada sem 1 movimentação / sinal errado / retirada duplicada / ativas acima do saldo = 0
PASSOU  limpeza: ponto de teste e dados apagados
30 de 30 conferências passaram em 37.9 s.  RESULTADO: VERDE
```

Com `--rodadas 10 --paralelo 30`: 40/40, e o controle sem lock criou 30 reservas.

O que este teste **não** cobre, porque depende da API: rate limit (casos 5 e 15), teto de 50% por ponto (12), peppers (13), rota de cancelamento (14), retenção (16), ajuste negativo (8) e a colisão com 3 tentativas (9, que no banco só é coberta pelo `UNIQUE`). O SQL das sessões reproduz o padrão da skill `regras-estoque`; quando a API existir, o mesmo teste precisa ser refeito via HTTP.

## 5. Achados

| Id | Severidade | Achado | Arquivo | Quem corrige |
| --- | --- | --- | --- | --- |
| A1 | Moderada (não é falha AA) | Rolagem horizontal a 201 px (zoom de 200% em celular de 402 px): 56 px na Home e no detalhe, 13 px em `/kits` (seção 3) | `src/components/ItemMenu.tsx`, `src/components/CartaoPonto.tsx` / `BadgeStatus.tsx`, `src/components/ponto/CartaoProduto.tsx` | frontend-react |
| A2 | Baixa | "Pular para o conteúdo" tem 20 px de altura, abaixo da meta de 44 px do projeto. Pela WCAG 2.5.8 (24 px) passa pela exceção de espaçamento | `src/components/Layout.tsx` | frontend-react |
| A3 | Baixa | "Aberto/Fechado agora" atualiza por `setInterval` de 60 s contado da abertura da tela, sem alinhar ao minuto. Na UBS Central aberta às 18:58:30, o botão "Reservar 1 kit" ainda aparecia às 19:00:17 e sumiu às 19:00:35, com o anúncio. O toque nesse intervalo é seguro, porque `useIrParaReserva` recalcula `podeReservar` | `src/pages/kits/useAgora.ts` | frontend-react |
| Q1 | Baixa | Dois `cancelar()` no mesmo tique chamam o serviço duas vezes (o `estadoRef` só muda no próximo render). Com a API, isso vira um 2º `POST /api/reservas/cancelamento`, que recebe 404 neutro, sem efeito no estoque. Na UI só aparece com clique duplo muito rápido em "Sim, cancelar". Coberto por um `it.fails` | `src/reserva/ReservaProvider.tsx` | frontend-react |
| D1 | Baixa (doc) | O comentário de exemplo diz `cancelar: … del('/api/reservas', { codigo })`, mas a regra é `POST /api/reservas/cancelamento` com o código no corpo; não existe DELETE | `src/reserva/servicoReserva.ts` (comentário do topo) | Resolvido (comentário removido) |
| D2 | Baixa (doc) | `encontrar-kit.md` §1.3 e §13 e o 1º item do checklist de `detalhe-ponto.md` §13 ainda dizem que o item 1 com ponto escolhido leva a `/pontos/04`. A regra de 17/12 (e o app) leva a `/reserva` | `docs/telas/encontrar-kit.md`, `docs/telas/detalhe-ponto.md` | design-acessibilidade (ou frontend-react) |
| O1 | Info | `CODIGO_PEPPER` e `RATE_LIMIT_PEPPER` estão vazios no `.env` local. A API vai falhar fechada (500) até eles serem gerados | `.env` (não versionado) | Resolvido (peppers preenchidos no `.env` local) |
| O2 | Info | O `CLAUDE.md` ainda diz "no code yet" e não lista os comandos de build e teste | `CLAUDE.md` | Resolvido |
| A4 | Séria (axe `scrollable-region-focusable`) | Com a lista do seletor de ponto aberta em `/relatar`, o `<ul role="listbox">` rola e tem `tabIndex={-1}`. O padrão com `aria-activedescendant` funciona pelo teclado (as setas movem a opção e o foco fica na lista), então o impacto real é baixo, mas o axe acusa nos dois modos. Correção sugerida: `tabIndex={0}` na lista ou tirar a rolagem própria | `frontend/src/pages/relato/SeletorPonto.tsx` (linha 121) | frontend-react |
| A5 | Baixa (aceitável) | No modo discreto, `/cuidados/01` mostra os nomes oficiais das fontes, que contêm "Menstrual" e "Menstruation" (ex.: "Programa Dignidade Menstrual"). A skill `modo-discreto` permite o corpo dos cartões, que a usuária escolheu abrir; título, `h1` e `document.title` estão neutros. Fica para a curadoria decidir | conteúdo de `/cuidados/:id` | curador-conteudo-saude |
| O3 | Info (ambiente) | A suíte da API supõe banco sem reservas ativas: uma reserva manual aberta faz o 1º teste falhar (94 em vez de 95). Sugestão: o teste descontar as reservas ativas que já existiam, como faz com `tentativas_codigo` | `api/tests/run.php` | backend-php |
| Q2 | Baixa (instabilidade) | `Reserva.test.tsx > ponto aberto: cria a reserva, abre /reserva e mostra o layout` falhou 1 vez em 4 execuções da suíte completa (19/12) e passou isolado. Provável tempo esgotado sob carga | `frontend/src/pages/Reserva.test.tsx` | frontend-react |

A1 a A3 vêm do QA de 17/12 e não foram reconferidos nesta rodada.

### Passos para reproduzir

- **A1:** abra `http://localhost:5173/` numa janela de 201 px de largura (ou com zoom de 200% num celular de 402 px) e role na horizontal. Rode `node qa-overflow.mjs 201` no scratchpad para listar os elementos que passam da borda.
- **A2:** na Home, pressione Tab uma vez e meça o link "Pular para o conteúdo" (139 × 20 px).
- **A3:** com o relógio em quinta, 18:58:30, abra `/pontos/01` e espere: às 19:00:17 o botão ainda está na tela, e às 19:00:35 some.
- **Q1:** `npx vitest run src/reserva/ReservaProvider.test.tsx`. O teste "Q1" está marcado como `it.fails`; depois da correção, troque `it.fails` por `it`.
- **A4:** `/relatar`, Tab até o seletor de ponto, Enter (a lista abre com o foco), rode o axe: `scrollable-region-focusable` em `#…-lista`.
- **O3:** com uma reserva ativa no banco, rode `HERSHIELD_TESTES=1 C:/xampp/php/php.exe api/tests/run.php`: falha só o 1º teste de `GET /api/pontos`.

## 6. Checklists de aceite das telas

- **`home.md` §8:** todos os itens conferidos e OK. O pino e a borda D7 foram medidos. O item 1 segue a regra de 17/12 (`/reserva` com ponto escolhido, `/kits` sem ponto). Zoom de 200% a 201 px: ver A1.
- **`encontrar-kit.md` §13:** OK, exceto o 1º item, que está desatualizado na especificação (D2) e não é falha do app, e o zoom de 200% a 201 px (A1). Os anúncios saem só depois de uma ação. Os "Ver detalhes" têm nomes distintos.
- **`detalhe-ponto.md` §13:** OK, exceto o 1º item (D2), a virada de horário com até 60 s de atraso (A3) e o zoom de 200% (A1). D17, os estados 03/04/09/10/99 e "nenhum botão desabilitado" foram conferidos.
- **`reserva.md` §11:** todos os itens conferidos no navegador real e OK.

## 7. Arquivos criados por este trabalho

- `database/tests/concorrencia.mjs`: teste de concorrência e das invariantes no MySQL.
- `frontend/src/reserva/ReservaProvider.test.tsx`: 14 testes de invariantes da reserva simulada, inclusive o `it.fails` do Q1.
- `frontend/src/discreto/varredura.test.tsx`: 28 testes de varredura do modo discreto.
- `docs/relatorio-testes.md`: este relatório (QA final de 18/12 nas seções 1, 1.1, 1.2, 2 e 5).
- Fora do repositório: `C:/Users/maria/AppData/Local/Temp/claude/s/441816486611/scratchpad/pw/qa-final.mjs` (jornada por teclado + axe contra a API real).

## 8. Como rodar

```bash
cd frontend
npm run typecheck
npm test            # Vitest (331 casos, 1 falha esperada marcada com it.fails)
npm run build
npm audit

# da raiz; precisa do .env com DB_* e do cliente mysql (MYSQL_BIN, se não estiver no PATH)
node database/tests/concorrencia.mjs
node database/tests/concorrencia.mjs --rodadas 10 --paralelo 30

# API (da raiz; portas 8000 a 8010 livres; peppers gerados pelo próprio teste)
HERSHIELD_TESTES=1 C:/xampp/php/php.exe api/tests/run.php

# Jornada no navegador (scratchpad/pw, com API em 127.0.0.1:8000 e Vite em outra porta)
node qa-final.mjs http://localhost:5180
```
