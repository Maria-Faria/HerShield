# Relatório de testes do HerShield

**Data:** 18/12/2026 · **Responsável:** qa-testes · **Escopo:** front-end (Início, `/kits`, `/pontos/:id`, `/reserva`, com a reserva **simulada no navegador**) e banco MySQL local (`hershield`). A API PHP ainda não existe.

**Veredito:** a suíte está verde e as metas **zero saldo negativo** e **zero retirada duplicada** foram demonstradas no banco, com sessões concorrentes reais. Nada bloqueia o commit. Os critérios que dependem da API ficam pendentes.

---

## 1. Suíte automática

| Comando (em `frontend/`) | Resultado |
| --- | --- |
| `npm run typecheck` | OK (exit 0) |
| `npm test`, execução 1 | 17 arquivos, **209 passaram + 1 falha esperada** (`it.fails`, bug Q1), 30,2 s |
| `npm test`, execução 2 | igual, 30,1 s |
| `npm test`, execução 3 | igual, 32,3 s |
| `npm run build` | OK; JS de 314 kB (98 kB gzip), CSS de 24 kB |
| `npm audit` | 0 vulnerabilidades |

Antes dos testes novos, a linha de base era de 168 testes, também verdes 3 vezes seguidas. Nenhuma instabilidade apareceu.

Banco (da raiz): `node database/tests/concorrencia.mjs` deu **30/30** conferências verdes em 37,9 s. Com `--rodadas 10 --paralelo 30`, deu **40/40** em 76,6 s.

## 2. Critérios da §7

| # | Critério | Resultado | Evidência |
| --- | --- | --- | --- |
| 1 | Duas reservas simultâneas pelo último kit: só uma é aceita | **Passou** (banco e simulação) | Banco: 20 sessões `mysql` simultâneas × 5 rodadas e 30 × 10 rodadas. Todas as rodadas terminaram com exatamente 1 reserva e disponível 0. O controle **sem** `FOR UPDATE` vendeu o último kit 20 e 30 vezes, o que prova que o teste detecta a corrida. Simulação: `src/reserva/ReservaProvider.test.tsx`, com 10 toques simultâneos e um serviço lento: só 1 pedido chega ao serviço, 9 recebem a mesma reserva, disponível 0, repetido 20 vezes. A API não existe: o teste HTTP fica pendente |
| 2 | Código duplicado, vencido ou inválido é rejeitado; uso único | **Passou** no banco; API pendente | Casos 2, 3, 3b, 4, 5, 9 e 7 do script (ver seção 4). No navegador o código é gerado com `crypto.getRandomValues` e não há validação de código fora da API |
| 3 | Estoque vazio leva a outro ponto ou ao canal de apoio, e a barreira é contada | **Parcial** | Sugestão de outro ponto e canal de apoio: `busca.test.ts` (`sem-kits-na-busca`), `EncontrarKit.test.tsx`, `AvisoSemOpcao`. `/pontos/03` (0 kits) não oferece reserva: aviso em texto + ícone, sem botão desabilitado (Playwright). No banco, o caso 6 nega a reserva. **A contagem da barreira** (`reserva_sem_estoque` / `POST /api/tentativas-sem-opcao`) **está pendente: a API não existe** |
| 4 | Recurso "não informado" é diferente de "indisponível" | **Passou** | `/pontos/10` mostra "Não informado" (Playwright e `DetalhePonto.test.tsx`). `statusRecurso(null) = 'nao_informado'`. `kitsDisponiveis: null` nunca vira número (`aplicarReservas`) e é recusado pelo serviço (novos testes `it.each` em `ReservaProvider.test.tsx`) |
| 5 | Rotas do painel recusam acesso sem login | **Pendente: a API não existe** | — |
| 6 | Jornada completa só com o teclado | **Passou** a 402 px e a 320 px | Seção 3. Zero achados de foco, ordem ou armadilha |
| 7 | Modo discreto troca todos os termos e ícones sem recarregar | **Passou** | Playwright: um marcador em `window` sobrevive à troca, e nenhum texto, `alt`, `aria-label`, `title`, `src` ou `href` tem termo explícito em nenhuma tela ou estado. Vitest: `src/discreto/varredura.test.tsx` (novo) varre as 10 rotas, os 10 pontos, 5 buscas e a reserva com o código oculto e visível, e inclui um controle positivo no modo normal |
| 8 | Todo conteúdo educativo mostra a fonte e o aviso de limite | **Pendente** | As telas de cuidados e de sintomas ainda são `EmConstrucao` |
| 9 | O painel mostra os denominadores e o selo "dados simulados" | **Pendente: a API e o painel não existem** | — |
| 10 | Nenhum dado pessoal coletado e nenhum segredo no repositório | **Passou** | Nenhum formulário pede dado pessoal e não há `navigator.geolocation` (`privacidade.test.tsx`). Nenhuma requisição externa durante a jornada. A busca e o código não aparecem na URL, no storage nem em cookies; `sessionStorage` guarda só `hershield.discreto` e `hershield.ponto` (id). `.env` está ignorado (`git check-ignore`). Uma varredura dos 188 arquivos versionáveis não achou o valor de `DB_PASS` nem padrões de senha ou token. `.env.example` não tem segredos |

## 3. Jornada por teclado, axe e layout (Playwright + Edge, relógio fixo em quinta, 17/12 10h)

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

## 4. Teste de concorrência no banco (`database/tests/concorrencia.mjs`)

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
| D1 | Baixa (doc) | O comentário de exemplo diz `cancelar: … del('/api/reservas', { codigo })`, mas a regra é `POST /api/reservas/cancelamento` com o código no corpo; não existe DELETE | `src/reserva/servicoReserva.ts` (comentário do topo) | frontend-react |
| D2 | Baixa (doc) | `encontrar-kit.md` §1.3 e §13 e o 1º item do checklist de `detalhe-ponto.md` §13 ainda dizem que o item 1 com ponto escolhido leva a `/pontos/04`. A regra de 17/12 (e o app) leva a `/reserva` | `docs/telas/encontrar-kit.md`, `docs/telas/detalhe-ponto.md` | design-acessibilidade (ou frontend-react) |
| O1 | Info | `CODIGO_PEPPER` e `RATE_LIMIT_PEPPER` estão vazios no `.env` local. A API vai falhar fechada (500) até eles serem gerados | `.env` (não versionado) | backend-php / devops-hostgator |
| O2 | Info | O `CLAUDE.md` ainda diz "no code yet" e não lista os comandos de build e teste | `CLAUDE.md` | coordenador / documentacao-entrega |

Não houve achado sério nem crítico. Nenhuma violação do axe.

### Passos para reproduzir

- **A1:** abra `http://localhost:5173/` numa janela de 201 px de largura (ou com zoom de 200% num celular de 402 px) e role na horizontal. Rode `node qa-overflow.mjs 201` no scratchpad para listar os elementos que passam da borda.
- **A2:** na Home, pressione Tab uma vez e meça o link "Pular para o conteúdo" (139 × 20 px).
- **A3:** com o relógio em quinta, 18:58:30, abra `/pontos/01` e espere: às 19:00:17 o botão ainda está na tela, e às 19:00:35 some.
- **Q1:** `npx vitest run src/reserva/ReservaProvider.test.tsx`. O teste "Q1" está marcado como `it.fails`; depois da correção, troque `it.fails` por `it`.

## 6. Checklists de aceite das telas

- **`home.md` §8:** todos os itens conferidos e OK. O pino e a borda D7 foram medidos. O item 1 segue a regra de 17/12 (`/reserva` com ponto escolhido, `/kits` sem ponto). Zoom de 200% a 201 px: ver A1.
- **`encontrar-kit.md` §13:** OK, exceto o 1º item, que está desatualizado na especificação (D2) e não é falha do app, e o zoom de 200% a 201 px (A1). Os anúncios saem só depois de uma ação. Os "Ver detalhes" têm nomes distintos.
- **`detalhe-ponto.md` §13:** OK, exceto o 1º item (D2), a virada de horário com até 60 s de atraso (A3) e o zoom de 200% (A1). D17, os estados 03/04/09/10/99 e "nenhum botão desabilitado" foram conferidos.
- **`reserva.md` §11:** todos os itens conferidos no navegador real e OK.

## 7. Arquivos criados por este trabalho

- `database/tests/concorrencia.mjs`: teste de concorrência e das invariantes no MySQL.
- `frontend/src/reserva/ReservaProvider.test.tsx`: 14 testes de invariantes da reserva simulada, inclusive o `it.fails` do Q1.
- `frontend/src/discreto/varredura.test.tsx`: 28 testes de varredura do modo discreto.
- `docs/relatorio-testes.md`: este relatório.

## 8. Como rodar

```bash
cd frontend
npm run typecheck
npm test            # Vitest (210 casos, 1 falha esperada marcada com it.fails)
npm run build
npm audit

# da raiz; precisa do .env com DB_* e do cliente mysql (MYSQL_BIN, se não estiver no PATH)
node database/tests/concorrencia.mjs
node database/tests/concorrencia.mjs --rodadas 10 --paralelo 30
```
