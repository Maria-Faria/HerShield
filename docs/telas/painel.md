# Telas: painel da equipe (`/equipe`)

Sem arte da usuária: o painel segue o estilo das telas públicas (`Screens/`), com os mesmos tokens (`docs/design-system.md` §1–3), a fonte Nunito, a ausência de sombras e o foco padrão (anel `#411942` de 3 px, afastado 2 px). Os componentes novos estão em `docs/design-system.md` §4.22–4.30, e os contrastes em §6.6. Contrato: `api/src/App.php`, `api/src/Admin/*` e `api/src/Relatos.php`.

Especificação de 18/12/2026 (design-acessibilidade). Pendências em §11.

---

## 1. Princípios

- **Mesmo app**, com a rota base neutra `/equipe`. Não há link no menu público, no rodapé nem no `sitemap`. Todas as rotas `/equipe/*` levam `<meta name="robots" content="noindex">`.
- **Sem modo discreto.** Quem usa o painel é a equipe do ponto, não a pessoa que retira o kit. Mesmo assim, o painel adota o vocabulário neutro por padrão ("kit", nunca "absorvente"): a tela do balcão pode ficar à vista de quem está do outro lado, e assim não é preciso um botão de alternância. A única ressalva é o texto dos relatos, que é escrito pela usuária e aparece como foi escrito.
- **Mobile-first, bom no balcão.** A base é 320 px. A partir de 1024 px, a navegação vira coluna lateral (§2.2) e o conteúdo fica com no máximo 720 px de largura (1120 px em Indicadores).
- **Sessão.** Há uma única chamada a `GET /api/admin/sessao`, ao entrar em qualquer rota `/equipe/*` (e não a cada tela), para saber o escopo (`ponto_id`, `ponto_nome`). **Sem polling.** Qualquer **401** em qualquer chamada leva ao login com o aviso de sessão encerrada (§3).
- **Nada sensível na URL.** O código, o e-mail e o texto dos relatos vão sempre no corpo. O id do ponto escolhido pelo admin geral fica em estado React, e não na query string.

## 2. Estrutura e navegação

### 2.1 Rotas

| Rota | Tela | Admin de ponto | Admin geral |
| --- | --- | --- | --- |
| `/equipe` | Login (sem sessão) ou redireciona para `/equipe/retirada` | sim | sim |
| `/equipe/retirada` | Validar retirada (tela inicial depois do login) | sim, só no ponto dela | sim, em qualquer ponto |
| `/equipe/estoque` | Estoque | ponto fixo | com seletor de ponto |
| `/equipe/banheiro` | Banheiro | ponto fixo | com seletor de ponto |
| `/equipe/relatos` | Relatos (moderação) | **não aparece**; a rota digitada mostra §8.5 | sim |
| `/equipe/indicadores` | Indicadores | só o ponto, sem o bloco de relatos | rede inteira + relatos |

A retirada é a tela inicial porque é a tarefa mais frequente no balcão.

### 2.2 Moldura (`MolduraPainel`, design system §4.22)

```
<a href="#conteudo">Pular para o conteúdo</a>
<header>  logo HerShield · "Equipe" | [Sair]
<nav aria-label="Painel">  Retirada · Estoque · Banheiro · Relatos* · Indicadores
<main id="conteudo">  <h1 tabIndex=-1> ...
```

- **Cabeçalho fixo** (como no app público): logo à esquerda + a palavra "Equipe" em `cabecalho` `tinta`. À direita fica o botão **Sair** (`BotaoTexto`), que chama `POST /api/admin/logout`, limpa o estado e vai para `/equipe` com o aviso "Você saiu do painel." Não há botão de modo discreto.
- **Linha de escopo** abaixo do cabeçalho, em `corpo` `tinta-suave`: "Ponto: {ponto_nome}" (admin de ponto) ou "Acesso: todos os pontos" (admin geral).
- **Navegação** (`NavPainel`, §4.23): são links `<a>` com `aria-current="page"` na tela atual, e não tabs. Abaixo de 1024 px, os itens ficam numa fila de pílulas que quebra em mais linhas (sem rolagem horizontal). A partir de 1024 px, viram coluna lateral de 240 px. O admin de ponto vê 4 itens; o admin geral vê 5.
- Ao trocar de tela: foco no `<h1>` e `document.title` = "{Título} · Equipe HerShield".

## 3. Login (`/equipe`)

**h1:** "Entrar no painel"
**Texto:** "Acesso só para a equipe dos pontos de apoio."

| Campo | Rótulo | Atributos |
| --- | --- | --- |
| E-mail | "E-mail" | `type="email"`, `autocomplete="username"`, `required` |
| Senha | "Senha" | `type="password"`, `autocomplete="current-password"`, `required`, com o botão **Mostrar senha** / **Ocultar senha** (`BotaoTexto`, rótulo visível que muda; sem `aria-pressed`, como na D5) |

Botão: **Entrar** (`BotaoPrimario grande`). Durante o envio: "Entrando…", com `aria-disabled="true"`.

| Situação | Resposta | Mensagem (no `ResultadoPainel`, `role="alert"`) |
| --- | --- | --- |
| Campo vazio (no front) | — | Abaixo do campo: "Digite o e-mail." / "Digite a senha." (`aria-invalid` + `aria-describedby`; o foco vai para o primeiro campo com erro) |
| E-mail ou senha errados | 401 `credenciais_invalidas` | "E-mail ou senha incorretos. Confira e tente de novo." (não diz qual dos dois) |
| Muitas tentativas | 429 `limite` | "Muitas tentativas. Espere {n} minutos e tente de novo." (`n` = `Retry-After` arredondado para cima; sem o cabeçalho: "Espere alguns minutos…") |
| Corpo rejeitado | 400 `requisicao_invalida` | "Não foi possível entrar. Confira os campos." |
| Rede ou 5xx | — | "Sem conexão com o servidor. Tente de novo em instantes." |

**Avisos de chegada** (`role="status"` acima do formulário):
- Veio de um 401: "Sua sessão terminou. Entre de novo para continuar." Depois do login, volta à rota em que estava.
- Veio do "Sair": "Você saiu do painel."

A senha nunca fica em `sessionStorage` nem em log. Depois de um erro, o campo de senha é esvaziado e o e-mail continua preenchido.

## 4. Validar retirada (`/equipe/retirada`)

**h1:** "Validar retirada"
**Texto:** "Digite o código de 6 dígitos que a pessoa mostrar."

- **Campo** (`CampoCodigo`, §4.24): é um único `<input>` (e não 6 caixas), com o rótulo "Código de retirada". Atributos: `inputmode="numeric"`, `autocomplete="off"`, `maxlength="7"`, `enterkeyhint="done"`. O valor aparece como `482 913`. Espaço e hífen são aceitos e enviados como foram digitados (a API normaliza). Fonte de 28 px, peso 800, `tabular-nums`, com espaçamento entre as letras.
- **Botão:** **Confirmar retirada**. Enquanto envia: "Confirmando…".
- Validação no front: menos de 6 dígitos → "O código tem 6 dígitos." (sem chamar a API).
- **Admin geral:** como não há seletor de ponto (o código já identifica o ponto), o resultado mostra o nome do ponto.

### 4.1 Resultado (`ResultadoPainel`, §4.25)

Cada estado tem ícone + título + texto, e a cor nunca é a única pista. O sucesso usa `role="status"`; os erros usam `role="alert"`. Depois de um **sucesso**, o campo se esvazia e o foco volta para ele (pronto para a próxima pessoa). Depois de um **erro**, o código continua no campo, selecionado, para corrigir.

| Situação | Resposta | Ícone / variante | Título | Texto |
| --- | --- | --- | --- | --- |
| Sucesso | 200 `retirada` | visto / `disponivel` | **Retirada confirmada** | "Entregue 1 kit." + linha `ResumoSaldo`: "No ponto agora: {saldo_fisico} kits · {reservas_ativas} reservados · {kits_disponiveis} disponíveis" (+ "{ponto}" para o admin geral) |
| `invalido` | 404 | X / `indisponivel` | **Código não encontrado** | Admin de ponto: "Confira os números com a pessoa. Códigos de outros pontos não valem aqui." Admin geral: "Confira os números com a pessoa." |
| `ja_retirada` | 409 | X / `indisponivel` | **Este kit já foi retirado** | "Este código já foi usado. Não entregue outro kit com ele." |
| `vencida` | 410 | relógio / `nao_informado` | **Reserva vencida** | "O prazo para retirar acabou e o kit voltou para o estoque. Se houver kits, a pessoa pode fazer uma nova reserva." |
| `cancelada` | 409 | X / `nao_informado` | **Reserva cancelada** | "A pessoa cancelou esta reserva. O código não vale mais." |
| `inconsistencia_estoque` | 409 | ! / `indisponivel` | **Estoque não confere** | "O sistema não tem kit registrado para esta reserva. Confira o estoque antes de entregar." + link "Ir para Estoque" |
| `limite` | 429 | relógio / `nao_informado` | **Muitas tentativas** | "Espere {n} minutos para validar outro código." |
| Rede / 5xx | — | ! / `nao_informado` | **Não deu para validar** | "Sem conexão com o servidor. Não entregue o kit até confirmar." + botão "Tentar de novo" |

Os quatro erros pedidos (`invalido`, `ja_retirada`, `vencida`, `cancelada`) têm títulos diferentes **e** textos diferentes, e `vencida` e `cancelada` também têm ícones diferentes.

## 5. Estoque (`/equipe/estoque`)

**h1:** "Estoque de kits"

1. **Ponto** (só para o admin geral): `<select>` nativo, com o rótulo "Ponto de apoio" e as opções vindas de `GET /api/pontos`, em ordem alfabética. O admin de ponto vê só o texto "{ponto_nome}".
2. **Situação agora** (ajuste de 19/12, a pedido da usuária): o **admin de ponto** vê 3 `CartaoKpi`: "Kits neste ponto" / "Reservados" / "Disponíveis". O **admin geral** não vê cartões ("kits no ponto" não faz sentido olhando a rede): vê a tabela **"Estoque por ponto"** (colunas Ponto · Total · Reservados · Disponíveis, cabeçalhos numa linha só, ordem alfabética) e, abaixo, o h2 "Registrar entrada ou correção" com o seletor de ponto. Para os dois, a frase "{d} de {s} kits estão livres para reserva." do ponto escolhido.
   - Fonte: `GET /api/admin/estoque` → `{pontos: [{ponto_id, nome, saldo_fisico, reservas_ativas, kits_disponiveis}]}` (só o próprio ponto para o admin de ponto).
3. **Formulário** `<fieldset>` "O que aconteceu?" com rádios (§4.26):
   - **Chegaram kits** (`tipo: reposicao`). Campo "Quantos kits chegaram?" (inteiro ≥ 1).
   - **Corrigir a contagem** (`tipo: ajuste`). Primeiro um rádio "Somar kits" / "Tirar kits", depois "Quantos kits?" (inteiro ≥ 1). O front envia o número negativo em "Tirar", para ninguém ter de digitar o sinal de menos no celular. Ajuda: "Use quando a contagem física não bate com o sistema."
   - Campo numérico: `inputmode="numeric"`, `min=1`, `max=10000`, com os botões − e + de 44 px ao lado (opcionais, com `aria-label` "Diminuir" / "Aumentar").
   - Botão: **Registrar**. Enquanto envia: "Registrando…".
   - Ao lado do botão, a prévia em texto: "Vai ficar: {saldo + q} kits no ponto." (só quando o saldo é conhecido).

| Situação | Resposta | Mensagem |
| --- | --- | --- |
| Sucesso, reposição | 200 | **Reposição registrada.** "+{q} kits. No ponto agora: {s} · reservados: {r} · disponíveis: {d}." |
| Sucesso, ajuste | 200 | **Contagem corrigida.** "{+q ou −q} kits. No ponto agora: …" |
| `abaixo_das_reservas` | 409 | `role="alert"`, variante `indisponivel`, título **Não dá para tirar tantos kits** e texto: "Há {r} kits reservados que ainda podem ser retirados. O estoque não pode ficar abaixo disso. Tire no máximo {s − r} kits ou espere as reservas vencerem." (Sem `s` e `r` conhecidos: "O estoque não pode ficar abaixo dos kits já reservados.") O foco vai para o campo da quantidade, com `aria-invalid`. |
| Quantidade vazia, 0 ou acima de 10000 (no front) | — | Abaixo do campo: "Digite um número de 1 a 10000." |
| `requisicao_invalida` | 400 | "Não foi possível registrar. Confira os campos." |
| `ponto_inexistente` | 404 | "Este ponto não existe mais. Atualize a página." |
| `outro_ponto` | 403 | "Você só pode mexer no estoque do seu ponto." |
| Rede / 5xx | — | "Sem conexão. Nada foi registrado. Tente de novo." |

## 6. Banheiro (`/equipe/banheiro`)

**h1:** "Banheiro"
**Texto:** "Marque o que está funcionando hoje. Na dúvida, use Não informado."

- Ponto: o mesmo seletor do §5 (admin geral) ou o nome fixo do ponto.
- Dados vêm de `GET /api/pontos` (campos `recursos` e `possui_banheiro`).
- Cada recurso é um `<fieldset>` com `<legend>` = nome do recurso ("Água", "Papel higiênico", …), **dentro do cartão** (`float-left w-full` + `break-words`, para não cair na borda do fieldset nem sair do container a 320–1280 px), e 3 rádios (`SeletorEstado`, §4.27):
  - **Disponível** (ícone de visto), **Indisponível** (X) e **Não informado** (?).
  - O rádio marcado fica com o fundo e o texto da variante do `BadgeStatus` mais uma borda de 2 px na cor do texto. Os 3 estados se distinguem pelo ícone e pelo texto, sem depender da cor.
- Recurso alterado e ainda não salvo: aparece a etiqueta "Alterado" em texto ao lado da legenda.
- Botão **Salvar alterações** (envia **só** os recursos alterados no `PATCH`). Sem alteração: o botão continua visível, e o toque mostra "Nada para salvar." Ao sair com alteração pendente, não há diálogo (convenção do app: sem confirmação). As alterações se perdem e isso é dito no texto de ajuda abaixo do botão: "Alterações não salvas se perdem ao trocar de tela."

| Situação | Resposta | Mensagem |
| --- | --- | --- |
| Sucesso | 200 | **Banheiro atualizado.** "{n} itens alterados. A página pública já mostra a mudança." |
| Ponto sem banheiro | 409 `sem_banheiro` ou `possui_banheiro: false` | Estado da tela, sem formulário: "Este ponto não tem banheiro cadastrado." |
| Banheiro desconhecido | `possui_banheiro: null` | "Não sabemos se este ponto tem banheiro." Sem formulário (cadastrar banheiro está fora do escopo). |
| `recurso_invalido` | 422 | "Um dos itens não existe mais. Atualize a página e tente de novo." |
| `outro_ponto` | 403 | "Você só pode mexer no banheiro do seu ponto." |
| Rede / 5xx | — | "Sem conexão. Nada foi salvo. Tente de novo." |

"Não informado" **nunca** é mostrado nem tratado como "Disponível" (§7 do briefing).

## 7. Relatos (`/equipe/relatos`): só para o admin geral

**h1:** "Relatos de dificuldade"
**Texto:** "Leia, aprove ou rejeite. Ao moderar, o texto escrito pela pessoa é apagado. Ficam só o ponto, as categorias e a data, que entram nos números."

- Fonte: `GET /api/admin/relatos`. Os pendentes vêm primeiro. Contador acima da lista: "{p} pendentes de {total}".
- Filtro local por estado (rádios em linha): **Pendentes** (padrão) · **Moderados** · **Todos**. A lista não usa filtro na URL.
- Cada relato é um `CartaoRelato` (§4.28), um `<article>` com:
  - `h2`: "{ponto_nome}", seguido de "Recebido em {dia/mês, hora cheia}" (horário de Brasília);
  - as categorias em lista (`<ul>`) de etiquetas;
  - "Especificação (Outros)" e "Descrição", quando houver. **O texto entra como texto puro** (`{texto}` no React, nunca `dangerouslySetInnerHTML` e sem transformar links). Ele fica num bloco `<blockquote>` com `white-space: pre-wrap` e `overflow-wrap: anywhere`, que já é o padrão do React; não use HTML. Sem texto: "Sem descrição."
  - os botões **Aprovar** (`BotaoPrimario`) e **Rejeitar** (`BotaoSecundario`), cada um com contexto `sr-only`: "Aprovar relato de {ponto}, {data}".
- **Depois de moderar:** o cartão perde o texto **na hora**, a partir da resposta da API, sem recarregar. A descrição e a especificação somem do estado React, e o cartão vira a versão moderada: etiqueta de status (`BadgeStatus`: aprovado = `disponivel` + "Aprovado"; rejeitado = `indisponivel` + "Rejeitado"), as categorias e o texto "Texto apagado após a moderação." No filtro "Pendentes", o cartão sai da lista. O foco vai para o próximo cartão (o `h2` dele, com `tabIndex=-1`) ou, se não houver próximo, para o contador.
- Os moderados mostram só o status, as categorias e a data, além do botão **Mudar para aprovado** / **Mudar para rejeitado** (a API permite remoderar).
- Aviso `role="status"`: "Relato aprovado." / "Relato rejeitado."
- Sem diálogo de confirmação, porque a ação pode ser corrigida.

| Situação | Resposta | Mensagem |
| --- | --- | --- |
| Lista vazia (Pendentes) | `[]` | "Nenhum relato para moderar agora." |
| Lista vazia (Todos) | `[]` | "Ainda não chegou nenhum relato." |
| `relato_inexistente` | 404 | "Este relato não existe mais (pode ter sido apagado pelo prazo de guarda). A lista foi atualizada." A lista é recarregada. |
| `somente_admin_geral` | 403 | Tela §8.5 |
| `requisicao_invalida` | 400 | "Não foi possível moderar. Tente de novo." |
| Rede / 5xx | — | "Sem conexão. O relato continua pendente." |

## 8. Indicadores (`/equipe/indicadores`)

**h1:** "Indicadores"
Logo abaixo do h1, sempre visível e no topo de cada impressão: o **`SeloDadosSimulados`** (§4.29), com o texto "Dados simulados", além de "Atualizado às {hh:mm}" (`gerado_em`) e do botão **Atualizar** (`BotaoTexto`; recarregar é manual, sem polling).

Escopo: "Ponto: {nome}" ou "Rede: {pontos} pontos".

### 8.1 Forma de cada bloco (skill `dataviz`)

Sem gráfico Recharts (ajuste de 19/12: a usuária achou as barras com eixo difíceis de ler). Uma série só, em `destaque` `#7B209C`, e o denominador sempre **em texto** em cada linha ("{valor} de {de}"). Nunca há dois eixos nem legenda de cor.

| Bloco (`h2`) | Dados | Forma |
| --- | --- | --- |
| "Estoque agora" | `estoque` | 4 `CartaoKpi`: "Kits na rede" (admin geral) ou "Kits neste ponto" (admin de ponto) ({saldo_fisico}), "Reservados" ({valor} de {de}), "Disponíveis" ({valor} de {de}) e "Pontos sem kit" ({valor} de {de} pontos; só admin geral) |
| "Reservas dos últimos 7 dias" | `reservas_7_dias` | **Só uma tabela**, sem frase antes e sem linha de total: colunas "Situação" e "Reservas"; linhas Retiradas, Ativas, Canceladas, Expiradas, cada uma "{valor} de {criadas} ({x}%)" (o denominador fica em cada linha). Abaixo, um KPI separado: "Recusadas por falta de kit: {valor} de {de} pedidos" |
| "Últimos 30 dias" | `movimentacoes_30_dias`, `buscas_sem_opcao_30_dias` | `CartaoKpi`: "Kits retirados", "Kits repostos" e "Buscas sem opção" (só admin geral; para o admin de ponto vem `null`, e o cartão não aparece) |
| "Relatos" (só admin geral) | `relatos` | KPI "Aprovados {valor} de {de}", "Pendentes …" e "Rejeitados …". Depois, a frase "Só contam os relatos aprovados. Um relato pode citar mais de um problema.", a legenda "<5 = menos de 5, número oculto para proteger quem relatou." e duas listas lado a lado (empilhadas no celular): **"Problemas mais relatados"** e **"Pontos com mais relatos"**. Cada item: nome em negrito + "{valor} de {aprovados} relatos aprovados ({x}%)" + barra fina (`lilas-200` com preenchimento `#7B209C`). Ordem do maior para o menor; "<5" vai para o fim |
| "Como ler estes números" | `observacoes` | Lista `<ul>` com as 5 frases da API, como vêm |

- A porcentagem aparece **depois** da fração e só quando `de > 0`: "12 de 40 (30%)". Com `de = 0`: "0 de 0", sem porcentagem e sem barra (com o texto "Sem dados no período").
- **"<5":** quando um valor vem como string (a marca de proteção da API), aparece "<5" (o leitor de tela ouve "menos de 5") e a barra não é desenhada (trilha tracejada). Ordenar do maior para o menor não revela nada além do que "<5" já diz: todo "<5" fica depois dos números ≥ 5, em ordem alfabética.
- **Admin de ponto:** `relatos: null`, então o bloco "Relatos" **não é renderizado** (nem título nem espaço vazio), e no fim da tela aparece a nota: "Os relatos aparecem só para a coordenação geral, para proteger quem relatou."
- **Tabela e listas** são HTML (`<table>` com `<caption>` sr-only; `<ul aria-label>`), então não há gráfico escondido nem tabela extra em `<details>`.
- Sem tooltip: o número já está escrito em cada linha.
- Desktop ≥ 1024 px: os blocos ficam em grade de 2 colunas, e "Relatos" ocupa a largura toda.

### 8.5 Sem permissão (Relatos para o admin de ponto)

h1 "Relatos de dificuldade" + texto "Esta área é só para a coordenação geral." + link "Ir para Validar retirada". A API já recusa (403); o front só não mostra o item no menu.

## 9. Estados comuns

| Estado | Como aparece |
| --- | --- |
| Carregando | `EsqueletoPainel` (§4.30): blocos `lilas-50` sem animação (ou pulso desligado com `prefers-reduced-motion`) e texto `sr-only` "Carregando…" em `role="status"`. Botões em envio: texto "…ndo…" + `aria-disabled`. |
| Vazio | Frase em `corpo` dentro de `CaixaInfo` (textos em cada tela). Nunca uma tela em branco. |
| Erro de carga | `ResultadoPainel` com variante `nao_informado`, título "Não deu para carregar" e texto "Sem conexão com o servidor." + botão "Tentar de novo". |
| 401 em qualquer chamada | Limpa o estado e vai para `/equipe` com "Sua sessão terminou. Entre de novo para continuar." |
| 403 de origem / CSRF | "Não foi possível concluir. Atualize a página e tente de novo." |
| 429 | "Muitas tentativas. Espere {n} minutos." |

## 10. Contraste e foco

- Todos os pares novos estão em `docs/design-system.md` §6.6 e passam AA. O menor é o rótulo da pílula ativa da navegação (branco sobre `#7B209C`, 8.30).
- Barras `#7B209C` sobre branco: 8.30 (sobre `superficie`: 7.55); passam o 1.4.11. A trilha `#EED7FA` (1.33 sobre branco) é decorativa: o denominador está no texto.
- Bordas de campo (e-mail, senha, código, quantidade, select): `borda-campo` `#A65BC0`, 4.30 sobre branco e 3.91 sobre `superficie`. Nunca `#C58AD9` (exceção D7 só vale para o botão do Início).
- Foco: o anel padrão de 3 px afastado 2 px em tudo, inclusive rádios (anel ao redor da opção inteira, a partir do `:focus-visible` do input) e pílulas da navegação. O `CampoCodigo` **não** usa a exceção colada do `CampoBusca`.
- Teclado: Tab segue a ordem visual; Enter envia os formulários; as setas mudam o rádio dentro do grupo (comportamento nativo). Sem atalhos de tecla única.
- Alvos de ≥ 44 px; os rádios do banheiro têm 48 px de altura. Layout sem rolagem horizontal em 320 px e com zoom de 200%.

## 11. Pendências (para o coordenador)

1. **API:** falta `GET /api/admin/estoque` (lista por ponto, no escopo do admin: `ponto_id`, `nome`, `saldo_fisico`, `reservas_ativas`, `kits_disponiveis`). Sem ele, o admin geral não vê o saldo físico antes de registrar, e a mensagem de `abaixo_das_reservas` não consegue dizer "tire no máximo X". Sugestão ao backend-php: incluir também `saldo_fisico` e `reservas_ativas` no corpo do 409 `abaixo_das_reservas`.
2. **API:** o 404 `invalido` de um código de outro ponto (para o admin de ponto) é proposital. O texto da §4.1 já cobre esse caso sem revelar nada.
3. Decisões de produto em aberto: ver as perguntas no relatório ao coordenador (até 3).
