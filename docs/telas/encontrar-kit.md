# Tela: Encontrar kit (lista de pontos de apoio)

Fonte: `Screens/Find absorbent.png` (402 x 874 px, escala 1x). Tokens e componentes: `docs/design-system.md` (seções 4.6 a 4.12 e 6.4). Home: `docs/telas/home.md`. Cores medidas pixel a pixel; tamanhos marcados como **estimado** vieram da imagem.

Decisões desta tela: **D11 a D18**, todas tomadas pela usuária em 17/12/2026 (seção 11).

---

## 1. Quando a tela aparece (regra de navegação)

Regra definida pela usuária em 17/12/2026: a tela aparece ao tocar em **"Preciso de absorvente"** ("Preciso de um kit" no modo discreto) na Home **apenas se a pessoa ainda não escolheu um ponto de apoio**. Se já houver ponto escolhido, o fluxo segue direto para o ponto.

### 1.1 Onde fica o estado "ponto escolhido"

| Opção | Avaliação |
| --- | --- |
| Só contexto React | Some ao recarregar a página. Insuficiente sozinho |
| URL (`?ponto=04`) | Fica no histórico do navegador depois que a aba fecha e aparece na barra de endereço. **Não usar** |
| **Contexto React + `sessionStorage`** | **Escolhido.** Mesmo padrão do modo discreto. Fica só no aparelho, some ao fechar a aba e nunca vai para o servidor |

Especificação:

- Provider novo `PontoEscolhidoProvider`, no topo da árvore, ao lado do `ModoDiscretoProvider`. Expõe `{ pontoId: string | null, escolher(id), limpar() }`.
- Chave do `sessionStorage`: **`hershield.ponto`**. Valor: **só o `id` do catálogo** (ex.: `"04"`). Nada de nome, bairro, busca digitada, horário de escolha ou qualquer outro dado.
- Ao ler: se o `id` não existir na lista de pontos (catálogo mudou, valor adulterado), **descartar** e remover a chave. Envolver leitura e escrita em `try/catch`, como em `ModoDiscretoContext.tsx` (navegação privada pode bloquear o armazenamento; aí o estado vale só enquanto a página estiver aberta).
- Por que não é dado pessoal: o `id` é de um ponto público e fictício, fica só no aparelho e some com a aba. Mesmo assim, ele **não** vai para log, analytics nem para a API, exceto no próprio pedido de reserva daquele ponto.
- Não grave o texto da busca no `sessionStorage` nem na URL (ver seção 7.1).

### 1.2 Como um ponto é escolhido

- **Nesta tela, "Ver detalhes" não escolhe o ponto.** Ver não é escolher (D17, decidido pela usuária em 17/12). O ponto é escolhido por uma ação explícita, "Escolher este ponto", na tela de detalhe do ponto (próxima tela) ou na tela `/pontos` (D10 da Home).
- `/pontos` ("Escolher ponto de apoio", D10: busca por cidade ou bairro) pode reutilizar os componentes desta tela (`CampoBusca`, `FiltroCheckbox`, `CartaoPonto`), mudando só o título e a ação do cartão.

### 1.3 O que a Home faz

O item 1 do menu continua sendo um `<a href>`. O `href` é calculado na renderização:

| Estado | `href` do item 1 | Resultado |
| --- | --- | --- |
| `pontoId === null` | `/kits` | Abre esta tela |
| `pontoId === "04"` | `/pontos/04` (P1, definido em `detalhe-ponto.md` §1.1) | Abre o detalhe do ponto escolhido |

- Nada de `onClick` com `navigate()` nem redirecionamento dentro de `/kits`: o `href` certo já está no link, então "abrir em nova aba" e leitor de tela mostram o destino real.
- Acesso direto a `/kits` (barra de endereço, voltar do navegador) **sempre mostra esta tela**, mesmo com ponto escolhido. É por aqui que a pessoa troca de ponto.
- Rótulo, ícone e posição do item 1 não mudam com a escolha (as ações e a ordem são iguais em todos os estados).

**P1 (resolvido em 17/12, `docs/telas/detalhe-ponto.md` §1.1):** com ponto escolhido, o item 1 leva ao detalhe do ponto, `/pontos/{id}`, e não direto à reserva.

### 1.4 Como a pessoa limpa a escolha

Na Home, quando `pontoId !== null`, o botão de baixo muda (ver `docs/telas/home.md`, seção 9):

| Estado | Botão de baixo | Abaixo dele |
| --- | --- | --- |
| Sem ponto | "Escolher ponto de apoio" → `/pontos` | nada |
| Com ponto | "Trocar ponto de apoio" → `/pontos`, com uma segunda linha menor: "Escolhido: UBS Central" | `<button>` "Limpar escolha" |

- "Limpar escolha": `<button type="button">`, alvo de 44 px, estilo de link (`BotaoTexto`, design system 4.12). Ao tocar: `limpar()`, aviso na região `aria-live` da Home: **"Escolha de ponto removida."**, e o foco vai para o link "Escolher ponto de apoio", que volta a ser o botão de baixo (o botão "Limpar escolha" deixa de existir, então o foco não pode ficar nele).
- A escolha também some sozinha quando a aba é fechada (`sessionStorage`).
- Os nomes dos pontos do catálogo são neutros ("UBS Central", "Farmácia Solidária"), então a segunda linha não precisa de versão discreta.

---

## 2. Estrutura semântica

```
<a href="#conteudo">Pular para o conteúdo</a>          (Layout, já existe)
<header> logo · divisor · botão do modo </header>      (Cabecalho, já existe)
<main id="conteudo">
  <a href="/"> seta para a esquerda + "Voltar" </a>     LinkVoltar
  <section aria-labelledby="titulo-kits">               BlocoTitulo (variante alinhada à esquerda)
    <h1 id="titulo-kits" tabIndex="-1">Encontrar absorventes | Encontrar kits</h1>
  </section>
  <search>  (ou <form role="search">)                   CampoBusca
    <label for="busca" class="sr-only">Cidade, bairro ou local</label>
    <svg lupa aria-hidden>
    <input id="busca" type="search" placeholder="Cidade, bairro ou local" autocomplete="off" enterkeyhint="search">
    <button type="button" aria-label="Limpar busca"> X </button>   (só quando há texto)
  </search>
  <label> <input type="checkbox" checked> Apenas locais com estoque </label>   FiltroCheckbox
  <section aria-labelledby="titulo-resultados">
    <h2 id="titulo-resultados">2 pontos de apoio</h2>
    <ul>
      <li>
        <article aria-labelledby="ponto-04">            CartaoPonto
          <svg pino aria-hidden>
          <h3 id="ponto-04">Farmácia Solidária</h3>
          <p> Bairro Vila Nova </p>                      (D11)
          <p> relógio + "Aberto agora · fecha às 22h" </p>   LinhaHorario (D12)
          <p> BadgeStatus "10 kits disponíveis" </p>
          <a href="/pontos/04">Ver detalhes<span class="sr-only">: Farmácia Solidária</span></a>   BotaoPrimario
        </article>
      </li>
      …
    </ul>
    (ou AvisoSemOpcao, conforme o estado: seção 5)
  </section>
  <div role="status" aria-live="polite" class="sr-only"> anúncios da tela </div>
</main>
```

- Um único `<h1>`. Contagem em `<h2>`, nomes dos pontos em `<h3>`.
- O cartão inteiro **não** é clicável. A única ação é "Ver detalhes" (evita alvos aninhados e `div onClick`).
- `<search>` é o elemento HTML novo para busca. Se o React ou os testes reclamarem, use `<form role="search" onSubmit={e => e.preventDefault()}>`.
- Largura mínima de 320 px, sem rolagem horizontal, `max-w-md` centralizado (igual à Home). Nada fixo no rodapé.

---

## 3. Textos (modo normal e modo discreto)

Toda linha com termo explícito entra em `src/discreto/termos.ts`. Linhas marcadas "igual" já são neutras e podem ficar fora do dicionário, mas também não podem conter "absorvente", "menstrua…", "fluxo" ou "cólica".

| Chave sugerida | Elemento | Modo normal | Modo discreto |
| --- | --- | --- | --- |
| `kits.titulo` | `<h1>` | Encontrar absorventes | **Encontrar kits** |
| — | `document.title` | Kits · HerShield | igual (já é o valor atual da rota) |
| — | Link de voltar | Voltar | igual |
| — | Rótulo e placeholder da busca | Cidade, bairro ou local | igual |
| — | Botão limpar (nome acessível) | Limpar busca | igual |
| — | Filtro | Apenas locais com estoque | igual |
| — | Contagem (`<h2>`) | 1 ponto de apoio / {n} pontos de apoio | igual |
| — | Bairro (D11) | Bairro {bairro} | igual |
| — | Horário (D12) | Aberto agora · fecha às {hora} / Aberto 24 horas / Fechado agora · abre {quando} às {hora} | igual |
| — | Badge de kits | 1 kit disponível / {n} kits disponíveis / Sem kits agora | igual ("kit" é o próprio termo neutro) |
| — | Botão do cartão | Ver detalhes (+ `sr-only` ": {nome}") | igual |
| — | Sem resultado | Nenhum ponto encontrado para "{busca}". / Confira o nome ou escolha um bairro: | igual |
| — | Sem kits na busca | Os pontos encontrados estão sem kits agora. / Pontos com kits em outros bairros: | igual |
| — | Sem kits em nenhum ponto (D15) | Nenhum ponto tem kits agora. / Volte mais tarde ou fale com o canal de apoio. | igual |
| — | Canal de apoio (D15) | Canal de apoio (simulado) / Este canal é fictício e existe só para a demonstração. | igual |
| — | Botão do aviso | Relatar dificuldade | igual (é o próprio termo discreto de `menu.barreira`) |
| — | Carregando | Buscando pontos… | igual |
| — | Erro | Não foi possível carregar os pontos. / Tentar de novo | igual |
| — | Anúncios `aria-live` | ver seção 8.3 | igual |

Formatos de hora (fuso `America/Sao_Paulo`, via `Intl.DateTimeFormat`): hora cheia "18h", com minutos "22h30". `{quando}`: "hoje", "amanhã" ou o dia da semana por extenso em minúsculas ("segunda"). Horário `00:00–23:59` = "Aberto 24 horas". Dia `null` = fechado no dia.

Linguagem simples: nada de "estabelecimento", "saldo" ou "disponibilidade" na tela.

---

## 4. Ícones

| Uso | Arquivo de origem | Normal | Discreto | Acessibilidade |
| --- | --- | --- | --- | --- |
| Voltar | `Icons/seta-36x36.svg` girado 180° (`rotate-180`) | seta | igual | decorativo, `aria-hidden` (o texto "Voltar" dá o nome) |
| Lupa da busca | `Icons/HerShield-reserva-36x36/buscar.svg` | lupa | igual | decorativo, `aria-hidden` (o `<label>` dá o nome) |
| Limpar busca | `Icons/HerShield-reserva-36x36/limpar.svg` | X | igual | `aria-label="Limpar busca"` no `<button>`, SVG `aria-hidden` |
| Caixa do filtro | `Icons/HerShield-reserva-36x36/filtro-marcado.svg` / `filtro-desmarcado.svg` | quadrado | igual | só visual; o `<input type="checkbox">` real dá o estado |
| Pino do cartão | `Icons/localizacao-36x36.svg` | pino | igual | decorativo (D8 vale aqui também) |
| Horário | `Icons/HerShield-reserva-36x36/relogio.svg` | relógio | igual | decorativo; o texto diz "Aberto agora" ou "Fechado agora" |
| Kits disponíveis | **novo** `Icons/status-disponivel-36x36.svg` | círculo com visto | igual | decorativo; o texto diz o status |
| Sem kits | **novo** `Icons/status-indisponivel-36x36.svg` | círculo com X | igual | decorativo |
| (reservado para banheiros) | **novo** `Icons/status-nao-informado-36x36.svg` | círculo com "?" | igual | decorativo |

- **Nenhum ícone desta tela é explícito**, então nenhum troca no modo discreto. O ícone `absorvente` **não** aparece aqui; o badge usa o ícone de status, e não o de produto, justamente para não precisar de troca.
- Todos viram SVG inline com `currentColor` (padrão de `src/components/IconesMenu.tsx`), porque o badge e a caixa do filtro mudam de cor.
- Os três ícones de status novos já usam `stroke="currentColor"` com `color="#35092F"` na raiz: como `<img>`, saem no roxo-escuro padrão; inline, a classe `text-*` sobrescreve a cor.
- `Icons/HerShield-reserva-36x36/minha-localizacao.svg` **não** é usado (decisão 6 da §8).

---

## 5. Estados da tela

A ordem de cima para baixo (voltar, título, busca, filtro) é igual em todos os estados. Só a seção de resultados muda.

### 5.1 Vazio (sem busca digitada): D14

- Ao abrir, o campo está vazio e a lista já mostra **todos os pontos** que passam pelo filtro (o layout mostra resultados com o campo vazio).
- Ordem: abertos agora primeiro, depois mais kits, depois nome (seção 7.3).
- Motivo de cada cartão: nenhum (D13 removida pela usuária em 18/12). O horário ("Aberto agora" / "Fechado agora") e o selo de kits já trazem a informação.
- Contagem: "{n} pontos de apoio".
- O foco vai para o `<h1>` ao chegar pela SPA (`TituloTela` já faz isso). **Não** dar foco automático ao campo de busca: abriria o teclado do celular e esconderia a lista.

### 5.2 Resultados (busca com pelo menos um ponto)

- Filtragem enquanto digita, com espera de 300 ms depois da última tecla (sem botão "Buscar"). Enter não recarrega nada e mantém o foco no campo.
- Comparação sem acento e sem maiúsculas em `nome`, `bairro` e `cidade` (`normalize('NFD')` + remoção de marcas).
- Busca pela cidade devolve os pontos dela: "Porto Lilás" devolve 4, "Serra Violeta" devolve 4 e "Lagoa Magenta" devolve 2.
- Ordem: seção 7.3 (sem linha de motivo, D13 removida em 18/12).

### 5.3 Sem resultado (a busca não combina com nenhum ponto)

```
Nenhum ponto encontrado para "jardim botanico".
Confira o nome ou escolha um bairro:
[Centro] [Jardim América] [Vila Nova] [Tinga] [Indaiá] [Poiares] [Martim] [Aruan]
```

- Os bairros são `<button type="button">` (alvo de 44 px, 8 px entre eles, quebrando linha). Tocar em um preenche a busca com o bairro, roda a busca na hora e leva o foco ao `<h2>` de resultados (`tabIndex={-1}`).
- A lista de bairros vem dos dados (8 bairros no catálogo), não fixa no código.
- O texto da busca aparece entre aspas só na tela, nunca em log.

### 5.4 Ponto fechado (variante do cartão)

- O ponto **continua na lista**, depois dos abertos.
- Linha de horário: relógio + **"Fechado agora"** em negrito + " · abre amanhã às 7h". Nunca só cor.
- O badge de kits continua igual (o ponto pode ter kits e estar fechado).
- "Ver detalhes" continua ativo: a pessoa pode ver o ponto fechado.
- **Ponto fechado não aceita reserva** (P2, decidido pela usuária em 17/12). Na tela de detalhe e na de reserva, o botão de reservar não aparece para ponto fechado; no lugar, o texto diz quando o ponto abre ("Fechado agora · abre amanhã às 7h"). Não use botão desabilitado sem explicação.

### 5.5 Sem kits

**a) Com o filtro ligado, os pontos da busca estão todos sem kits:**

```
Os pontos encontrados estão sem kits agora.
Pontos com kits em outros bairros:
[cartões dos pontos com kits, na ordem da seção 7.3]
```
O `<h2>` passa a "Pontos com kits em outros bairros". É a "sugestão de outro ponto" da §2.1 do briefing.

**b) Com o filtro desligado:** os pontos sem kits aparecem com o badge **Sem kits agora** (ícone X, fundo `indisponivel-fundo`) e "Ver detalhes" ativo, depois dos que têm kits.

**c) Nenhum ponto da rede tem kits** (com ou sem busca): `AvisoSemOpcao`, D15 e D16.

```
Nenhum ponto tem kits agora.
Volte mais tarde ou fale com o canal de apoio.

Canal de apoio (simulado)
Este canal é fictício e existe só para a demonstração.
[Relatar dificuldade]  → /relatar
```
- O aviso é um `<section aria-labelledby>` com `<h2>`. Sem número de telefone, sem e-mail: inventar contato poderia apontar para um número real (D15).
- A barreira é contada uma vez por visita à tela nesse estado, só como número (D16).

### 5.6 Carregando e erro (quando houver API)

- Carregando: o `<h2>` mostra "Buscando pontos…" e `aria-busy="true"` na seção de resultados. Sem animação girando; se houver, desligada com `motion-reduce`.
- Erro: texto "Não foi possível carregar os pontos." + `<button>` "Tentar de novo". Anúncio em `role="alert"` (bloqueia a tarefa). O foco vai para o botão.
- Enquanto a API não existe, os dados vêm de `catalogo_hershield.json` e o número de kits é `kits_absorventes`. Com a API, o badge mostra **`disponivel`** (`saldo_fisico − reservas_ativas`), nunca o saldo físico.

---

## 6. Comportamento de cada controle

| Controle | Elemento | Comportamento |
| --- | --- | --- |
| Voltar | `<a href="/">` (`Link`) | Vai para a Home. Não usa `history.back()`, porque a pessoa pode ter chegado por link direto. |
| Campo de busca | `<input type="search">` | Filtra com espera de 300 ms. Esc limpa o campo (comportamento nativo do `type="search"`; garantir que funcione também com o `onKeyDown`). Sem `autofocus`. Sem sugestão do navegador (`autocomplete="off"`). |
| Limpar busca | `<button type="button">` | Só aparece quando há texto. Esvazia o campo, volta ao estado vazio, devolve o foco ao campo e anuncia "Busca limpa. {n} pontos de apoio." |
| Filtro | `<input type="checkbox">` dentro de `<label>` | Ligado por padrão. Espaço alterna. Muda a lista na hora (sem espera) e anuncia a nova contagem. A linha inteira é o alvo. |
| Ver detalhes | `<a href="/pontos/{id}">` | Abre o detalhe do ponto (P1). **Não** grava o ponto escolhido (D17). Ao voltar, a busca e o filtro continuam como estavam (7.1). |
| Bairros sugeridos | `<button type="button">` | Preenchem a busca e buscam na hora; foco no `<h2>`. |
| Relatar dificuldade | `<a href="/relatar">` | Abre o relato. Não passa o texto da busca adiante. |
| Tentar de novo | `<button type="button">` | Refaz o pedido à API. |

O botão do modo discreto troca só o `<h1>` nesta tela, sem perder a busca, o filtro nem a posição de rolagem.

---

## 7. Regras de dados

### 7.1 Privacidade

- **Nunca** chamar `navigator.geolocation`, nem oferecer "Usar minha localização".
- O texto da busca **nunca** vai para a URL, para o `sessionStorage` ou `localStorage`, para cookie, para log nem para analytics. Quando a API existir, a busca é filtrada no próprio navegador sobre a lista de `GET /api/pontos` (são 10 pontos), sem mandar o texto digitado ao servidor.
- **Busca mantida ao voltar (decidido pela usuária em 17/12).** Ao voltar de "Ver detalhes" para esta tela, o campo continua preenchido com a mesma busca e o filtro no mesmo estado. A busca fica **só na memória da aba**: um contexto React acima das rotas (ex.: `BuscaPontosProvider`), sem storage e sem URL. Ela some ao recarregar a página ou fechar a aba, e isso é aceito.
- Ao voltar, **não** anunciar a contagem de novo na região `aria-live` (não houve ação da pessoa) e levar o foco ao `<h1>`, como em qualquer chegada pela SPA.
- "Limpar busca" e o "Voltar" para a Home continuam funcionando como antes; o "Voltar" **não** apaga a busca da memória.

### 7.2 Status

- O badge de kits tem só dois estados nesta tela: com kits (`disponivel`) e sem kits (`indisponivel`). Se a API devolver o número como desconhecido (`null`), mostrar **"Kits: não informado"** com o ícone `status-nao-informado` e o visual neutro. **Nunca** tratar desconhecido como disponível, nem esconder o ponto achando que tem kits.
- "Aberto agora / Fechado agora" calculado no navegador com a hora de `America/Sao_Paulo`, não a do aparelho.

### 7.3 Ordem e proximidade simulada (D14, decidida; D13 removida em 18/12)

O catálogo não tem coordenadas, e o app não sabe onde a pessoa está. A "proximidade" é só a relação com o bairro buscado:

1. **Nível de proximidade:** pontos do bairro buscado ("No bairro buscado") ou, se a busca for o nome de uma cidade, pontos dessa cidade ("Na cidade buscada"); pontos cujo nome combina com a busca ("Nome parecido com a busca"); demais pontos ("Em outro bairro"). Sem busca, todos ficam no mesmo nível.
2. Dentro de cada nível: aberto agora antes de fechado.
3. Depois: com kits antes de sem kits; mais kits antes de menos.
4. Desempate: nome em ordem alfabética.

Nunca mostrar distância em metros ou minutos: seria inventar um dado que o app não tem.

---

## 8. Teclado, nomes acessíveis e anúncios

### 8.1 Ordem de tabulação (estado com resultados)

| Ordem | Elemento | Tecla |
| --- | --- | --- |
| 1 | Pular para o conteúdo | Enter |
| 2 | Logo | Enter |
| 3 | Botão do modo discreto | Enter ou Espaço |
| 4 | Voltar | Enter |
| 5 | Campo de busca | digitação; Esc limpa |
| 6 | Limpar busca (só com texto) | Enter ou Espaço |
| 7 | Filtro "Apenas locais com estoque" | Espaço |
| 8… | "Ver detalhes" de cada cartão, na ordem da lista | Enter |

Estado sem resultado: depois do filtro vêm os botões de bairro, na ordem visual. Estado sem opção: depois do filtro vem "Relatar dificuldade". Sem `tabIndex` positivo. `<h1>` e `<h2>` têm `tabIndex={-1}` só para foco por código.

### 8.2 Nomes acessíveis

| Elemento | Nome acessível | Observação |
| --- | --- | --- |
| Voltar | "Voltar" (texto) | seta `aria-hidden` |
| Campo | "Cidade, bairro ou local" (`<label class="sr-only">`) | O placeholder não basta como rótulo, porque some ao digitar. Rótulo igual ao placeholder para quem usa comando de voz |
| Limpar | `aria-label="Limpar busca"` | único botão só com ícone da tela |
| Filtro | "Apenas locais com estoque" (texto do `<label>`) + estado nativo "marcado" | não usar `aria-pressed` |
| Cartão | `<article aria-labelledby="ponto-{id}">` → nome do ponto | |
| Ver detalhes | "Ver detalhes: {nome}" (texto visível + `<span class="sr-only">`) | Evita 10 links iguais "Ver detalhes" na lista de links do leitor. Começa pelo texto visível (critério 2.5.3) |
| Ícones | nenhum | todos decorativos: `aria-hidden="true"` e `focusable="false"` |

Nenhum `aria-label` da tela contém termo explícito, então o leitor de tela não denuncia nada no modo discreto. O único texto que muda é o `<h1>`, e ele é lido pelo próprio texto.

### 8.3 Regiões `aria-live`

Uma região `role="status"` (`aria-live="polite"`, `sr-only`) **da própria tela**, separada da região do `Layout` (que anuncia a troca de modo). Ela **não** anuncia nada ao carregar a tela, só depois de uma ação da pessoa.

| Gatilho | Texto anunciado |
| --- | --- |
| Busca termina (após 300 ms) com resultados | "{n} pontos de apoio." |
| Busca sem resultado | "Nenhum ponto encontrado." |
| Busca só com pontos sem kits | "Os pontos encontrados estão sem kits agora. Veja pontos em outros bairros." |
| Nenhum ponto da rede com kits | "Nenhum ponto tem kits agora." |
| Filtro ligado ou desligado | "{n} pontos de apoio." |
| Limpar busca | "Busca limpa. {n} pontos de apoio." |
| Erro da API | `role="alert"`: "Não foi possível carregar os pontos." |

Repetir o mesmo texto não é anunciado de novo pelos leitores: se a contagem não mudou, limpe a região e escreva de novo no próximo ciclo (`''` → texto).

---

## 9. Rota

| Tela | Rota | Observação |
| --- | --- | --- |
| Esta tela | **`/kits`** (já existe em `src/rotas.ts`) | Neutra, igual nos dois modos |
| Detalhe do ponto | `/pontos/:id` (definitiva; `docs/telas/detalhe-ponto.md`) | O `id` do catálogo é neutro |

`document.title`: "Kits · HerShield" nos dois modos. Nunca `/absorventes` nem "Absorventes" no título da aba.

---

## 10. Medidas (estimadas na imagem) e correções obrigatórias

| Elemento | Layout | Especificação |
| --- | --- | --- |
| Link Voltar | texto 18 px, seta 24 px | `min-h-11` (44 px), `px-2`, raio 8 px para o anel de foco |
| Bloco do título | ≈ 83 px de altura, texto à esquerda, 2 linhas | `BlocoTitulo` variante `esquerda`: padding 20 px 36 px, `titulo-tela` (36/42, 800) |
| Campo de busca | 48 px de altura, raio ≈ 14 px, borda `#C6A3DF` | 48 px, raio 14 px, **borda 2 px `roxo-400` `#A65BC0`** (correção 1) |
| Linha do filtro | 44 px, fundo `#F4E8F8`, caixa de 26 px | `min-h-12` (48 px), caixa de 24 px, raio 12 px |
| Contagem | 18 px, negrito | `text-botao` (18/24, 700), margem superior 24 px |
| Cartão | ≈ 176 px, raio ≈ 14 px, borda 2 px `#D4B3E5`, 16 px entre cartões | padding 16 px, raio `cartao` (16 px), gap interno 4 px nas linhas de texto e 12 px antes do botão |
| Badge | 32 px de altura, pílula | `min-h-8`, `px-3`, ícone 20 px + 6 px + texto 16 px negrito |
| Ver detalhes | **30 px de altura** | **`min-h-11` (44 px)** (correção 2) |

**Correção 1 (falha WCAG 1.4.11).** A borda do campo `#C6A3DF` tem 2.16:1 contra o branco e 1.72:1 contra o fundo, e o branco do campo contra o fundo da página tem só 1.26:1. Sem borda visível, não dá para ver onde está o campo. Use `#A65BC0` (4.30 / 3.43). Diferente do botão "Escolher ponto de apoio" (D7), o campo vazio não tem texto que o identifique além do placeholder, então aqui a borda é necessária e a correção continua obrigatória.

**Correção 2 (alvo de toque).** "Ver detalhes" tem 30 px de altura no layout; o mínimo do projeto é 44 px.

---

## 11. Divergências entre o layout e o briefing (decisões tomadas)

Todas decididas pela usuária em 17/12/2026.

**[decidido] D11, endereço e nomes.** O layout mostra "Centro Comunitário Ipê, Rua das Flores, 120" e "Espaço Aurora, Rua do Sol, 45", que não existem no catálogo (ele só tem `nome`, `bairro` e `cidade`). Valor final: mostrar o `nome` do catálogo e **só o bairro** ("Bairro {bairro}"), **sem rua inventada**. Rua inventada para ponto fictício poderia coincidir com um endereço real. A cidade entra só nos dados e na busca, não no cartão. **Atualizada em 18/12:** o catálogo v1.4 trouxe rua e número fictícios (nomes neutros de flores e árvores, sem correspondência com endereços reais). Eles aparecem só no detalhe do ponto (D19 em `detalhe-ponto.md`); o cartão da lista continua só com "Bairro {bairro}".

**[decidido] D12, horário.** O layout mostra "Aberto até 18h"; o briefing (§2.1) pede o estado e o próximo horário. Valor final: relógio + "**Aberto agora** · fecha às 18h" / "**Fechado agora** · abre amanhã às 7h" / "**Aberto 24 horas**".

**[removida em 18/12] D13, por que o ponto aparece.** Valor final: uma linha curta abaixo do horário, em `corpo` 16 px na cor `tinta-suave`: "No bairro buscado", "Na cidade buscada" (busca pelo nome da cidade, aprovado), "Nome parecido com a busca", "Em outro bairro". **Removida pela usuária em 18/12:** primeiro saiu "Aberto agora e com kits" (lista sem busca); no mesmo dia, a usuária pediu para tirar a linha inteira. Os cartões não mostram nenhum motivo, com ou sem busca. A ordem por proximidade simulada (D14) continua igual: o nível (bairro, nome, cidade, outro bairro) é calculado só para ordenar.

**[decidido] D14, lista ao abrir e proximidade simulada.** Valor final: ao abrir, listar todos os pontos que passam pelo filtro. A ordem é **bairro buscado primeiro, depois abertos agora, depois mais kits**, com desempate pelo nome (seção 7.3). **Sem distância** em metros ou minutos e sem mapa de "bairros vizinhos".

**[decidido] D15, canal de apoio simulado.** Valor final: aviso com título "Canal de apoio (simulado)", a frase "Este canal é fictício e existe só para a demonstração." e o botão **"Relatar dificuldade"** (`/relatar`). **Sem contato inventado** (telefone, e-mail ou endereço).

**[decidido] D16, como contar a barreira "sem opção".** Valor final: conta **só o número** de tentativas sem opção. Quando a tela entra no estado 5.5c, o front envia **uma vez por visita** `POST /api/tentativas-sem-opcao` com corpo `{ "necessidade": "kit" }`, **sem o texto da busca, sem bairro e sem identificador**. O endpoint fica com backend-php e orquestrador; enquanto a API não existir, o front não envia nada.

**[decidido] D17, "Ver detalhes" escolhe o ponto?** Valor final: **não escolhe**, só mostra. A escolha é a ação explícita "Escolher este ponto", na tela de detalhe ou em `/pontos`.

**[decidido] D18, rótulo da busca.** Valor final: **rótulo oculto** (`<label class="sr-only">`) com o mesmo texto do placeholder, **sem rótulo visível**. É suficiente para AA (3.3.2 e 4.1.2), e o rótulo igual ao placeholder atende ao 2.5.3.

**[decidido] Busca mantida ao voltar.** Ao voltar de "Ver detalhes", a busca continua preenchida, só na memória da aba (seção 7.1).

Pontos do layout que **já seguem** o briefing: não há botão de GPS nem "usar minha localização"; a busca aceita cidade, bairro ou nome do local; "kits" e "estoque" são neutros.

### Pendências de fluxo

- **P1 (resolvido):** o item 1 da Home com ponto escolhido leva a `/pontos/{id}`, a tela de detalhe do ponto (`docs/telas/detalhe-ponto.md` §1.1).
- **P2 (decidido pela usuária em 17/12):** ponto fechado **não** aceita reserva. Ver seção 5.4.

---

## 12. Contraste dos pares novos

Calculado com a fórmula de luminância relativa da WCAG. Detalhe também em `docs/design-system.md`, seção 6.4.

| Elemento | Frente | Fundo | Razão | Mínimo | Resultado |
| --- | --- | --- | --- | --- | --- |
| "Voltar" e seta | `#21021E` / `#35092F` | `#F2E2E0` | 15.32 / 13.59 | 4.5 / 3.0 | Passa |
| Título "Encontrar absorventes" | `#21021E` | `#EEDBFB` | 14.80 | 3.0 (grande) | Passa |
| Placeholder | `#786A7D` | `#FFFFFF` | 5.05 | 4.5 | Passa |
| Texto digitado, lupa e X | `#21021E` / `#35092F` | `#FFFFFF` | 19.23 / 17.05 | 4.5 / 3.0 | Passa |
| Borda do campo (layout) | `#C6A3DF` | `#FFFFFF` / `#F2E2E0` | 2.16 / 1.72 | 3.0 | **Falha** → correção 1 |
| Borda do campo (corrigida) | `#A65BC0` | `#FFFFFF` / `#F2E2E0` | 4.30 / 3.43 | 3.0 | Passa |
| Texto do filtro | `#21021E` | `#F4E8F8` | 16.25 | 4.5 | Passa |
| Caixa do filtro (borda e fundo marcado) | `#7B209C` (`#792190` no layout) | `#F4E8F8` | 7.02 (7.29) | 3.0 | Passa |
| Visto branco na caixa marcada | `#FFFFFF` | `#7B209C` | 8.30 | 3.0 | Passa |
| Contagem | `#21021E` | `#F2E2E0` | 15.32 | 4.5 | Passa |
| Nome, bairro, horário | `#21021E` | `#FFFFFF` | 19.23 | 4.5 | Passa |
| Badge "kits disponíveis" (texto e ícone) | `#004300` | `#CDF9DA` | 10.07 | 4.5 | Passa |
| Badge "Sem kits agora" | `#8A1C1C` | `#FDE4E4` | 7.68 | 4.5 | Passa |
| Badge "não informado" | `#4A3F4D` | `#EDE6EE` | 8.13 | 4.5 | Passa |
| "Ver detalhes" | `#FFFFFF` | `#7B209C` (`#79219A` no layout) | 8.30 (8.41) | 4.5 | Passa |
| Botão contra o cartão | `#7B209C` | `#FFFFFF` | 8.30 | 3.0 | Passa |
| Anel de foco do botão (sobre o cartão) | `#411942` | `#FFFFFF` | 14.56 | 3.0 | Passa, com o afastamento de 2 px |
| Anel de foco encostado no botão | `#411942` | `#7B209C` | 1.75 | 3.0 | Falharia: afastamento de 2 px obrigatório |
| Pino | `#B92C59` | `#FFFFFF` | 5.89 | 3.0 se tiver significado | Passa (D8, decidido pela usuária em 17/12) |
| Borda do cartão | `#D4B3E5` | `#FFFFFF` / `#F2E2E0` | 1.85 / 1.47 | não exigido | Cartão não é interativo; o botão tem contraste próprio |
| Fundo do filtro contra o fundo | `#F4E8F8` | `#F2E2E0` | 1.06 | não exigido | A caixa marcada (7.02) identifica o controle |

Nenhum dos três pares proibidos da marca aparece nesta tela.

---

## 13. Checklist de aceite

- [ ] Com `sessionStorage` vazio, o item 1 da Home leva a `/kits`; com `hershield.ponto = "04"`, leva a `/pontos/04`. O `href` aparece no próprio link.
- [ ] `hershield.ponto` guarda só o `id`; valor inválido é descartado; "Limpar escolha" remove a chave, anuncia e leva o foco ao "Escolher ponto de apoio".
- [ ] No modo discreto, o `<h1>` vira "Encontrar kits" sem recarregar, e nenhum texto, `alt` ou `aria-label` contém "absorvente" ou "menstrua".
- [ ] Nenhuma chamada a `navigator.geolocation`; o texto da busca não aparece na URL, no armazenamento nem nas requisições.
- [ ] Os estados 5.1 a 5.6 aparecem com os textos da seção 3.
- [ ] "Fechado agora" e "Sem kits agora" são lidos e vistos como texto + ícone; "não informado" nunca aparece como disponível.
- [ ] Tab percorre os elementos na ordem da seção 8.1, com foco visível em todos; Esc limpa a busca.
- [ ] Os anúncios da seção 8.3 saem só depois de uma ação, não ao abrir a tela.
- [ ] Todos os alvos têm pelo menos 44 px ("Ver detalhes" inclusive); sem rolagem horizontal a 320 px e com zoom de 200%.
- [ ] A borda do campo de busca é `#A65BC0`; o pino do cartão é `#B92C59`.
- [ ] Ao voltar de "Ver detalhes", a busca e o filtro continuam como estavam, sem nada no storage nem na URL; recarregar a página limpa a busca.
- [ ] Ponto fechado não oferece reserva.
- [ ] Os links "Ver detalhes" têm nomes diferentes para o leitor de tela.
- [ ] axe sem violações sérias.
