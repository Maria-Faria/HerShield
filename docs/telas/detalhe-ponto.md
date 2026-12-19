# Tela: Detalhe do ponto de apoio

Fonte: `Screens/Support Place details.png` (402 x 874 px, escala 1x). Tokens e componentes: `docs/design-system.md` (seções 4.6 a 4.21, 1.4 e 6.5). Telas ligadas: `docs/telas/encontrar-kit.md` (lista `/kits`) e `docs/telas/home.md`. Cores medidas pixel a pixel; tamanhos marcados como **estimado** vieram da imagem.

Decisões já tomadas que valem aqui (todas pela usuária em 17/12/2026): D3 (margem de 16 px), D7 (borda `#C58AD9` do botão secundário), D8 (pino `#B92C59`), D11 (na lista, só o bairro; alterada em 18/12: o detalhe mostra a rua fictícia do catálogo v1.4), D12 ("Aberto agora · fecha às…"), D14 (sem distância), D17 ("Ver detalhes" não escolhe o ponto), P2 (ponto fechado não aceita reserva) e as decisões desta tela, D19 a D23 (seção 11), todas no padrão recomendado.

---

## 1. Quando a tela aparece

| Origem | Link | Volta para |
| --- | --- | --- |
| "Ver detalhes" de um cartão em `/kits` | `/pontos/{id}` | `/kits` (com a busca mantida, decisão de 17/12) |
| "Ver detalhes" em `/pontos` (D10) | `/pontos/{id}` | `/pontos` |
| Item 1 da Home com ponto escolhido, **só quando não dá para reservar** (fechado, sem kits ou não informado; regra de 17/12, ver 1.1) | `/pontos/{id}` | `/` |
| "Reservar 1 kit" que não pôde reservar no toque | `/pontos/{id}` | a mesma origem |
| Endereço digitado, favorito, recarga | `/pontos/{id}` | `/kits` (padrão) |

### 1.1 Destino do item 1 da Home com ponto escolhido (P1 substituída)

**Regra da usuária em 17/12 (substitui a P1 anterior, que mandava para esta tela):** com `hershield.ponto` preenchido, o item 1 da Home ("Preciso de absorvente" / "Preciso de um kit") leva **direto à tela de kit reservado** (`/reserva`, `docs/telas/reserva.md`), criando a reserva no toque. Sem ponto escolhido, nada muda: `/kits`.

- O `href` do item 1 é `/reserva`; o toque recalcula `podeReservar(ponto, agora)`.
- Se não der para reservar (fechado, sem kits ou kits não informados), **não reserva**: abre **esta tela** com `state.aviso = 'nao-reservou'`; o `AvisoReserva` explica o motivo e a região `aria-live` diz "Não foi possível reservar agora. Veja o motivo nesta tela." O "Voltar" leva a `/`.
- Com uma reserva já ativa, o item 1 mostra essa mesma reserva (uma por vez).
- "Reservar 1 kit" desta tela segue a mesma regra e abre `/reserva`.

### 1.2 Para onde o "Voltar" leva

O `LinkVoltar` continua sendo um `<a href>` fixo, nunca `history.back()`. O destino vem do `state` da navegação do React Router, que **não** aparece na URL:

- A Home passa `state={{ origem: 'inicio' }}` no item 1; `/pontos` passa `{ origem: 'pontos' }`; `/kits` passa `{ origem: 'kits' }` (ou nada).
- Esta tela lê `location.state?.origem`: `'inicio'` → `/`; `'pontos'` → `/pontos`; qualquer outro valor ou ausência → `/kits`.
- Não grave a origem em storage nem na URL.

---

## 2. Estrutura semântica

Ordem do layout com os blocos que faltavam (D21, D22, D23). **Posições alteradas pela usuária em 17/12:** o banheiro (D21) fica logo abaixo do cartão de kits, e os horários (D22) logo depois do banheiro. A ordem final é: Voltar, título, resumo, kits, banheiro, horários, "Como retirar" + "Reservar 1 kit" (ou o aviso). ("Escolher este ponto" / "Limpar escolha" e "Escolher outro ponto" saíram em 18/12: D23 removida pela usuária.)

```
<a href="#conteudo">Pular para o conteúdo</a>                (Layout)
<header> logo · divisor · botão do modo </header>            (Cabecalho)
<main id="conteudo">
  <a href="/kits"> seta + "Voltar" </a>                       LinkVoltar (destino: 1.2)
  <section aria-labelledby="titulo-ponto">                    BlocoTitulo (esquerda)
    <h1 id="titulo-ponto" tabIndex="-1">Ponto de apoio<span class="sr-only">: {nome}</span></h1>
  </section>

  <section aria-labelledby="nome-ponto">                      ResumoPonto (4.14)
    <svg pino aria-hidden>
    <h2 id="nome-ponto">{nome}</h2>
    <p>{rua}, {numero}, {bairro}, {cidade}</p>                (D19, 18/12)
    <p> relógio + <strong>Aberto agora</strong> · fecha às 18h </p>   LinhaHorario (D12)
  </section>

  <section aria-labelledby="titulo-kits-ponto">               CartaoProduto (4.15)
    <h2 id="titulo-kits-ponto">Kits neste ponto</h2>          (D20)
    <div> [quadro com ícone absorvente | caixa, aria-hidden] [descrição do kit + quantidade] </div>   (5.0)
  </section>

  <section aria-labelledby="titulo-banheiro">                 ListaRecursos (4.20, D21; logo abaixo dos kits, 17/12)
    <h2 id="titulo-banheiro">Banheiro</h2>
    <ul> 7 linhas: nome do recurso + BadgeStatus </ul>  ou  "Este ponto não tem banheiro." + link
  </section>

  <section aria-labelledby="titulo-horarios">                 TabelaHorarios (4.21, D22; logo depois do banheiro, 17/12)
    <h2 id="titulo-horarios">Horários</h2>
    <dl> Segunda a sexta · Sábado · Domingo </dl>
  </section>

  ── se podeReservar(ponto, agora) ──────────────────────────
  <section aria-labelledby="titulo-retirar">
    <h2 id="titulo-retirar">Como retirar</h2>
    <ol role="list"> 1 Reserve um kit nesta tela · 2 Mostre o código na recepção </ol>   PassosRetirada (4.16)
    <p> relógio + "Reserva válida por 30 minutos" </p>        CaixaInfo (4.17)
    <button type="button">Reservar 1 kit</button>             BotaoPrimario grande (4.12)
  </section>
  ── senão ──────────────────────────────────────────────────
  <div id="aviso-reserva" tabIndex="-1"> ícone + motivo + quando </div>   AvisoReserva (4.18)
  ───────────────────────────────────────────────────────────

  EscolhaPonto (4.19): "Escolher este ponto"  ou  "Este é o seu ponto escolhido" + "Limpar escolha"   (D23)

  <a href="/kits">Escolher outro ponto</a>                    BotaoTexto variante destaque (4.12)
  <div role="status" aria-live="polite" class="sr-only"> anúncios (seção 8.3) </div>
</main>
```

- Um único `<h1>`. O texto visível é o do layout, "Ponto de apoio"; o nome do ponto vai num `<span class="sr-only">` **depois** do texto visível. Assim, quando o foco chega ao `<h1>` pela SPA, o leitor diz "Ponto de apoio: UBS Central", e o rótulo visível continua no começo do nome (2.5.3).
- `document.title`: **"Ponto de apoio · HerShield"** nos dois modos (já é o valor do placeholder). O nome do ponto não vai para o título da aba.
- Nada é fixo no rodapé. A página rola. Largura mínima de 320 px, `max-w-md` centralizado, margem lateral de 16 px em tudo (D3).
- Nenhum cartão é clicável por inteiro.

---

## 3. Textos (modo normal e modo discreto)

"Kit", "ponto", "reserva" e "recepção" são neutros. Mudam no modo discreto o **ícone do produto** (seção 4) e, desde o pedido da usuária em 17/12, a **descrição do kit** no cartão de kits, que é o único texto explícito da tela: chave `ponto.kit.conteudo` em `src/discreto/termos.ts`, "Kit com {n} absorventes" → "Kit com {n} itens". O {n} vem de `ABSORVENTES_POR_KIT` (`src/config/kit.ts`, hoje 4), nunca escrito no JSX. A versão discreta "Kit com 4 itens" foi decidida pela usuária em 17/12.

Fora essa descrição no modo normal, nenhum texto abaixo pode conter "absorvente", "menstrua…", "fluxo" ou "cólica". Atenção à **descrição do recurso "Lixeira"** no catálogo ("Recipiente para descarte de absorventes…"): ela **não** aparece nesta tela, nem como texto nem como `title` ou `aria-label`. Só o `nome` do recurso é exibido.

| Elemento | Modo normal | Modo discreto |
| --- | --- | --- |
| `document.title` | Ponto de apoio · HerShield | igual |
| Voltar | Voltar | igual |
| `<h1>` | Ponto de apoio (+ `sr-only` ": {nome}") | igual |
| Nome (`<h2>`) | {nome} do catálogo | igual (os nomes do catálogo são neutros) |
| Localização (D19, alterada em 18/12) | {rua}, {numero}, {bairro}, {cidade} (ex.: "Rua das Violetas, 120, Centro, Porto Lilás"); sem rua no catálogo, {bairro}, {cidade} | igual |
| Horário (D12) | **Aberto agora** · fecha às 18h / **Aberto agora** · 24 horas / **Fechado agora** · abre amanhã às 7h / **Fechado agora** · sem horário previsto | igual |
| Título do produto (D20) | Kits neste ponto | igual |
| Descrição do kit, com kits (17/12) | Kit com 4 absorventes | Kit com 4 itens (decidido pela usuária em 17/12) |
| Descrição do kit, 0 kits (17/12) | Indisponível | igual |
| Quantidade, com kits (badge verde) | 1 kit disponível / {n} kits disponíveis | igual |
| Quantidade, 0 kits (vermelho, 17/12) | 0 kits disponíveis | igual |
| Kits não informados (badge cinza) | Kits: não informado (sem descrição) | igual |
| Título dos passos | Como retirar | igual |
| Passo 1 | Reserve um kit nesta tela | igual |
| Passo 2 | Mostre o código na recepção | igual |
| Validade | Reserva válida por {n} minutos | igual |
| Botão principal | Reservar 1 kit | igual |
| Botão principal, aguardando a API | Reservando… | igual |
| Aviso: fechado com kits | **Fechado agora** · abre amanhã às 7h. / A reserva fica disponível quando o ponto abrir. | igual |
| Aviso: fechado sem previsão | **Fechado agora** · sem horário previsto. / Não é possível reservar neste ponto agora. | igual |
| Aviso: sem kits | **Sem kits agora.** / Escolha outro ponto ou volte mais tarde. | igual |
| Aviso: kits não informados | **Este ponto não informou os kits.** / Escolha outro ponto ou volte mais tarde. | igual |
| Escolha, sem ponto escolhido (D23, removida em 18/12) | Escolher este ponto | igual |
| Escolha, outro ponto escolhido | Escolher este ponto / abaixo, menor: "Seu ponto agora: {outro nome}" | igual |
| Escolha, este ponto escolhido | Este é o seu ponto escolhido / botão "Limpar escolha" | igual |
| Título do banheiro (D21) | Banheiro | igual |
| Recursos | Água corrente, Privacidade, Tranca na porta, Sabonete, Papel higiênico, Lixeira, Acessibilidade (`nome` do catálogo). **18/12:** o novo `ListaRecursos` da usuária mostra na ordem do catálogo (Água corrente, Sabonete, Papel higiênico, Lixeira, Tranca na porta, Acessibilidade, Privacidade). | igual |
| Status do recurso | Disponível / Indisponível / Não informado | igual |
| Sem banheiro | Este ponto não tem banheiro. / link "Ver pontos com banheiro" | igual |
| Banheiro desconhecido | Banheiro: não informado | igual |
| Título dos horários (D22) | Horários | igual |
| Linhas dos horários | Segunda a sexta / Sábado / Domingo: "7h às 19h", "24 horas" ou "Fechado"; a linha de hoje leva " (hoje)" | igual |
| Fuso | Horário de Brasília | igual |
| Link de baixo | Escolher outro ponto | igual |
| Id inválido | `<h1>` Ponto não encontrado / "Este ponto não existe ou saiu da lista." / botão "Ver pontos de apoio" | igual |
| Carregando | Carregando ponto… | igual |
| Erro | Não foi possível carregar o ponto. / Tentar de novo | igual |
| Anúncios `aria-live` | seção 8.3 | igual |

Formatos de hora iguais aos de `encontrar-kit.md` (fuso `America/Sao_Paulo`, "18h", "22h30"; `{quando}` = "hoje", "amanhã" ou o dia por extenso). O texto do horário vem de `D12_HORARIO` (`src/pages/kits/decisoes.ts`), o mesmo do cartão da lista.

O número de minutos da validade vem da mesma configuração da API (`TTL_RESERVA_MIN`, hoje 30). Não escreva "30" direto no JSX: se a API mudar, a tela mentiria.

Linguagem simples: nada de "estabelecimento", "saldo", "disponibilidade", "TTL" ou "expira" na tela.

---

## 4. Ícones

| Uso | Arquivo de origem | Normal | Discreto | Acessibilidade |
| --- | --- | --- | --- | --- |
| Voltar | `Icons/seta-36x36.svg` girado 180° | seta | igual | decorativo |
| Pino do resumo | `Icons/localizacao-36x36.svg` | pino `#B92C59` (D8) | igual | decorativo |
| Horário, validade e aviso de fechado | `Icons/HerShield-reserva-36x36/relogio.svg` | relógio | igual | decorativo; o texto diz o estado |
| **Produto** | `Icons/HerShield-reserva-36x36/absorvente.svg` (é o desenho do layout, girado 37°) | absorvente | **`Icons/caixa-36x36.svg`** | decorativo (`aria-hidden`, sem `alt`, sem `<title>`); o badge ao lado dá a informação |
| Badges e recursos | `Icons/status-disponivel-36x36.svg` / `status-indisponivel-36x36.svg` / `status-nao-informado-36x36.svg` | visto / X / ? | igual | decorativo; o texto diz o status |
| Escolher este ponto | `Icons/localizacao-36x36.svg` | pino | igual | decorativo |

- **Nenhum ícone novo** foi necessário. `lixeira` e `gota` não aparecem aqui: as linhas de recurso usam só o ícone de status, e o texto diz qual é o recurso.
- O ícone do produto é **o único elemento da tela que troca** no modo discreto. A troca vem de `icone.produto` (`IconeAbsorvente` ↔ `IconeCaixa`, como no menu da Home). Use o desenho do fluxo de reserva (`HerShield-reserva-36x36/absorvente.svg`, giro de 37°) num componente inline com `currentColor`, por exemplo `IconeAbsorventeReserva`, ou reaproveite o `IconeAbsorvente` da Home (giro de 42°); a diferença é mínima e aceitável.
- Como o ícone é decorativo, o leitor de tela **nunca** diz "absorvente", nem no modo normal. Não ponha `aria-label` nele.
- Todos os ícones são SVG inline com `currentColor`, `aria-hidden="true"` e `focusable="false"`.

---

## 5. Estados da tela

A ordem de cima para baixo é sempre a mesma (seção 2); só o cartão de kits (5.0), o bloco de reserva (5.1 a 5.4) e o de banheiro (5.5) mudam.

### 5.0 Cartão "Kits neste ponto" (pedido da usuária em 17/12)

À direita do quadro do ícone, a descrição do kit fica em cima e a quantidade embaixo (o layout não tem linha de descrição; ela entra acima do badge, no mesmo alinhamento).

| Kits (`kitsDisponiveis`) | Descrição (texto da tinta, negrito) | Quantidade |
| --- | --- | --- |
| > 0 | "Kit com 4 absorventes" (discreto: "Kit com 4 itens") | Badge verde "{n} kits disponíveis" (ícone ✓) |
| 0 | "Indisponível" | "0 kits disponíveis" em **vermelho** (token `perigo`, `#B3261E`, 5.94:1 sobre a superfície `#F9F2F9`), com o ícone X de indisponível, sem pílula |
| `null` | nenhuma (como antes) | Badge cinza "Kits: não informado" (ícone "?"). **Nunca** "Indisponível" nem vermelho |

O estado de 0 kits não depende só da cor: o texto "Indisponível", o "0 kits" e o ícone X dizem a mesma coisa. Use `podeReservar(ponto, agora)` (`src/reserva/podeReservar.ts`) para decidir entre botão e aviso; não duplique a regra.

### 5.1 Aberto e com kits (o layout)

"Kit com 4 absorventes" + badge verde "{n} kits disponíveis" (5.0), "Como retirar", validade e o botão **Reservar 1 kit**.

### 5.2 Fechado agora, com kits (P2)

- O resumo mostra "**Fechado agora** · abre amanhã às 7h".
- O badge continua "{n} kits disponíveis" (o ponto tem kits; só está fechado).
- **Sai** o bloco "Como retirar" + validade + botão. **Entra** o `AvisoReserva` com o relógio: "**Fechado agora** · abre amanhã às 7h. A reserva fica disponível quando o ponto abrir."
- **Nada de botão desabilitado.** Botão cinza sem explicação é inacessível (não recebe foco, e o motivo some). O aviso é texto puro.
- Sem previsão de abertura (nenhum dia com horário): "**Fechado agora** · sem horário previsto. Não é possível reservar neste ponto agora."

### 5.3 Sem kits (aberto ou fechado)

- No cartão de kits: "Indisponível" + "0 kits disponíveis" em vermelho com o ícone X (5.0). A lista de `/kits` continua com o badge "Sem kits agora".
- `AvisoReserva` com o ícone X: "**Sem kits agora.** Escolha outro ponto ou volte mais tarde." Se o ponto também estiver fechado, vale este aviso (falta de kit é o motivo que não se resolve esperando a abertura); o horário já aparece no resumo.
- O link "Escolher outro ponto", no fim da tela, é a saída. É a "sugestão de outro ponto" da §2.1 do briefing.
- Esta tela **não** conta a barreira "sem opção" (D16): ela é contada só quando a rede inteira está sem kits, na lista.

### 5.4 Kits não informados (`kitsDisponiveis === null`)

- Badge "Kits: não informado" (ícone "?", cinza `nao-informado`). **Nunca** o visual verde.
- `AvisoReserva` com o ícone "?": "**Este ponto não informou os kits.** Escolha outro ponto ou volte mais tarde."
- `podeReservar` já devolve `false` nesse caso.

### 5.5 Banheiro

| Dado | O que aparece |
| --- | --- |
| `possui_banheiro: true` com `recursos_banheiro` | Lista de 7 linhas (4.20), cada uma com nome + `BadgeStatus` |
| Recurso `null` dentro da lista | Badge **"Não informado"** (ícone "?", cinza). Nunca "Disponível" |
| `possui_banheiro: false` (`recursos_banheiro: null`) | `BadgeStatus` indisponível "Sem banheiro" + texto "Este ponto não tem banheiro." + link `BotaoTexto` "Ver pontos com banheiro" → `/banheiros` |
| `possui_banheiro: true` e `recursos_banheiro: null` (dado incompleto) | As 7 linhas com "Não informado" |
| `possui_banheiro` ausente ou `null` | `BadgeStatus` não informado "Banheiro: não informado", sem lista |

Ordem das linhas: **Água corrente** e **Privacidade** primeiro (requisitos essenciais, §2.1 do briefing), depois a ordem do catálogo: Tranca na porta, Sabonete, Papel higiênico, Lixeira, Acessibilidade. A ordem é fixa: **não** reordene por status, para a pessoa achar o recurso sempre no mesmo lugar. Os três estados ficam separados pelo **texto e pelo ícone** de cada linha, mesmo em escala de cinza.

Exemplos do catálogo: ponto 10 (Universidade) tem Acessibilidade `null` → "Não informado"; ponto 02 tem Sabonete e Acessibilidade `false` → "Indisponível"; pontos 04, 07 e 09 não têm banheiro.

### 5.6 Horários (D22)

`<dl>` com três linhas, a partir de `horario_funcionamento`:

| Dia | Valor |
| --- | --- |
| Segunda a sexta | 7h às 19h |
| Sábado | 8h às 12h |
| Domingo | Fechado |

- `00:00–23:59` = "24 horas"; dia `null` = "Fechado".
- A linha do dia de hoje (em São Paulo) leva o sufixo " (hoje)" e fica em negrito. O destaque é texto + peso, nunca só cor.
- Abaixo, em `corpo` `tinta-suave`: "Horário de Brasília."

### 5.7 Id inválido

`/pontos/99` ou `/pontos/abc`:
- `<h1>` "Ponto não encontrado" (foco nele ao chegar), `document.title` "Ponto não encontrado · HerShield".
- Texto: "Este ponto não existe ou saiu da lista."
- `BotaoPrimario` como link: "Ver pontos de apoio" → `/kits`. O "Voltar" continua no topo.
- Nada do resto da tela aparece. Se o id inválido for o mesmo de `hershield.ponto`, o `PontoEscolhidoProvider` já o descarta (`encontrar-kit.md` 1.1).

### 5.8 Carregando e erro (quando houver API)

- Carregando: `<h1>` "Ponto de apoio", texto "Carregando ponto…" e `aria-busy="true"` no `<main>`. Sem animação girando (ou desligada com `motion-reduce`).
- Erro: "Não foi possível carregar o ponto." + `<button>` "Tentar de novo", em `role="alert"`; foco no botão.
- Com a API, o badge usa `disponivel` (`saldo_fisico − reservas_ativas`), nunca o saldo físico.

### 5.9 O estado muda com a tela aberta

- Recalcule `agora` **a cada minuto** (um `setInterval` de 60 s, limpo ao sair da tela). Se o ponto fechar ou abrir enquanto a pessoa olha, o resumo, o aviso e o botão mudam sozinhos.
- Se o botão "Reservar 1 kit" sumir **com o foco nele**, leve o foco ao `AvisoReserva` (`tabIndex={-1}`) e anuncie (8.3). Sem foco nele, só anuncie.
- O contrário (o ponto abre e o botão aparece) é anunciado, mas o foco não se move.

---

## 6. Comportamento de cada controle

| Controle | Elemento | Comportamento |
| --- | --- | --- |
| Voltar | `<a href>` (`Link`) | Destino pela origem (1.2). Não apaga a busca de `/kits`. |
| Reservar 1 kit | `<button type="button">` | Ação, não navegação. Destino final: **P3** (seção 11). Comportamento esperado: um toque envia `POST /api/reservas` com o `id` do ponto; enquanto espera, o texto vira "Reservando…", com `aria-disabled="true"` e cliques extras ignorados (não use `disabled`, que tira o foco do botão); se der certo, abre a tela de reserva; se a API recusar (acabou o último kit, ponto fechou), a tela recarrega o ponto e mostra o aviso 5.2 ou 5.3 com anúncio em `role="alert"`. **O código de retirada nunca vai para a URL**, nem para o `sessionStorage`. Até a tela de reserva existir: o toque leva à rota placeholder da reserva (`EmConstrucao`), sem criar nada. |
| Escolher este ponto | `<button type="button">` (`BotaoSecundario`) | `escolher(id)`. Anuncia "Ponto escolhido: {nome}." O botão some e aparece "Este é o seu ponto escolhido" + "Limpar escolha"; o foco vai para "Limpar escolha". Se outro ponto estava escolhido, ele é substituído sem pedir confirmação (a pessoa pode desfazer na hora). |
| Limpar escolha | `<button type="button">` (`BotaoTexto`) | `limpar()`. Anuncia "Escolha de ponto removida." O foco vai para "Escolher este ponto", que volta a aparecer. |
| Ver pontos com banheiro | `<a href="/banheiros">` (`BotaoTexto`) | Só no estado sem banheiro. |
| Escolher outro ponto | `<a href="/kits">` (`BotaoTexto` variante `destaque`) | Abre a lista com a busca mantida. **Não** limpa a escolha atual. |
| Ver pontos de apoio (id inválido) | `<a href="/kits">` (`BotaoPrimario`) | |
| Tentar de novo (erro) | `<button type="button">` | Recarrega os pontos. |

**Ver não é escolher (D17).** Abrir esta tela não grava nada. Reservar também **não** escolhe o ponto automaticamente; se isso mudar, decide-se na tela de reserva (P3).

O botão do modo discreto troca só o ícone do produto nesta tela, sem perder a rolagem nem o foco.

---

## 7. Regras de dados

- Fonte: `usePontos()` / `src/dados/pontos.ts`. O tipo `PontoApoio` ainda **não** tem o banheiro. O frontend-react acrescenta `banheiro: { possui: boolean | null; recursos: Record<string, boolean | null> | null }`, mapeado de `possui_banheiro` e `recursos_banheiro`, e lê os nomes de `recursos_dos_banheiros.itens` (não fixos no código).
- `true / false / null` → `disponivel / indisponivel / nao_informado`. `null` **nunca** vira disponível.
- Horário calculado com a hora de `America/Sao_Paulo` (`situacaoHorario`), não a do aparelho.
- Sem GPS, sem distância, sem "perto de você" (D14).
- Nada desta tela vai para log ou analytics. O `id` do ponto só sai do aparelho no próprio pedido de reserva.

---

## 8. Teclado, nomes acessíveis e anúncios

### 8.1 Ordem de tabulação (estado 5.1, nenhum ponto escolhido)

| Ordem | Elemento | Tecla |
| --- | --- | --- |
| 1 | Pular para o conteúdo | Enter |
| 2 | Logo | Enter |
| 3 | Botão do modo discreto | Enter ou Espaço |
| 4 | Voltar | Enter |
| 5 | Ver pontos com banheiro (só sem banheiro) | Enter |
| 6 | Reservar 1 kit | Enter ou Espaço |
| 7 | Escolher este ponto (ou Limpar escolha) | Enter ou Espaço |
| 8 | Escolher outro ponto | Enter |

Com o banheiro e os horários acima da reserva (17/12), o link "Ver pontos com banheiro" vem antes de "Reservar 1 kit". Os horários não têm controle. Nos estados 5.2 a 5.4, o item 6 não existe (o aviso é texto, fora da ordem do Tab). Sem `tabIndex` positivo. `<h1>` e `AvisoReserva` têm `tabIndex={-1}` só para foco por código. Ao chegar pela SPA, o foco vai para o `<h1>` (`TituloTela`).

### 8.2 Nomes acessíveis

| Elemento | Nome acessível | Observação |
| --- | --- | --- |
| `<h1>` | "Ponto de apoio: {nome}" | texto visível + `sr-only` |
| Seções | pelo `<h2>` (`aria-labelledby`) | |
| Reservar 1 kit | "Reservar 1 kit" (texto) | Sem `aria-label`. Durante o envio, "Reservando…" e `aria-disabled="true"` |
| Escolher este ponto | "Escolher este ponto" (texto) | Sem `aria-pressed`: o rótulo e o controle mudam, e o estado aparece como texto ("Este é o seu ponto escolhido") |
| Limpar escolha | "Limpar escolha" (texto) | |
| Escolher outro ponto | "Escolher outro ponto" (texto) | Link, não botão: navega |
| Linha de recurso | "{recurso}: {status}" | `<span class="sr-only">: </span>` entre o nome e o badge, para o leitor não emendar "Água corrente Disponível" |
| Passos | `<ol role="list">` com o número visível dentro do `<li>` | `role="list"` porque `list-style: none` tira a semântica de lista no Safari |
| Horários | `<dl>`: `<dt>` dia, `<dd>` horário | "(hoje)" faz parte do texto |
| Ícones | nenhum | todos decorativos |

Nenhum `aria-label` da tela contém termo explícito.

### 8.3 Região `aria-live`

Uma `RegiaoAnuncio` da própria tela (`role="status"`, `aria-live="polite"`, `sr-only`), separada da região do `Layout`. Não anuncia nada ao abrir a tela.

| Gatilho | Texto |
| --- | --- |
| Escolher este ponto | "Ponto escolhido: {nome}." |
| Limpar escolha | "Escolha de ponto removida." |
| O ponto fechou com a tela aberta | "O ponto fechou. Não é possível reservar agora." |
| O ponto abriu com a tela aberta | "O ponto abriu. Já é possível reservar." |
| Reservando | nenhum (o texto do botão muda) |
| API recusou a reserva | `role="alert"`: "Não foi possível reservar. {motivo do aviso}" |
| Erro ao carregar | `role="alert"`: "Não foi possível carregar o ponto." |

Para repetir o mesmo texto, limpe a região antes (`''` → texto), como em `encontrar-kit.md` 8.3.

---

## 9. Rota

| Tela | Rota | Observação |
| --- | --- | --- |
| Esta tela | **`/pontos/:id`** (`rotaPonto(id)` em `src/rotas.ts`) | **Definitiva** (P1 resolvido). O `id` do catálogo é neutro |
| Reserva | pendente (**P3**) | Sugestão neutra: `/reserva`. Nunca o código na URL |

---

## 10. Medidas (estimadas na imagem) e correções

| Elemento | Layout | Especificação |
| --- | --- | --- |
| Margens laterais | 6 px (título, resumo), 22 px (produto, validade, botão) | **16 px em tudo** (D3) |
| Bloco do título | 84 px de altura, texto à esquerda, uma linha | `BlocoTitulo` `esquerda` (4.7) |
| Resumo | 96 px, fundo `#F2E5F9`, raio ≈ 20 px, sem borda | `ResumoPonto` (4.14): fundo `lilas-50`, raio `bloco`, padding 16 px |
| Pino | 18 x 24 px, coral `#FF7063` | 24 px, `pino` `#B92C59` (D8) |
| Endereço | "Rua das Flores, 120, Tinga, Serra Violeta" | "{rua}, {numero}, {bairro}, {cidade}" com os dados fictícios do catálogo v1.4 (D19, 18/12) |
| Horário | "Aberto até 18h", sem ícone | relógio 20 px + D12 |
| Título "Produto disponível" | 22 px, 700 | "Kits neste ponto" (D20), `text-titulo-secao` (22/28, 700) |
| Cartão do produto | 92 px, quadro 92 x 92 `#F8E2FB`, resto `#F9F1FB` | `CartaoProduto` (4.15) |
| Badge | ≈ 32 px, pílula verde | `BadgeStatus` (4.11) |
| Círculos dos passos | 32 px, `#F3D6FD`, número `#700D87` | 32 px, `lilas-200`, número `destaque` |
| Validade | 50 px, `#F7ECF9`, raio ≈ 12 px | `CaixaInfo` (4.17): `superficie`, min-h 48 px |
| Reservar 1 kit | 52 px, `#79219A`, raio ≈ 14 px | `BotaoPrimario` `grande`: `min-h-13` (52 px), `destaque`, raio 14 px |
| Escolher outro ponto | texto 18 px, 700, `#700D87`, sublinhado, ≈ 24 px de altura | `BotaoTexto` `destaque`, **`min-h-11` (44 px)** (correção 1) |

**Correção 1 (alvo de toque).** "Escolher outro ponto" tem cerca de 24 px de altura no layout; o mínimo do projeto é 44 px. A área de toque cresce com padding; o visual do texto não muda.

**Correção 2 (cor fora da paleta).** O pino coral do layout volta a ser `#B92C59` (D8, já decidido).

Nenhuma outra correção de contraste é necessária: todos os pares do layout passam (seção 12).

---

## 11. Divergências entre o layout e o briefing

### Já resolvidas por decisões anteriores

- **Rua do layout** ("Rua das Flores, 120"): substituída pela rua e número fictícios do catálogo v1.4 (decisão da usuária em 18/12). As ruas são nomes neutros de flores e árvores e não correspondem a endereços reais. Na lista de `/kits`, os cartões continuam só com o bairro (D11).
- **"Aberto até 18h"**: vira "**Aberto agora** · fecha às 18h" (D12).
- **Pino coral**: vira `#B92C59` (D8).
- **Margens de 6 px e 22 px**: viram 16 px (D3).
- **Ponto fechado**: sem botão de reserva (P2), estado 5.2.

### Decisões tomadas (D19 a D23)

Todas decididas pela usuária em 17/12, no padrão recomendado. As perguntas ficam registradas abaixo para consulta.

**[decidido] D19. A cidade aparece nesta tela?**
> O layout mostra "Tinga, Serra Violeta". Na lista de pontos, a cidade ficou de fora (decisão de 17/12). Aqui, mostrar o bairro **e** a cidade?
> - **Sim, "Tinga, Serra Violeta" (recomendado)**
> - Não, só "Bairro Tinga"

Decidido pela usuária em 17/12: **sim**, "{bairro}, {cidade}". Motivo: é a tela de conferir para onde ir antes de sair de casa, e o layout já mostra a cidade. Na lista, a cidade continua só nos dados e na busca.

**Alterada pela usuária em 18/12:** com o catálogo v1.4, a linha passa a ser "{rua}, {numero}, {bairro}, {cidade}" (ex.: "Rua das Violetas, 120, Centro, Porto Lilás"), numa linha como no layout, no mesmo estilo (`corpo`, `tinta`). Função `enderecoCompleto` em `src/dados/pontos.ts`; sem rua, volta a "{bairro}, {cidade}".

**[decidido] D20. Qual título acima do número de kits?**
> O layout diz "Produto disponível". Quando o ponto está sem kits, a tela diria "Produto disponível" e logo abaixo "Sem kits agora". Trocar o título?
> - **"Kits neste ponto" em todos os casos (recomendado)**
> - Manter "Produto disponível"

Decidido pela usuária em 17/12: **"Kits neste ponto"**.

**[decidido] D21. Mostrar o banheiro do ponto?**
> O layout não mostra o banheiro, mas o briefing pede os itens (água, sabonete…) com "Disponível / Indisponível / Não informado". Colocar uma seção "Banheiro" abaixo do botão de reservar?
> - **Sim, abaixo do botão de reservar (recomendado)**
> - Não, só na tela "Encontrar banheiro"

Decidido pela usuária em 17/12: **sim**, seção 5.5. **Posição alterada pela usuária em 17/12: logo abaixo do cartão de kits**, antes de "Como retirar" / "Reservar 1 kit" (ou do aviso). Nos pontos sem banheiro (04, 07, 09), o bloco "Sem banheiro" fica nessa mesma posição. Consequência: "Reservar 1 kit" deixa de aparecer sem rolar (no ponto 01, o botão começa a 1408 px do topo em 402 px de largura e a 1598 px em 320 px; a tela visível tem 874 px).

**[decidido] D22. Mostrar os horários da semana?**
> O layout só mostra o horário de hoje. Mostrar também uma tabelinha com segunda a sexta, sábado e domingo?
> - **Sim, no fim da tela (recomendado)**
> - Não, só o horário de hoje

Decidido pela usuária em 17/12: **sim**, seção 5.6. Ajuda principalmente quando o ponto está fechado. **Posição alterada pela usuária em 17/12: logo depois do banheiro**, antes de "Como retirar" / "Reservar 1 kit".

**[removida em 18/12] D23. Onde fica o botão "Escolher este ponto"?**
> Escolher o ponto é uma ação separada (D17), mas o layout não tem esse botão. Colocar logo abaixo de "Reservar 1 kit", com borda clara (como o "Escolher ponto de apoio" da Home)?
> - **Sim, abaixo de "Reservar 1 kit" (recomendado)**
> - Não ter o botão nesta tela (escolher só em "Escolher ponto de apoio")

Decidido pela usuária em 17/12: **sim**, `EscolhaPonto` (4.19), logo abaixo de "Reservar 1 kit".

**[removida pela usuária em 18/12] D23.** "Escolher este ponto", "Limpar escolha" e "Escolher outro ponto" saíram desta tela. Depois de "Reservar 1 kit" (ou do aviso) não há mais ações. As linhas de D23 nas seções 2, 3 e 4 ficam só como histórico.

### Pendências de fluxo

- **P1 (resolvido aqui):** o item 1 da Home com ponto escolhido leva a `/pontos/{id}`, esta tela (seção 1.1).
- **P3 (resolvida em 17/12):** a tela de reserva existe (`docs/telas/reserva.md`). "Reservar 1 kit" cria a reserva simulada e abre `/reserva`. Reservar **não** escolhe o ponto.

---

## 12. Contraste dos pares novos

Calculado com a fórmula de luminância relativa da WCAG. Também em `docs/design-system.md` 6.5.

| Elemento | Frente | Fundo | Razão | Mínimo | Resultado |
| --- | --- | --- | --- | --- | --- |
| Título "Ponto de apoio" | `#21021E` | `#EEDBFB` | 14.80 | 3.0 (grande) | Passa |
| Nome, localização e horário no resumo | `#21021E` | `#F4E8F8` (`#F2E5F9` no layout) | 16.25 (15.89) | 4.5 | Passa |
| Pino no resumo | `#B92C59` | `#F4E8F8` | 4.97 | 3.0 se tiver significado | Passa (decorativo) |
| Relógio | `#35092F` | `#F4E8F8` / `#F9F2F9` | 14.41 / 15.51 | 3.0 | Passa |
| Títulos de seção e passos | `#21021E` | `#F2E2E0` | 15.32 | 4.5 | Passa |
| Ícone do produto no quadro | `#35092F` (`#590E61` no layout) | `#EED7FA` (`#F8E2FB`) | 12.78 (10.40) | 3.0 | Passa (decorativo) |
| Badge disponível / indisponível / não informado | ver 4.11 | | 10.07 / 7.68 / 8.13 | 4.5 | Passa |
| Descrição do kit ("Kit com 4 absorventes" / "Indisponível") | `#21021E` | `#F9F2F9` | 17.49 | 4.5 | Passa |
| "0 kits disponíveis" e ícone X (token `perigo`, 17/12) | `#B3261E` | `#F9F2F9` | 5.94 | 4.5 | Passa |
| Número do passo | `#7B209C` (`#700D87` no layout) | `#EED7FA` (`#F3D6FD`) | 6.22 (7.56) | 4.5 | Passa |
| Texto da validade | `#21021E` | `#F9F2F9` | 17.49 | 4.5 | Passa |
| Reservar 1 kit | `#FFFFFF` | `#7B209C` (`#79219A`) / hover `#57134F` | 8.30 (8.41) / 13.03 | 4.5 | Passa |
| Botão contra o fundo | `#7B209C` | `#F2E2E0` | 6.62 | 3.0 | Passa |
| Anel de foco sobre o fundo | `#411942` | `#F2E2E0` | 11.60 | 3.0 | Passa (afastado 2 px; encostado no botão roxo daria 1.75) |
| "Escolher outro ponto" | `#7B209C` (`#700D87`) | `#F2E2E0` | 6.62 (7.98) | 4.5 | Passa |
| Texto do aviso | `#21021E` | `#F9F2F9` | 17.49 | 4.5 | Passa |
| Ícone X / ? no aviso | `#8A1C1C` / `#4A3F4D` | `#F9F2F9` | 8.44 / 9.05 | 3.0 | Passa |
| Nome do recurso | `#21021E` | `#FFFFFF` | 19.23 | 4.5 | Passa |
| "Horário de Brasília." | `#5C4A60` | `#F2E2E0` | 6.43 | 4.5 | Passa |
| Borda de "Escolher este ponto" | `#C58AD9` | `#F2E2E0` | 2.09 | não exigido | Exceção D7 aceita: o botão sempre tem texto e o foco é o anel afastado |
| Fundos de cartão contra o fundo | `#F4E8F8`, `#F9F2F9` | `#F2E2E0` | 1.06 / 1.14 | não exigido | Decorativos; nenhum é interativo |

Nenhum dos três pares proibidos da marca aparece nesta tela.

---

## 13. Checklist de aceite

- [ ] Com `hershield.ponto = "04"`, o item 1 da Home leva a `/pontos/04` (`href` no próprio link) e o "Voltar" desta tela leva a `/`; vindo de `/kits`, o "Voltar" leva a `/kits` com a busca mantida.
- [ ] Abrir a tela não grava nada em `hershield.ponto` (D17); só "Escolher este ponto" grava.
- [ ] Ponto aberto com kits: "Como retirar", validade e "Reservar 1 kit". Fechado, sem kits ou com kits não informados: aviso em texto + ícone no lugar do botão, **nenhum botão desabilitado**.
- [ ] A validade usa o mesmo número de minutos da API, não um "30" fixo no JSX.
- [ ] O ponto 10 mostra Acessibilidade "Não informado" (cinza, "?"); os pontos 04, 07 e 09 mostram "Este ponto não tem banheiro."; nenhum `null` aparece como "Disponível".
- [ ] No modo discreto, o ícone do produto vira a caixa sem recarregar; nenhum texto, `alt`, `title` ou `aria-label` contém "absorvente" ou "menstrua" (inclusive a descrição da Lixeira, que não aparece).
- [ ] O pino é `#B92C59`; a rua e o número vêm do catálogo (D19, 18/12); não há distância.
- [ ] Tab segue a ordem 8.1, com foco visível em todos; o foco chega ao `<h1>` ("Ponto de apoio: {nome}") ao abrir.
- [ ] Escolher e limpar anunciam e movem o foco para o botão que aparece no lugar.
- [ ] Com a tela aberta na virada do horário (ex.: 18h59 → 19h na UBS Central), o botão some, o aviso aparece e o anúncio sai.
- [ ] `/pontos/99` mostra "Ponto não encontrado" e "Ver pontos de apoio".
- [ ] Todos os alvos têm pelo menos 44 px ("Escolher outro ponto" inclusive); sem rolagem horizontal a 320 px e com zoom de 200%.
- [ ] axe sem violações sérias.
