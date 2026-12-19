# Design system do HerShield

Versão 0.4, de 17/12/2026. A v0.1 foi extraída da primeira tela (`Screens/Home.png`, 402 x 874 px, escala 1x); a v0.2 acrescenta os tokens e componentes de `Screens/Find absorbent.png` (seções 1.3, 4.6 a 4.13 e 6.4); a v0.3 registra as decisões D1 a D18, todas fechadas pela usuária em 17/12/2026 (resumo na seção 9); a v0.4 acrescenta a tela de detalhe do ponto (`Screens/Support Place details.png`: seções 1.4, 4.14 a 4.21 e 6.5), o foco sem afastamento do campo de busca (4.8) e as decisões D19 a D23, decididas pela usuária em 17/12/2026 (seção 9.1). As cores foram medidas pixel a pixel na imagem. Tamanhos de fonte, raios e alguns espaçamentos foram **estimados** pela imagem e estão marcados assim; confira se aparecer o arquivo-fonte do layout.

Tokens em JSON: `docs/design-tokens.json`. Especificação da Home: `docs/telas/home.md`.

Itens marcados com **[decidido]** foram decididos pela usuária em 17/12/2026. Não há decisões pendentes: as da tela de detalhe do ponto, D19 a D23, também foram decididas pela usuária em 17/12 (seção 9.1 e `docs/telas/detalhe-ponto.md` §11).

---

## 1. Cores

### 1.1 Cores da marca

| Token | Hex | Onde aparece na Home |
| --- | --- | --- |
| `marca-berinjela` | `#411942` | "Shield" no logo e parte escura do escudo. Também é a cor do anel de foco |
| `marca-ameixa` | `#57134F` | Não aparece na Home. Hover e ativo do `BotaoPrimario` (4.12) |
| `marca-framboesa` | `#B92C59` | "Her" no logo e pino de localização (token `pino`, D8) |
| `marca-rosa` | `#CA3C6D` | Parte clara do escudo no logo |

Na Home, as cores da marca aparecem no logo e no pino de localização (D8). O restante usa uma família de lilases e roxos que não está na paleta da marca (seção 1.2).

### 1.2 Cores de interface (medidas na Home)

| Token | Hex | Uso | Relação com a marca |
| --- | --- | --- | --- |
| `fundo` | `#F2E2E0` | Fundo da página | Neutro rosado, derivado do rosa da marca |
| `superficie` | `#F9F2F9` | Cartões do menu | Neutro lilás claro |
| `branco` | `#FFFFFF` | Botão "Escolher ponto de apoio" | — |
| `lilas-100` | `#EEDBFB` | Bloco do título "Como podemos ajudar?" | Tinta clara do roxo |
| `lilas-200` | `#EED7FA` | Quadro do ícone nos cartões | Tinta clara do roxo |
| `roxo-300` | `#C58AD9` | Borda do botão secundário (token `borda-secundario`, D7) | Tom médio do roxo |
| `roxo-400` | `#A65BC0` | Quadro do ícone no estado interativo do item do menu (token `destaque-quadro`) | Tom médio do roxo |
| `roxo-700` | `#7B209C` | Fundo do item do menu em hover, toque e foco (token `destaque`, D1 e D6) | Fora da marca, mantido pela usuária (D1). O tom da marca mais próximo é `#57134F` |
| `tinta` | `#21021E` | Texto principal (o layout usa `#21021E` no título e `#280226` nos cartões; unificado em `#21021E`) | Quase preto, puxado para a berinjela |
| `icone` | `#35092F` | Traço dos ícones escuros e das setas (é a cor dos SVGs em `Icons/`) | — |
| `icone-suave` | `#3D3145` | Ícones de olho do cabeçalho (cor de `olho-normal.svg` e `olho-riscado.svg`) | — |
| `divisor` | `#D3C2D4` | Traço vertical do cabeçalho, decorativo | — |
| `pino` | `#B92C59` (= `marca-framboesa`) | Pino de localização (D8). Os arquivos `Icons/localizacao-36x36.svg` e `Icons/HerShield-reserva-36x36/localizacao.svg` foram recoloridos para `#B92C59`; no app, o pino é SVG inline (`PinoLocalizacao`) na cor `pino` | Cor da marca. O coral do layout saiu da paleta |

### 1.3 Cores novas da tela "Encontrar kit"

Medidas em `Screens/Find absorbent.png` (v0.2). Especificação da tela: `docs/telas/encontrar-kit.md`.

| Token | Hex | Uso | Origem |
| --- | --- | --- | --- |
| `lilas-50` | `#F4E8F8` | Fundo da linha do filtro | Medido |
| `borda-campo` | `#A65BC0` (= `roxo-400`) | Borda do campo de busca | **Correção**: o layout usa `#C6A3DF` (2.16:1), que falha WCAG 1.4.11 |
| `borda-cartao` | `#D4B3E5` | Borda dos cartões de ponto (decorativa) | Medido |
| `tinta-suave` | `#5C4A60` | Texto secundário (linha "por que aparece", D13) | Proposto (8.07:1 sobre branco) |
| `placeholder` | `#786A7D` | Placeholder do campo de busca | Medido (5.05:1 sobre branco) |
| `disponivel-fundo` / `disponivel-texto` | `#CDF9DA` / `#004300` | Badge "kits disponíveis" e, depois, recurso disponível | Medido |
| `indisponivel-fundo` / `indisponivel-texto` | `#FDE4E4` / `#8A1C1C` | Badge "Sem kits agora" e recurso indisponível | Proposto |
| `nao-informado-fundo` / `nao-informado-texto` | `#EDE6EE` / `#4A3F4D` | Recurso ou kits "não informado" | Proposto; propositalmente cinza, longe do verde de "disponível" |
| `perigo` | `#B3261E` | "0 kits disponíveis" e o ícone X no cartão de kits do detalhe (pedido da usuária em 17/12) | 5.94:1 sobre `superficie` `#F9F2F9` (o fundo real do cartão), 6.54:1 sobre branco, 5.21:1 sobre o fundo `#F2E2E0`. Só para texto/ícone de estado ruim, sempre com texto e ícone juntos, nunca como única pista. Não usar sobre `lilas-200` em texto pequeno sem recalcular (4.90:1) |

O botão "Ver detalhes" (`#79219A`) e a caixa do filtro (`#792190`) do layout diferem de `roxo-700` `#7B209C` por arredondamento do export; use `destaque` / `roxo-700`.

### 1.4 Cores da tela "Detalhe do ponto"

Medidas em `Screens/Support Place details.png` (v0.4). Especificação: `docs/telas/detalhe-ponto.md`. As cores do layout ficam muito perto de tokens que já existem e foram unificadas, como já se fez com `#280226` → `tinta`. O único token novo é `perigo` (1.3), criado por pedido da usuária em 17/12 para o "0 kits disponíveis" em vermelho.

| Medida no layout | Onde | Token usado | Contraste do texto sobre ele |
| --- | --- | --- | --- |
| `#F2E5F9` | Fundo do resumo do ponto | `lilas-50` `#F4E8F8` | `tinta` 16.25 |
| `#F9F1FB` | Cartão do produto | `superficie` `#F9F2F9` | `tinta` 17.49 (descrição do kit), `perigo` 5.94 ("0 kits disponíveis") |
| `#F8E2FB` | Quadro do ícone do produto | `lilas-200` `#EED7FA` | `icone` 12.78 |
| `#F3D6FD` | Círculo do número dos passos | `lilas-200` `#EED7FA` | `destaque` 6.22 |
| `#F7ECF9` | Caixa "Reserva válida por…" | `superficie` `#F9F2F9` | `tinta` 17.49 |
| `#700D87` | Número dos passos e link "Escolher outro ponto" | `destaque` `#7B209C` | 6.62 sobre o fundo |
| `#590E61` | Traço do ícone do produto | `icone` `#35092F` | 12.78 sobre `lilas-200` |
| `#79219A` | Botão "Reservar 1 kit" | `destaque` `#7B209C` | branco 8.30 |
| `#FF7063` | Pino | `pino` `#B92C59` (D8) | 4.97 sobre `lilas-50` |

**[decidido] D1, roxo do destaque.** Decidido pela usuária em 17/12/2026: o estado interativo usa **`#7B209C`**, o roxo do layout (8.30:1 com texto branco), mesmo fora da paleta da marca. `#57134F` não é usado como destaque; fica só no hover do `BotaoPrimario`.

---

## 2. Tipografia

- **Família:** Nunito, identificada pelos terminais arredondados, pelo "a" de dois andares e pelo formato do "?". Fonte livre (OFL) no Google Fonts. Pilha: `Nunito, ui-sans-serif, system-ui, sans-serif`. Carregue só os pesos 400, 500, 700 e 800 e use `font-display: swap`, porque a usuária pode estar com sinal fraco. **[decidido] D2:** a usuária confirmou a **Nunito** em 17/12/2026.
- Tamanhos em `rem`, sem bloquear o zoom.

| Estilo | Tamanho | Altura de linha | Peso | Onde | Medição |
| --- | --- | --- | --- | --- | --- |
| `titulo-tela` | 2.25rem (36 px) | 2.625rem (42 px) | 800 | "Como podemos ajudar?" | Estimado (altura do "C" ≈ 26 px; entrelinha medida ≈ 41 px) |
| `rotulo-menu` | 1.25rem (20 px) | 1.5rem (24 px) | 700 | Rótulos dos 5 itens | Estimado (maiúscula ≈ 14 px; entrelinha medida 24 px) |
| `botao` | 1.125rem (18 px) | 1.5rem | 700 | "Escolher ponto de apoio" | Estimado |
| `cabecalho` | 0.875rem (14 px) | 1.25rem | 500 | "Modo discreto" / "Modo normal" | Estimado |
| `corpo` | 1rem (16 px) | 1.5rem | 400 | Demais telas (não aparece na Home) | Padrão proposto |
| `titulo-secao` | 1.375rem (22 px) | 1.75rem (28 px) | 700 | `<h2>` das seções do detalhe do ponto ("Kits neste ponto", "Indisponível", "0 kits disponíveis", "Como retirar", "Banheiro", "Horários") | Estimado em `Support Place details.png` |

Rótulos longos quebram em duas linhas ("Tenho dúvidas sobre / sintomas"). Não corte com reticências.

---

## 3. Espaçamento, raios e sombras

| Medida | Valor | Origem |
| --- | --- | --- |
| Margem lateral da página | 16 px | **Decidido (D3).** O layout usa 6 px no bloco do título e nos cartões e 19 px no botão de baixo |
| Altura do cabeçalho | ≈ 90 px, conteúdo centrado em y ≈ 45 | Medido |
| Cabeçalho → bloco do título | 24 px | Medido |
| Altura do bloco do título | 148 px (título centrado) | Medido |
| Bloco do título → menu | 24 px | Medido (25 px) |
| Altura mínima do item do menu | 68 px | Medido |
| Espaço entre itens | 16 px | Medido |
| Padding interno do item | 12 px à esquerda, 16 px à direita | Medido / estimado |
| Quadro do ícone | 56 x 56 px, ícone de 32 px | Quadro medido, ícone estimado |
| Quadro do ícone → texto | 12 px | Medido |
| Menu → botão secundário | 60 px | Medido |
| Altura do botão secundário | 56 px, borda de 2 px | Medido |

**[decidido] D3, margem lateral.** Decidido pela usuária em 17/12/2026: **16 px em tudo** (bloco do título, cartões, botões e campo de busca), o que ainda cabe em 320 px de largura. Os 6 px e 19 px do layout eram inconsistência do mock.

| Raio | Valor (estimado pela curva do canto) |
| --- | --- |
| Item do menu | 16 px |
| Bloco do título | 20 px |
| Quadro do ícone | 14 px |
| Botão secundário | 16 px |
| Hover do botão do cabeçalho | pílula (9999 px) |

**Sombras:** nenhuma. A Home separa os elementos só por cor de fundo. Mantenha assim; isso também economiza processamento em aparelho simples.

---

## 4. Componentes

Todos os componentes seguem estas regras:
- **Foco:** `focus-visible:outline-[3px] outline-offset-2 outline-marca-berinjela`. Com o afastamento de 2 px, o anel fica sobre o fundo da página (11.60:1) ou sobre branco (14.56:1). Nunca use `outline: none` sem substituto. **Única exceção:** o campo de busca, com foco colado na borda (4.8, decidido pela usuária em 17/12).
- **Alvo de toque:** no mínimo 44 x 44 px.
- **Movimento:** transição de cor de até 150 ms, desligada com `motion-reduce:transition-none`. Sem escala nem deslocamento.
- **Ícones:** quando o texto ao lado já diz o que o ícone significa, o ícone é decorativo (`alt=""` e `aria-hidden="true"`). Assim o leitor de tela nunca lê "absorvente" no modo discreto.

### 4.1 Cabeçalho (`Cabecalho`)

- `<header>` com o logo à esquerda, divisor vertical e botão do modo discreto à direita, no fundo da página. Aparece em **todas** as telas públicas.
- **Logo:** `HerShield-Logo.svg` (raiz do repositório), ≈ 144 x 32 px (estimado). É um link `<a href="/">` com `<img alt="HerShield, página inicial">`. Foco no próprio link, com raio de 8 px.
- **Divisor:** `#D3C2D4`, 1 px x 24 px, decorativo (`aria-hidden="true"`). O contraste de 1.35:1 não importa porque ele não transmite informação.
- **[decidido] D4:** decidido pela usuária em 17/12/2026: o **mesmo logo nos dois modos**. A gota branca do escudo é estilizada e faz parte da marca; não existe variante discreta do logo.

### 4.2 Botão do modo discreto (`BotaoModoDiscreto`)

O botão mostra a **ação**, não o estado:

| Modo atual | Ícone | Texto | Ao tocar |
| --- | --- | --- | --- |
| Normal | `Icons/olho-riscado.svg` | Modo discreto | Ativa o modo discreto |
| Discreto | `Icons/olho-normal.svg` | Modo normal | Volta aos textos e ícones originais |

- `<button type="button">`, ícone de 24 px (`aria-hidden="true"`) + texto `cabecalho` em `tinta`.
- Caixa de toque: `min-h-11` (44 px), `px-3`, `gap-2`, `rounded-full`.
- Estados: padrão sem fundo; **hover** `bg-lilas-100`; **ativo** `bg-lilas-200`; **foco** anel padrão.
- A troca é imediata, sem recarregar e sem confirmação.
- Não use os pares `modo-discreto.svg`/`modo-normal.svg` nem `modo-discreto-36x36.svg` no cabeçalho, para não misturar estilos.
- **[decidido] D5, nome acessível e anúncio.** Decidido pela usuária em 17/12/2026:
  - o nome acessível é o texto visível, que mostra a ação ("Modo discreto" / "Modo normal");
  - **sem `aria-pressed`**. A WAI-ARIA (APG, padrão *Button*) diz que o rótulo de um botão de alternância não deve mudar quando o estado muda. Como o README exige que o rótulo mostre a ação e mude, usar os dois faria o leitor dizer "Modo normal, botão de alternância, pressionado", sem deixar claro qual modo está ativo;
  - depois do toque, a região `aria-live="polite"` do `Layout` anuncia um aviso curto: **"Textos discretos ativados"** ou **"Textos originais ativados"**. Os avisos são neutros e ficam fora do dicionário;
  - o foco continua no botão.

### 4.3 Bloco de título (`BlocoTitulo`)

- `<h1>` em `titulo-tela`, centralizado, cor `tinta`, sobre `lilas-100`, raio de 20 px, padding vertical de 32 px.
- Não é interativo. Recebe `tabIndex={-1}` para o foco programático quando a usuária chega à tela pela navegação da SPA.

### 4.4 Item do menu (`ItemMenu`)

Linha clicável com quadro de ícone, rótulo e seta. É **navegação**, então use `<a href>` (ou `<Link>` do router), nunca `div onClick`. O elemento inteiro é a área de toque.

Estrutura: `[quadro 56 px com ícone 32 px] 12 px [rótulo, ocupa o resto] [seta 32 px]`.

Há **uma só variante**: os 5 itens da Home são iguais em repouso e ganham o mesmo visual roxo quando a usuária interage com eles (D6, decidida pela usuária em 17/12/2026). Não existe mais a variante "destaque" fixa.

| Estado | Quando | Fundo | Texto, ícone e seta | Quadro do ícone |
| --- | --- | --- | --- | --- |
| Repouso | sempre que não há interação | `superficie` `#F9F2F9` | `tinta` `#21021E` / `icone` `#35092F` | `lilas-200` `#EED7FA` |
| Interativo | hover (só em aparelhos com mouse), ativo (clique ou toque) e foco pelo teclado (`:focus-visible`) | `destaque` `#7B209C` | branco | `destaque-quadro` `#A65BC0` |
| Foco | além do interativo, anel `marca-berinjela` de 3 px afastado 2 px. O anel fica sobre o fundo da página (11.60:1), nunca encostado no roxo (1.75:1) | | | |

- Os três gatilhos dão **o mesmo visual**. Não há tons diferentes para hover e ativo.
- O hover fica dentro de `@media (hover: hover)`: no celular, o roxo aparece só **durante** o toque (`:active`) e não fica preso depois que o dedo sai.
- Implementação: variante `interativo` criada com `@custom-variant` em `src/index.css` (`interativo:bg-destaque` no link, `group-interativo:...` no quadro e na seta). A troca de cor é só CSS; o React não muda classes.
- Ícones e seta são SVG inline com `stroke="currentColor"` (`src/components/IconesMenu.tsx`), com os mesmos desenhos de `Icons/`. A cor vem do CSS (`text-icone` em repouso, `text-white` no estado interativo), por isso não há arquivos "-branco" duplicados. No modo discreto, `icone.produto` troca o componente `IconeAbsorvente` por `IconeCaixa`.
- Ícones e seta são decorativos: `aria-hidden="true"` e `focusable="false"`, sem `<title>`.

**[decidido] D6, roxo do menu.** Decidido pela usuária em 17/12/2026: **nenhum item fica roxo parado**. O visual roxo (fundo `#7B209C`, quadro `#A65BC0`, texto, ícone e seta brancos) é o estado de hover, ativo (clique ou toque) e foco pelo teclado, igual nos 5 itens. Em repouso, os 5 usam o visual padrão. O padrão provisório anterior (item 1 com destaque fixo) foi removido, junto com a constante `ITEM_DESTAQUE`, a prop `destaque` e os tokens `destaque-hover` (`#6B1B88`, `roxo-800`) e `destaque-ativo`.

### 4.5 Botão secundário (`BotaoSecundario`)

Exemplo na Home: "Escolher ponto de apoio".
- `<a href>` se leva a outra tela, `<button>` se abre algo na mesma tela.
- Fundo branco, borda de 2 px, raio de 16 px, altura de 56 px, largura total, conteúdo centralizado: ícone de 28 px + 8 px + texto `botao` em `tinta`.
- Estados: **hover** `bg-superficie`; **ativo** `bg-lilas-100`; **foco** anel padrão.
- **[decidido] D7, cor da borda.** Decidido pela usuária em 17/12/2026: a borda fica **`#C58AD9`** (`roxo-300`, token `borda-secundario`), como no layout. Ela recusou o escurecimento proposto (`#A65BC0`, 3.43:1). Foi uma **escolha consciente**: o contraste da borda é baixo (2.09:1 contra o fundo `#F2E2E0` e 2.62:1 contra o branco do botão), e ela pode sumir em tela com pouco brilho ou no sol.
  - **Avaliação WCAG 2.1 AA: nenhum critério fica sem atender**, desde que as condições abaixo valham. O 1.4.11 (contraste não-texto) exige 3:1 só da informação visual *necessária para identificar* o componente. Aqui quem identifica o controle é o texto "Escolher ponto de apoio" / "Trocar ponto de apoio" (19.23:1 sobre o branco), e não a borda. O *Understanding 1.4.11* aceita botão identificado só pelo texto, sem borda nenhuma. O fundo branco do botão contra a página (1.26:1) também não é exigido.
  - Condições: (1) o botão **sempre** tem texto visível, nunca só ícone; (2) o foco é o anel `marca-berinjela` afastado 2 px, sobre o fundo (11.60:1), e não depende da borda (2.4.7); (3) nenhum estado (hover, ativo, selecionado) é indicado **só** pela borda; (4) `#C58AD9` **não** serve para borda de campo de formulário nem de controle sem texto, que continuam com `borda-campo` `#A65BC0`.
  - O alvo de toque é a caixa inteira (56 px) e funciona mesmo quando a borda não aparece.

### 4.6 Link de voltar (`LinkVoltar`)

- `<a href>` (`Link`) para a tela anterior **fixa** (ex.: `/` na tela "Encontrar kit"), não `history.back()`: a pessoa pode ter chegado por link direto.
- Seta de `Icons/seta-36x36.svg` girada 180° (`rotate-180`), 24 px, `text-icone`, `aria-hidden`, + "Voltar" em 18 px, peso 500 (estimado), na cor `tinta`.
- `min-h-11`, `px-2`, `gap-1`, `rounded-lg`, `foco`. Hover: `bg-lilas-100`.

### 4.7 Bloco de título, variante à esquerda

Igual ao 4.3, com texto alinhado à esquerda e padding de 20 px na vertical e 36 px na horizontal. Título longo quebra em duas linhas ("Encontrar / absorventes"). Prop sugerida: `alinhamento: 'centro' | 'esquerda'`.

### 4.8 Campo de busca (`CampoBusca`)

```
[lupa 24 px] 12 px [input, ocupa o resto] [botão limpar 44 x 44, só com texto]
```
- Container com fundo branco, **borda 2 px `borda-campo` `#A65BC0`**, raio 14 px, altura 48 px, padding esquerdo 16 px.
- `<label class="sr-only">` com o mesmo texto do placeholder (D18). Placeholder em `placeholder` `#786A7D`, itálico.
- `<input type="search" autocomplete="off" enterkeyhint="search">`, texto `corpo` em `tinta`. Remova o X nativo do WebKit (`[&::-webkit-search-cancel-button]:appearance-none`) para não ter dois botões de limpar.
- **Foco sem afastamento (decidido pela usuária em 17/12: foco sem afastamento no campo de busca).** Ela pediu para tirar o espaço entre o campo e o anel. O indicador fica no **container**, colado na borda, só quando o input tem `:focus-visible`:
  - a borda de 2 px troca de `borda-campo` `#A65BC0` para `foco` `#411942`;
  - um contorno de 1 px **sem afastamento** (`outline-offset: 0`) na mesma cor completa 3 px de espessura, por fora da borda, sem mudar a altura do campo. O contorno também aparece no modo de alto contraste do Windows, que ignora cores de borda personalizadas;
  - classes: `has-[input:focus-visible]:border-foco has-[input:focus-visible]:outline-1 has-[input:focus-visible]:outline-offset-0 has-[input:focus-visible]:outline-solid has-[input:focus-visible]:outline-foco` (é o que está em `src/components/CampoBusca.tsx`);
  - contraste do indicador: `#411942` contra o branco de dentro do campo **14.56:1** e contra o fundo `#F2E2E0` **11.60:1**, acima do mínimo de 3:1 (1.4.11). A mudança de cor da própria borda (`#A65BC0` → `#411942`) também é visível: 3.38:1 entre os dois tons;
  - o input fica sem outline próprio só porque o container mostra o indicador. Nunca tire os dois.
  - **Vale só para o campo de busca.** Os demais componentes, inclusive o botão "Limpar busca" dentro do campo, mantêm o anel `foco` de 3 px afastado 2 px. Não estenda esta exceção a botões roxos: encostado em `#7B209C`, o anel `#411942` teria 1.75:1.
- Botão limpar: `<button type="button" aria-label="Limpar busca">`, ícone `limpar.svg` inline (24 px, `currentColor`), `foco` próprio, `rounded-full`, hover `bg-superficie`. Ao tocar, esvazia o campo e devolve o foco a ele.
- Sem `autofocus` e sem `navigator.geolocation`. Nunca adicionar botão "usar minha localização".

### 4.9 Filtro (`FiltroCheckbox`)

- `<label>` que envolve um `<input type="checkbox">` **real** e o texto. A linha inteira é o alvo: `min-h-12`, fundo `lilas-50`, raio 12 px, padding 12 px 16 px, `gap-3`.
- Caixa visual de 24 px: `appearance-none`, borda 2.5 px `roxo-700`, raio 5 px; marcada, fundo `roxo-700` com o visto branco do `filtro-marcado.svg` por cima (SVG `aria-hidden`, `pointer-events-none`). Os arquivos `filtro-marcado.svg` e `filtro-desmarcado.svg` são só referência visual.
- Foco: anel na linha inteira com `has-[:focus-visible]:outline…`.
- Texto em `corpo` 18 px no layout; use `text-botao` com peso 500.

### 4.10 Cartão de ponto (`CartaoPonto`)

```
[pino 24 px] 12 px  Nome (h3, 20 px, 700)
                    Bairro {bairro}                        corpo
                    [relógio 20 px] Aberto agora · fecha às 18h
                    Motivo (D13)                           corpo, tinta-suave
                    [BadgeStatus]
[ Ver detalhes ─────────────────────────────── largura total ]
```
- `<article aria-labelledby>` dentro de `<li>`. Fundo branco, borda 2 px `borda-cartao`, raio `cartao`, padding 16 px, 16 px entre cartões. Sem sombra.
- **O cartão não é clicável.** A única ação é o `BotaoPrimario` "Ver detalhes".
- "Aberto agora" / "Fechado agora" em negrito, sempre com o relógio; o resto da linha em peso normal.
- O pino é decorativo, na cor `pino` `#B92C59` (D8).

### 4.11 Badge de status (`BadgeStatus`)

Pílula com **ícone + texto**, nunca só cor. `min-h-8`, `px-3`, `gap-1.5`, `rounded-full`, ícone de 20 px inline com `currentColor` (mesma cor do texto), texto 16 px peso 700.

| Variante | Ícone | Fundo / texto | Exemplos |
| --- | --- | --- | --- |
| `disponivel` | `Icons/status-disponivel-36x36.svg` (visto) | `#CDF9DA` / `#004300` | "10 kits disponíveis"; "Água: disponível" |
| `indisponivel` | `Icons/status-indisponivel-36x36.svg` (X) | `#FDE4E4` / `#8A1C1C` | "Sem kits agora"; "Água: indisponível" |
| `nao_informado` | `Icons/status-nao-informado-36x36.svg` (?) | `#EDE6EE` / `#4A3F4D` | "Kits: não informado"; "Água: não informado" |

- As três variantes se distinguem pelo **ícone** e pelo **texto**, mesmo em escala de cinza.
- "Não informado" **nunca** usa o visual de "disponível", e o filtro "Apenas locais com estoque" não o trata como "tem estoque".
- O badge não é interativo e não leva `role`. O texto é lido normalmente; o ícone é `aria-hidden`.
- Será reutilizado nos recursos de banheiro (Disponível / Indisponível / Não informado).

### 4.12 Botão primário (`BotaoPrimario`) e botão de texto (`BotaoTexto`)

- **Primário** ("Ver detalhes"): `<a href>` para navegar ou `<button>` para agir. Fundo `destaque` `#7B209C`, texto branco `botao` (18 px, 700), raio 12 px, **`min-h-11` (44 px)**, largura total no cartão. O layout tem 30 px de altura, abaixo do mínimo. Hover e ativo: `bg-marca-ameixa` `#57134F` (13.03:1 com branco). Foco: anel padrão afastado 2 px (fica sobre o branco do cartão, 14.56:1).
- Quando há vários botões com o mesmo texto na lista, acrescente o contexto em `<span class="sr-only">` **depois** do texto visível ("Ver detalhes: UBS Central").
- **Primário, variante `grande`** ("Reservar 1 kit", no detalhe do ponto): igual, com `min-h-13` (52 px), raio 14 px e largura total da página. Durante o envio à API, o texto vira "Reservando…" e o botão recebe `aria-disabled="true"` (não `disabled`, para não perder o foco), ignorando novos toques.
- **Primário nunca desabilitado sem explicação:** quando a ação não é possível (ponto fechado, sem kits), o botão **sai** e entra um `AvisoReserva` (4.18) em texto.
- **Texto** ("Limpar escolha", na Home): `<button>` sem fundo, texto `tinta` sublinhado, `min-h-11`, `px-2`, `foco`, hover `bg-lilas-100`.
- **Texto, variante `destaque`** ("Escolher outro ponto", no detalhe do ponto): `<a href>` quando navega. Texto `botao` (18 px, 700) em `destaque` `#7B209C` (6.62:1 sobre o fundo), sublinhado, centralizado, `min-h-11` (no layout tem ≈ 24 px de altura). Hover `bg-lilas-100` (`#7B209C` sobre `#EEDBFB`: 6.39:1).

### 4.13 Aviso sem opção (`AvisoSemOpcao`)

Estado "nenhum ponto tem kits" (§2.1 do briefing). `<section aria-labelledby>` com `<h2>`, fundo `superficie`, borda 2 px `borda-cartao`, raio `cartao`, padding 16 px. Ícone `status-indisponivel` decorativo ao lado do título, texto `corpo`, subtítulo "Canal de apoio (simulado)" em `h3` e o botão primário "Relatar dificuldade" (`/relatar`). Sem telefone nem e-mail inventados (D15, decidido pela usuária em 17/12/2026; ver `docs/telas/encontrar-kit.md`).

### 4.14 Resumo do ponto (`ResumoPonto`)

Primeiro bloco do detalhe do ponto (`docs/telas/detalhe-ponto.md`).

```
[pino 24 px] 12 px  Nome (h2, 20 px, 700)
                    {bairro}, {cidade}                  corpo   (D11 + D19, decidido)
                    [relógio 20 px] Aberto agora · fecha às 18h   (D12)
```
- `<section aria-labelledby>`, fundo `lilas-50`, raio `bloco` (20 px), padding 16 px, sem borda e sem sombra. Não é interativo.
- Reaproveite a `LinhaHorario` do `CartaoPonto` (4.10): "Aberto agora" / "Fechado agora" em negrito, sempre com o relógio.
- Pino decorativo em `pino` `#B92C59` (4.97:1 sobre `lilas-50`).
- Nunca rua inventada (D11) nem distância (D14).

### 4.15 Cartão do produto (`CartaoProduto`)

```
[quadro 92 x 92, ícone 48 px] 16 px [descrição do kit]
                                    [quantidade]
```
- Precedido de `<h2>` "Kits neste ponto" (D20, decidido pela usuária em 17/12) em `titulo-secao`.
- Cartão com fundo `superficie`, raio `cartao` (16 px), sem borda. O quadro à esquerda ocupa a altura toda, com fundo `lilas-200` e o mesmo raio no lado esquerdo.
- Ícone do produto em `icone`, **decorativo** (`aria-hidden`, sem `<title>`). Troca pelo modo discreto: `icone.produto` → desenho de `Icons/HerShield-reserva-36x36/absorvente.svg` no modo normal, `Icons/caixa-36x36.svg` no discreto, ambos inline com `currentColor`.
- À direita, a descrição em cima e a quantidade embaixo (pedido da usuária em 17/12; o layout não tinha a linha de descrição):
  - com kits: "Kit com {n} absorventes" (`ponto.kit.conteudo`, {n} = `ABSORVENTES_POR_KIT` de `src/config/kit.ts`; discreto "Kit com {n} itens") em `tinta` negrito + badge verde "{n} kits disponíveis";
  - 0 kits: "Indisponível" em `tinta` negrito + "0 kits disponíveis" em `perigo` negrito, com o ícone `status-indisponivel` à esquerda e sem pílula;
  - não informado: só o badge cinza "Kits: não informado", sem descrição e sem vermelho.
- Na lista de `/kits` (`CartaoPonto`), o badge continua "Sem kits agora".

### 4.16 Passos de retirada (`PassosRetirada`)

- `<ol role="list">` sem marcador nativo (`list-none`); o `role="list"` devolve a semântica de lista que o Safari tira quando não há marcador.
- Cada `<li>`: círculo de 32 px, fundo `lilas-200`, número em `destaque` 18 px 700 (6.22:1), 12 px de espaço, texto `corpo` 18 px em `tinta`. 12 px entre os passos.
- O número é texto visível dentro do `<li>` (não `aria-hidden`), para o leitor ler "1, Reserve um kit nesta tela".
- Textos neutros: "Reserve um kit nesta tela" e "Mostre o código na recepção".

### 4.17 Caixa de informação (`CaixaInfo`)

- `<p>` com ícone de 24 px + texto `corpo` em `tinta`, fundo `superficie`, raio 12 px, `min-h-12`, padding 12 px 16 px, conteúdo centralizado.
- Uso no detalhe: relógio + "Reserva válida por {n} minutos". O `{n}` vem da configuração da API (`TTL_RESERVA_MIN`), não de número fixo no código.
- Não é interativo e não leva `role`.

### 4.18 Aviso de reserva indisponível (`AvisoReserva`)

Entra **no lugar** de "Como retirar" + `CaixaInfo` + "Reservar 1 kit" quando `podeReservar(ponto, agora)` é falso (P2: ponto fechado não aceita reserva).

| Motivo | Ícone | Texto (negrito na primeira parte) |
| --- | --- | --- |
| Fechado, com kits | relógio | **Fechado agora** · abre amanhã às 7h. A reserva fica disponível quando o ponto abrir. |
| Fechado, sem previsão | relógio | **Fechado agora** · sem horário previsto. Não é possível reservar neste ponto agora. |
| Sem kits (aberto ou fechado) | `status-indisponivel` em `indisponivel-texto` | **Sem kits agora.** Escolha outro ponto ou volte mais tarde. |
| Kits não informados | `status-nao-informado` em `nao-informado-texto` | **Este ponto não informou os kits.** Escolha outro ponto ou volte mais tarde. |

- `<div tabIndex={-1}>` com fundo `superficie`, borda 2 px `borda-cartao`, raio `cartao`, padding 16 px, ícone de 24 px + texto `corpo` em `tinta`. O `tabIndex={-1}` serve só para receber o foco quando o botão de reservar some com o foco nele.
- Não é um botão desabilitado e não leva `role="alert"` ao carregar (o estado é conhecido desde a abertura). A mudança com a tela aberta é anunciada pela região `aria-live` da tela.

### 4.19 Escolha do ponto (`EscolhaPonto`)

Ação explícita de escolher o ponto (D17; posição: D23, decidido pela usuária em 17/12: logo abaixo de "Reservar 1 kit").

| Estado | O que aparece |
| --- | --- |
| Nenhum ponto escolhido | `BotaoSecundario` (4.5) como `<button>`: pino + "Escolher este ponto" |
| Outro ponto escolhido | O mesmo botão + abaixo, em `corpo` `tinta-suave`: "Seu ponto agora: {nome do outro}" |
| Este ponto escolhido | Linha de texto com o visto (`status-disponivel`, `disponivel-texto`) + "**Este é o seu ponto escolhido**" e, abaixo, `BotaoTexto` "Limpar escolha" |

- Escolher: grava só o `id` (`hershield.ponto`), anuncia "Ponto escolhido: {nome}." e leva o foco a "Limpar escolha". Limpar: anuncia "Escolha de ponto removida." e leva o foco a "Escolher este ponto". O foco nunca fica num elemento que sumiu.
- Sem `aria-pressed`: o estado aparece como texto.
- Borda `#C58AD9` (D7) aceita porque o botão sempre tem texto.

### 4.20 Lista de recursos do banheiro (`ListaRecursos`)

Seção "Banheiro" do detalhe do ponto (D21, decidido pela usuária em 17/12). Também servirá para a tela "Encontrar banheiro".

```
Água corrente ....................... [✓ Disponível]
Privacidade ......................... [✓ Disponível]
Acessibilidade ...................... [? Não informado]
```
- `<ul>` em cartão branco, borda 2 px `borda-cartao`, raio `cartao`. Cada `<li>`: `min-h-12`, padding 8 px 16 px, nome à esquerda em `corpo` `tinta`, `BadgeStatus` à direita (quebra para a linha de baixo se faltar espaço a 320 px). Divisor de 1 px `borda-cartao` entre as linhas (decorativo).
- Entre o nome e o badge, `<span class="sr-only">: </span>`, para o leitor dizer "Água corrente: Disponível".
- Textos do badge: só "Disponível", "Indisponível" ou "Não informado". `true / false / null` → `disponivel / indisponivel / nao_informado`; **`null` nunca vira "Disponível"**.
- Ordem fixa: Água corrente e Privacidade primeiro (essenciais, §2.1 do briefing), depois a ordem do catálogo. Não reordene por status.
- Nomes vindos de `recursos_dos_banheiros.itens[].nome`. A `descricao` **não** aparece (a da Lixeira cita "absorventes").
- Sem banheiro: `BadgeStatus` indisponível "Sem banheiro" + "Este ponto não tem banheiro." + `BotaoTexto` "Ver pontos com banheiro" → `/banheiros`. Banheiro desconhecido: `BadgeStatus` não informado "Banheiro: não informado".

### 4.21 Horários da semana (`TabelaHorarios`)

Seção "Horários" do detalhe do ponto (D22, decidido pela usuária em 17/12).

- `<dl>` com três pares `<dt>`/`<dd>`: "Segunda a sexta", "Sábado", "Domingo". Valores: "7h às 19h", "24 horas" (para `00:00–23:59`) ou "Fechado" (dia `null`).
- A linha de hoje (em `America/Sao_Paulo`) leva " (hoje)" no `<dt>` e fica em negrito: texto + peso, não só cor.
- Abaixo: "Horário de Brasília." em `corpo` `tinta-suave` (6.43:1 sobre o fundo).
- Sem fundo próprio (direto sobre `fundo`), `min-h-11` por linha, colunas que quebram em 320 px.

### 4.22–4.30 Componentes do painel da equipe (18/12/2026)

Especificação das telas: `docs/telas/painel.md`. O painel não tem modo discreto e usa "kit" em todos os textos. Reaproveita `BotaoPrimario`, `BotaoSecundario`, `BotaoTexto`, `BadgeStatus`, `CaixaInfo` e `LinkVoltar`.

- **4.22 `MolduraPainel`:** cabeçalho fixo (logo + "Equipe" + "Sair"), linha de escopo em `tinta-suave` e `<main id="conteudo">`. Fundo `fundo` `#F2E2E0`; conteúdo com no máximo 720 px de largura (Indicadores: 1120 px).
- **4.23 `NavPainel`:** `<nav aria-label="Painel">` com links `<a>`. Abaixo de 1024 px: pílulas `min-h-11`, `px-4`, raio 9999, fundo `superficie` e texto `tinta`, quebrando em mais linhas. A partir de 1024 px: coluna de 240 px. Ativo: `aria-current="page"`, fundo `destaque` `#7B209C` e texto branco **em peso 800 com sublinhado**, para não depender só da cor. Hover: `bg-lilas-100`.
- **4.24 `CampoCodigo`:** um único input, fundo branco, borda de 2 px `borda-campo` `#A65BC0`, raio 12 px, `min-h-14`, texto de 28 px, peso 800, `tabular-nums`, `tracking-[0.15em]`. Foco: anel padrão afastado 2 px (sem a exceção do `CampoBusca`). Erro: borda `perigo` `#B3261E` + mensagem com ícone X abaixo.
- **4.25 `ResultadoPainel`:** cartão `superficie`, raio 16 px, borda esquerda de 6 px na cor de texto da variante (`disponivel` / `indisponivel` / `nao_informado`, as mesmas do `BadgeStatus`), ícone de 32 px + título `titulo-secao` + texto `corpo`. Usa `role="status"` no sucesso e `role="alert"` no erro. Ícones: visto, X, `relogio`, "!" (`informacao-36x36.svg`).
- **4.26 `GrupoRadio`:** `<fieldset>` + `<legend>`, com rádios nativos. Cada opção é um `<label>` de altura mínima 48 px, fundo branco, borda de 2 px `#A65BC0` e raio 12 px. Marcada: borda de 3 px `destaque` + ponto interno. O foco é o anel padrão em volta do `<label>` (via `:has(:focus-visible)`).
- **4.27 `SeletorEstado`:** `GrupoRadio` de 3 opções para o recurso de banheiro: Disponível / Indisponível / Não informado, cada uma com o ícone `status-*`. A opção marcada ganha o fundo e o texto da variante do `BadgeStatus` e uma borda de 2 px na cor do texto. Distinção por ícone + texto.
- **4.28 `CartaoRelato`:** `<article>` `superficie`, raio 16 px, `h2` com o ponto, a data em `tinta-suave`, as categorias como etiquetas `lilas-100`/`tinta` e o texto num `<blockquote>` branco com borda `borda-cartao`, só como texto (`pre-wrap`, `overflow-wrap:anywhere`). Botões Aprovar/Rejeitar lado a lado (empilhados abaixo de 360 px). Versão moderada: `BadgeStatus` + "Texto apagado após a moderação." em `tinta-suave`.
- **4.29 `SeloDadosSimulados`:** pílula com texto real "Dados simulados" (não é imagem), fundo `#FFF4D6`, texto e borda `#6B4E00`, ícone `informacao`, peso 700, `min-h-8`. Fica no topo de Indicadores, acima de todo gráfico.
- **4.30 `CartaoKpi`, `GraficoBarras` e `EsqueletoPainel`:**
  - `CartaoKpi`: fundo branco, raio 16 px, rótulo `corpo` `tinta-suave`, número de 32 px peso 800 `tinta` (`tabular-nums`) e, embaixo, "de {total}" em `corpo` `tinta`. Sem cor de status.
  - `GraficoBarras` (Recharts `BarChart layout="vertical"`): uma série `#7B209C`, barras de 20 px, ponta arredondada de 4 px, 8 px entre barras, trilha `lilas-200` com o denominador, rótulo direto "{v} de {de}" em `tinta` fora da barra, eixo de categorias com os nomes à esquerda (quebram em 2 linhas) e sem grade. Valor "<5": sem barra, trilha tracejada, rótulo "<5" com `aria-label` "menos de 5". `isAnimationActive={false}`. Abaixo vem sempre `<details>` "Ver em tabela".
  - `EsqueletoPainel`: blocos `lilas-50`, sem animação com `prefers-reduced-motion`, e "Carregando…" `sr-only`.

---

## 5. Tokens para o Tailwind

O projeto usa **Tailwind CSS v4** (plugin `@tailwindcss/vite`). Não existe `tailwind.config.ts`: os tokens ficam no bloco `@theme` de `frontend/src/index.css`, e cada variável gera as classes do namespace dela (`--color-*` → `bg-*`, `text-*`, `border-*`, `outline-*`; `--text-*` → tamanho de fonte com altura de linha e peso; `--radius-*` → `rounded-*`; `--spacing-*` → `p-*`, `m-*`, `w-*`, `h-*`, `size-*`, `min-h-*`). O v4 só emite no CSS final as variáveis que alguma classe usa.

`frontend/src/design/tokens.ts` repete as cores em TypeScript e guarda os valores das decisões D1, D2, D3, D7 e D8 (decididas em 17/12/2026; o frontend-react atualiza o código). `src/design/tokens.test.ts` falha se os dois divergirem: ao mudar uma cor, mude nos dois. As cores da seção 1.3 (v0.2) ainda **não** estão no código: o frontend-react as acrescenta em `index.css` e em `tokens.ts` ao implementar a tela "Encontrar kit".

### 5.1 `@theme` (resumo de `frontend/src/index.css`)

```css
@import 'tailwindcss';

@theme {
  /* Marca */
  --color-marca-berinjela: #411942;
  --color-marca-ameixa: #57134F;
  --color-marca-framboesa: #B92C59;
  --color-marca-rosa: #CA3C6D;

  /* Interface */
  --color-fundo: #F2E2E0;
  --color-superficie: #F9F2F9;
  --color-lilas-100: #EEDBFB;
  --color-lilas-200: #EED7FA;
  --color-roxo-300: #C58AD9;
  --color-roxo-400: #A65BC0;
  --color-roxo-700: #7B209C;
  --color-tinta: #21021E;
  --color-icone: #35092F;
  --color-icone-suave: #3D3145;
  --color-divisor: #D3C2D4;

  /* Tela "Encontrar kit" (seção 1.3) */
  --color-lilas-50: #F4E8F8;
  --color-borda-campo: #A65BC0;
  --color-borda-cartao: #D4B3E5;
  --color-tinta-suave: #5C4A60;
  --color-placeholder: #786A7D;
  --color-disponivel-fundo: #CDF9DA;
  --color-disponivel-texto: #004300;
  --color-indisponivel-fundo: #FDE4E4;
  --color-indisponivel-texto: #8A1C1C;
  --color-nao-informado-fundo: #EDE6EE;
  --color-nao-informado-texto: #4A3F4D;
  --color-perigo: #B3261E; /* "0 kits disponíveis": 5.94:1 sobre a superfície */

  /* Papéis semânticos */
  --color-destaque: #7B209C;        /* D1 (decidido); fundo do item do menu no estado interativo (D6) */
  --color-destaque-quadro: #A65BC0; /* quadro do ícone no estado interativo */
  --color-borda-secundario: #C58AD9; /* D7 (decidido): 2.09:1, escolha da usuária; ver 4.5 */
  --color-pino: #B92C59;            /* D8 (decidido): marca-framboesa, 5.89:1 sobre branco */
  --color-foco: #411942;            /* anel de foco */

  --font-sans: Nunito, ui-sans-serif, system-ui, sans-serif; /* D2 (decidido) */

  --text-titulo-tela: 2.25rem;
  --text-titulo-tela--line-height: 2.625rem;
  --text-titulo-tela--font-weight: 800;
  --text-rotulo-menu: 1.25rem;
  --text-rotulo-menu--line-height: 1.5rem;
  --text-rotulo-menu--font-weight: 700;
  --text-botao: 1.125rem;
  --text-botao--line-height: 1.5rem;
  --text-botao--font-weight: 700;
  --text-cabecalho: 0.875rem;
  --text-cabecalho--line-height: 1.25rem;
  --text-cabecalho--font-weight: 500;
  --text-corpo: 1rem;
  --text-corpo--line-height: 1.5rem;
  --text-corpo--font-weight: 400;
  --text-titulo-secao: 1.375rem;          /* v0.4: <h2> do detalhe do ponto */
  --text-titulo-secao--line-height: 1.75rem;
  --text-titulo-secao--font-weight: 700;

  --radius-cartao: 1rem;
  --radius-bloco: 1.25rem;
  --radius-quadro-icone: 0.875rem;

  --spacing-margem-pagina: 1rem;  /* D3 (decidido): 16 px em tudo */
  --spacing-quadro-icone: 3.5rem; /* 56 px */
  --spacing-item-menu: 4.25rem;   /* 68 px, altura mínima do item */
  --spacing-toque: 2.75rem;       /* 44 px, alvo mínimo de toque */
  --spacing-botao: 3.5rem;
  --spacing-cabecalho: 5.625rem;  /* 90 px */
}
```

### 5.2 Utilidade de foco e variante `interativo`

No v4, utilidades próprias usam `@utility` (e não `@layer components`), e variantes próprias usam `@custom-variant`:

```css
/* Anel de 3 px afastado 2 px. Fica fora do transition-colors para aparecer na hora. */
@utility foco {
  &:focus-visible {
    transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
    outline-style: solid;
    outline-width: 3px;
    outline-offset: 2px;
    outline-color: var(--color-foco);
  }
}

/* D6: hover (só com mouse), ativo (clique ou toque) e foco pelo teclado. */
@custom-variant interativo {
  @media (hover: hover) { &:hover { @slot; } }
  &:focus-visible { @slot; }
  &:active { @slot; }
}
```

Uso: `foco` em todo elemento focável; `interativo:bg-destaque interativo:text-white` no item do menu, e `group-interativo:...` nos filhos (o item leva a classe `group`). No v4, `hover:` já vem dentro de `@media (hover: hover)`, então nenhum hover fica preso depois de um toque no celular.

---

## 6. Contraste (WCAG 2.1 AA)

Calculado com a fórmula de luminância relativa da WCAG. Mínimos: 4.5:1 para texto normal, 3:1 para texto grande (≥ 24 px, ou ≥ 18,66 px em negrito) e 3:1 para ícones com significado e componentes de interface.

### 6.1 Pares usados na Home

| Elemento | Frente | Fundo | Razão | Mínimo | Resultado |
| --- | --- | --- | --- | --- | --- |
| Título "Como podemos ajudar?" | `#21021E` | `#EEDBFB` | 14.80 | 3.0 (grande) | Passa |
| Rótulo dos itens em repouso | `#21021E` (`#280226` no layout) | `#F9F2F9` | 17.49 (16.95) | 4.5 | Passa |
| Ícone no quadro dos itens em repouso | `#35092F` | `#EED7FA` | 12.78 | 3.0 | Passa |
| Seta dos itens em repouso | `#35092F` | `#F9F2F9` | 15.51 | 3.0 | Passa |
| Texto "Escolher ponto de apoio" | `#21021E` (`#280226`) | `#FFFFFF` | 19.23 (18.64) | 4.5 | Passa |
| "Modo discreto" no cabeçalho | `#21021E` | `#F2E2E0` | 15.32 | 4.5 | Passa |
| Ícone de olho | `#3D3145` | `#F2E2E0` | 9.71 | 3.0 | Passa |
| Logo "Her" | `#B92C59` | `#F2E2E0` | 4.69 | isento (logotipo) | Passaria mesmo assim |
| Logo "Shield" | `#411942` | `#F2E2E0` | 11.60 | isento | Passa |
| Pino de localização | `#B92C59` | `#FFFFFF` | 5.89 | 3.0 se tiver significado | Passa (D8). É decorativo aqui, mas passaria mesmo se não fosse |
| Borda do botão secundário | `#C58AD9` | `#F2E2E0` / `#FFFFFF` | **2.09** / 2.62 | não exigido (o texto identifica o botão) | Mantida pela usuária (D7). Não falha o 1.4.11; ver 4.5 |
| Item padrão contra o fundo | `#F9F2F9` | `#F2E2E0` | 1.14 | não exigido | O texto e a seta identificam o item |
| Bloco do título contra o fundo | `#EEDBFB` | `#F2E2E0` | 1.04 | não exigido | Decorativo |
| Divisor do cabeçalho | `#D3C2D4` | `#F2E2E0` | 1.35 | não exigido | Decorativo |

**Nenhum par de texto da Home falha.** Os três pares proibidos da marca (`#411942`/`#CA3C6D` 3.04, `#57134F`/`#CA3C6D` 2.72 e `#411942`/`#B92C59` 2.47) não aparecem no layout.

### 6.2 Estados interativos e foco

| Estado | Frente | Fundo | Razão | Resultado |
| --- | --- | --- | --- | --- |
| Rótulo, ícone e seta brancos no item interativo (hover, ativo, foco; D6) | `#FFFFFF` | `#7B209C` | 8.30 | Passa (4.5) |
| Ícone branco no quadro do item interativo | `#FFFFFF` | `#A65BC0` | 4.30 | Passa (3.0, ícone) |
| Item interativo contra o fundo da página | `#7B209C` | `#F2E2E0` | 6.62 | Passa (3.0) |
| Anel de foco sobre o fundo | `#411942` | `#F2E2E0` | 11.60 | Passa (3:1) |
| Anel de foco sobre branco | `#411942` | `#FFFFFF` | 14.56 | Passa |
| Anel de foco encostado no item interativo | `#411942` | `#7B209C` | 1.75 | **Falharia.** Por isso o afastamento de 2 px é obrigatório: o anel fica sobre o fundo (11.60) |
| Anel de foco perto da borda do botão secundário | `#411942` | `#C58AD9` | 5.55 | Passa (o anel fica afastado 2 px de qualquer forma) |

### 6.3 Regras para as próximas telas

- `marca-rosa` `#CA3C6D` sobre o `fundo` `#F2E2E0` dá **3.82:1**: só serve para texto grande. Sobre branco dá 4.80.
- `marca-framboesa` `#B92C59` sobre `fundo` dá 4.69 e sobre `lilas-100` dá 4.53: passa por pouco. Não use em texto menor que 16 px.
- Texto branco serve sobre `#411942`, `#57134F`, `#B92C59`, `#CA3C6D` e `#7B209C`. Sobre `#A65BC0` (4.30), só ícones e texto grande.

### 6.4 Pares da tela "Encontrar kit"

| Elemento | Frente | Fundo | Razão | Mínimo | Resultado |
| --- | --- | --- | --- | --- | --- |
| Placeholder da busca | `#786A7D` | `#FFFFFF` | 5.05 | 4.5 | Passa |
| Borda do campo (layout) | `#C6A3DF` | `#FFFFFF` / `#F2E2E0` | 2.16 / 1.72 | 3.0 | **Falha** (1.4.11) |
| Borda do campo (`borda-campo`) | `#A65BC0` | `#FFFFFF` / `#F2E2E0` | 4.30 / 3.43 | 3.0 | Passa |
| Texto do filtro | `#21021E` | `#F4E8F8` | 16.25 | 4.5 | Passa |
| Caixa do filtro | `#7B209C` | `#F4E8F8` | 7.02 | 3.0 | Passa |
| Visto branco na caixa marcada | `#FFFFFF` | `#7B209C` | 8.30 | 3.0 | Passa |
| Texto do cartão | `#21021E` | `#FFFFFF` | 19.23 | 4.5 | Passa |
| Texto secundário (`tinta-suave`) | `#5C4A60` | `#FFFFFF` | 8.07 | 4.5 | Passa |
| Badge disponível | `#004300` | `#CDF9DA` | 10.07 | 4.5 | Passa |
| Badge indisponível | `#8A1C1C` | `#FDE4E4` | 7.68 | 4.5 | Passa |
| Badge não informado | `#4A3F4D` | `#EDE6EE` | 8.13 | 4.5 | Passa |
| Botão primário | `#FFFFFF` | `#7B209C` / hover `#57134F` | 8.30 / 13.03 | 4.5 | Passa |
| Botão primário contra o cartão | `#7B209C` | `#FFFFFF` | 8.30 | 3.0 | Passa |
| Anel de foco sobre o cartão | `#411942` | `#FFFFFF` | 14.56 | 3.0 | Passa (afastamento de 2 px obrigatório; encostado no botão daria 1.75) |
| Borda do cartão | `#D4B3E5` | `#FFFFFF` / `#F2E2E0` | 1.85 / 1.47 | não exigido | Cartão não é interativo |
| Pino do cartão | `#B92C59` | `#FFFFFF` | 5.89 | 3.0 se tiver significado | Passa (D8) |

### 6.5 Pares da tela "Detalhe do ponto"

Detalhe completo em `docs/telas/detalhe-ponto.md` §12. Todos passam; nenhum par proibido da marca aparece.

| Elemento | Frente | Fundo | Razão | Mínimo | Resultado |
| --- | --- | --- | --- | --- | --- |
| Texto do resumo | `#21021E` | `lilas-50` `#F4E8F8` | 16.25 | 4.5 | Passa |
| Pino no resumo | `#B92C59` | `#F4E8F8` | 4.97 | 3.0 | Passa (decorativo) |
| Ícone do produto | `#35092F` | `lilas-200` `#EED7FA` | 12.78 | 3.0 | Passa (decorativo) |
| Número do passo | `#7B209C` | `#EED7FA` | 6.22 | 4.5 | Passa |
| Texto da `CaixaInfo` e do `AvisoReserva` | `#21021E` | `superficie` `#F9F2F9` | 17.49 | 4.5 | Passa |
| Ícones X e ? no aviso | `#8A1C1C` / `#4A3F4D` | `#F9F2F9` | 8.44 / 9.05 | 3.0 | Passa |
| Descrição do kit no cartão | `#21021E` | `superficie` `#F9F2F9` | 17.49 | 4.5 | Passa |
| "0 kits disponíveis" + ícone X (`perigo`, 17/12) | `#B3261E` | `superficie` `#F9F2F9` | 5.94 | 4.5 | Passa |
| "Reservar 1 kit" | `#FFFFFF` | `#7B209C` / hover `#57134F` | 8.30 / 13.03 | 4.5 | Passa |
| "Escolher outro ponto" | `#7B209C` | `#F2E2E0` / hover `#EEDBFB` | 6.62 / 6.39 | 4.5 | Passa |
| "Horário de Brasília." | `#5C4A60` | `#F2E2E0` | 6.43 | 4.5 | Passa |
| Foco do campo de busca, colado (4.8) | `#411942` | `#FFFFFF` / `#F2E2E0` | 14.56 / 11.60 | 3.0 | Passa |

### 6.6 Pares do painel da equipe (18/12/2026)

| Elemento | Frente | Fundo | Razão | Mínimo | Resultado |
| --- | --- | --- | --- | --- | --- |
| Pílula ativa da navegação | `#FFFFFF` | `#7B209C` | 8.30 | 4.5 | Passa |
| Barra do gráfico | `#7B209C` | `#FFFFFF` / `#F9F2F9` | 8.30 / 7.55 | 3.0 | Passa |
| Trilha do denominador | `#EED7FA` | `#FFFFFF` | 1.33 | não exigido | Decorativa; o denominador está em texto |
| Rótulo do KPI | `#5C4A60` | `#FFFFFF` / `#F9F2F9` | 8.07 / 7.34 | 4.5 | Passa |
| Opção marcada: Disponível | `#004300` | `#CDF9DA` | 10.07 | 4.5 | Passa |
| Opção marcada: Indisponível | `#8A1C1C` | `#FDE4E4` | 7.68 | 4.5 | Passa |
| Opção marcada: Não informado | `#4A3F4D` | `#EDE6EE` | 8.13 | 4.5 | Passa |
| Borda das opções e dos campos | `#A65BC0` | `#FFFFFF` / `#F9F2F9` | 4.30 / 3.91 | 3.0 | Passa |
| Borda da opção marcada | `#7B209C` | `#FFFFFF` | 8.30 | 3.0 | Passa |
| Borda e ícones do `ResultadoPainel` | `#004300` / `#8A1C1C` / `#4A3F4D` | `#F9F2F9` | 10.59 / 8.44 / 9.05 | 3.0 | Passa |
| Selo "Dados simulados" | `#6B4E00` | `#FFF4D6` | 7.06 | 4.5 | Passa |
| Erro do campo | `#B3261E` | `#F2E2E0` | 5.21 | 4.5 | Passa |
| Etiqueta de categoria | `#21021E` | `#EEDBFB` | 14.80 | 4.5 | Passa |

Paleta do gráfico validada com a skill `dataviz` (`validate_palette.js`): uma única série `#7B209C`, sem paleta categórica. Os três pares proibidos da marca não aparecem.

**[decidido] D8, pino de localização.** Decidido pela usuária em 17/12/2026: o pino troca o coral do layout (2.71:1 sobre branco, única cor fora da família rosa/roxo) por **`marca-framboesa` `#B92C59`** (5.89:1 sobre branco, 4.69:1 sobre o fundo). Vale para o botão da Home e para o cartão de ponto.

---

## 7. Ícones

- SVG de 36 x 36 em `Icons/` e `Icons/HerShield-reserva-36x36/`, traço arredondado, cor `#35092F` ou branco.
- Os ícones do menu da Home são componentes SVG inline com `stroke="currentColor"` (`frontend/src/components/IconesMenu.tsx`), copiados dos desenhos de `Icons/`, porque mudam de cor no estado interativo (D6). Para ícones que mudam de cor, siga esse padrão em vez de criar arquivos "-branco". Ícones de cor fixa (olho do cabeçalho, logo) continuam como `<img src>`.
- **Ícones da Home:** todos existem. Não foi preciso criar SVG novo.
- **Ícones novos (tela "Encontrar kit", 17/12/2026):** `Icons/status-disponivel-36x36.svg` (círculo com visto), `Icons/status-indisponivel-36x36.svg` (círculo com X) e `Icons/status-nao-informado-36x36.svg` (círculo com "?"). Traço 3, pontas arredondadas, `stroke="currentColor"` com `color="#35092F"` na raiz: como `<img>` saem em `#35092F`; inline, a classe `text-*` define a cor. São usados pelo `BadgeStatus` (4.11) e serão reutilizados nos recursos de banheiro. Nenhum é explícito, então nenhum troca no modo discreto.
- **Ícones reutilizados na tela "Encontrar kit":** `seta-36x36.svg` girado (voltar), `buscar.svg`, `limpar.svg`, `relogio.svg`, `filtro-marcado.svg` / `filtro-desmarcado.svg` (referência da caixa do filtro) e `localizacao-36x36.svg` (pino). `minha-localizacao.svg` continua fora do MVP.
- **Tela "Detalhe do ponto" (v0.4):** nenhum ícone novo. Usa `localizacao`, `relogio`, os três `status-*`, a seta e o ícone do produto (`HerShield-reserva-36x36/absorvente.svg` no modo normal, `caixa-36x36.svg` no discreto). Os recursos do banheiro não têm ícone próprio: cada linha usa só o ícone de status, e o texto diz o recurso.
- Ícones citados pelo catálogo e ainda inexistentes (`lixeira`, `gota`, `colica`, `fluxo`, `humor`) serão desenhados quando as telas de banheiro e sintomas forem especificadas (decisão 4 da §8 do briefing). `colica` e `fluxo` vão precisar de versão discreta se aparecerem fora dos cartões educativos.

---

## 8. Modo discreto: textos e ícones com versão discreta

Fonte única: `src/discreto/termos.ts` (ver a skill `modo-discreto`). Toda linha abaixo precisa estar no dicionário.

### 8.1 Textos

| Chave | Modo normal | Modo discreto | Tela |
| --- | --- | --- | --- |
| `cabecalho.botao` | Modo discreto | Modo normal | Todas (mostra a ação) |
| `menu.absorvente` | Preciso de absorvente | Preciso de um kit | Home |
| `menu.higiene` | Preciso me higienizar | Encontrar banheiro | Home |
| `menu.cuidados` | Dúvidas sobre cuidados | Cuidados pessoais | Home |
| `menu.sintomas` | Tenho dúvidas sobre sintomas | Informações de saúde | Home |
| `menu.barreira` | Não consegui atendimento | Relatar dificuldade | Home |
| `reserva.confirmada` | Kit reservado! | Reserva confirmada | Reserva (título da tela). Modo normal decidido pela usuária em 17/12 (D24), como no mock; a tabela do `README.md` ainda cita "Kit menstrual reservado" |
| `kits.titulo` | Encontrar absorventes | Encontrar kits | Encontrar kit (`/kits`) |
| `ponto.kit.conteudo` | Kit com 4 absorventes | Kit com 4 itens | Detalhe do ponto, cartão de kits com kits. Pedido da usuária em 17/12; o 4 vem de `ABSORVENTES_POR_KIT`. Versão discreta decidida pela usuária em 17/12 |

Textos da Home que **não** mudam, por já serem neutros: "Como podemos ajudar?", "Escolher ponto de apoio", "Trocar ponto de apoio", "Escolhido: {nome}", "Limpar escolha" e "HerShield".

Textos da tela "Encontrar kit" que **não** mudam (já neutros; lista completa em `docs/telas/encontrar-kit.md`, seção 3): "Voltar", "Cidade, bairro ou local", "Limpar busca", "Apenas locais com estoque", "{n} pontos de apoio", "{n} kits disponíveis", "Sem kits agora", "Kits: não informado", "Aberto agora", "Fechado agora", "Ver detalhes", "Nenhum ponto tem kits agora", "Canal de apoio (simulado)", "Relatar dificuldade". "Kit" é o próprio termo neutro do dicionário, então pode aparecer nos dois modos; "absorvente" não.

Tela "Detalhe do ponto" (`/pontos/:id`): o único texto explícito é a descrição do kit (`ponto.kit.conteudo`, acima). Textos neutros, iguais nos dois modos (lista completa em `docs/telas/detalhe-ponto.md` §3): "Ponto de apoio", "{bairro}, {cidade}", "Kits neste ponto", "Como retirar", "Reserve um kit nesta tela", "Mostre o código na recepção", "Reserva válida por {n} minutos", "Reservar 1 kit", "Reservando…", "Escolher este ponto", "Este é o seu ponto escolhido", "Seu ponto agora: {nome}", "Banheiro", os 7 nomes de recurso, "Disponível / Indisponível / Não informado", "Este ponto não tem banheiro", "Ver pontos com banheiro", "Horários", "Horário de Brasília", "Escolher outro ponto", "Ponto não encontrado", os avisos de reserva indisponível. **Atenção:** a `descricao` do recurso Lixeira no catálogo cita "absorventes" e nunca pode aparecer na área pública (nem em `title` ou `aria-label`); se um dia for exibida, precisa de versão discreta.

### 8.2 Ícones

| Chave | Modo normal | Modo discreto | Tela |
| --- | --- | --- | --- |
| `icone.produto` (item 1 do menu) | `IconeAbsorvente` (desenho de `Icons/absorvente-36x36.svg`, `currentColor`) | `IconeCaixa` (desenho de `Icons/caixa-36x36.svg`, `currentColor`) | Home |
| `icone.produto` (fluxo de reserva) | `Icons/HerShield-reserva-36x36/absorvente.svg` | `Icons/caixa-36x36.svg` | Reserva |
| `icone.produto` (cartão do produto) | desenho de `Icons/HerShield-reserva-36x36/absorvente.svg`, inline, `currentColor` | desenho de `Icons/caixa-36x36.svg`, inline | Detalhe do ponto (decorativo, sem nome acessível) |
| `icone.botao-modo` | `Icons/olho-riscado.svg` | `Icons/olho-normal.svg` | Todas |
| `icone.codigo` | `ocultar-codigo.svg` (código visível) | `mostrar-codigo.svg` (código oculto) | Código de retirada |

Ícones da Home que **não** mudam: gota (higiene), livro (cuidados), coração (sintomas), balão (atendimento), setas, pino e logo. A gota (D9) e o logo (D4) ficam iguais nos dois modos por decisão da usuária em 17/12/2026.

### 8.3 Fora da tela, mas visível

- **URLs:** a barra de endereço também fica exposta. Rotas neutras e iguais nos dois modos: `/kits`, `/banheiros`, `/cuidados`, `/saude`, `/relatar`. Nunca `/absorvente`.
- **`document.title`:** neutro nos dois modos ("Início · HerShield", "Kits · HerShield").
- **`sessionStorage`:** só `hershield.discreto` (`"0"`/`"1"`) e `hershield.ponto` (só o `id` do catálogo). Nunca o texto da busca: ele fica só na memória da aba (contexto React), para continuar preenchido ao voltar de "Ver detalhes", e some ao recarregar.
- **Leitor de tela:** os avisos da troca de modo ("Textos discretos ativados" / "Textos originais ativados", D5) são neutros e não precisam de versão discreta.

---

## 9. Decisões tomadas

Todas decididas pela usuária em 17/12/2026. Detalhes nas seções indicadas e nos documentos de cada tela.

| Código | Assunto | Valor final | Onde |
| --- | --- | --- | --- |
| D1 | Roxo do destaque | `#7B209C` (`destaque`) | 1.3 |
| D2 | Fonte | Nunito | 2 |
| D3 | Margem lateral | 16 px em tudo | 3 |
| D4 | Logo no modo discreto | O mesmo logo nos dois modos | 4.1 |
| D5 | Leitor de tela na troca de modo | Rótulo mostra a ação, sem `aria-pressed`, aviso curto em `aria-live` | 4.2; `docs/telas/home.md` §6 |
| D6 | Roxo do menu | Só em hover, ativo e foco, igual nos 5 itens | 4.4 |
| D7 | Borda de "Escolher ponto de apoio" | `#C58AD9`, como no layout. Contraste baixo (2.09:1), escolha consciente da usuária; não falha WCAG AA | 4.5 |
| D8 | Cor do pino | `#B92C59` | 6.4 |
| D9 | Ícone de gota | Mantido nos dois modos | `docs/telas/home.md` §2 |
| D10 | Destino de "Escolher ponto de apoio" | Busca por cidade ou bairro, `/pontos` | `docs/telas/home.md` §1 |
| D11 a D18 | Tela "Encontrar kit" | Ver `docs/telas/encontrar-kit.md` §11 | — |
| — | Foco do campo de busca | Sem afastamento: borda `#411942` + contorno de 1 px colado (decidido pela usuária em 17/12) | 4.8 |

### 9.1 Decisões da tela "Detalhe do ponto"

Todas decididas pela usuária em 17/12/2026, no padrão recomendado. Perguntas completas em `docs/telas/detalhe-ponto.md` §11.

| Código | Assunto | Valor final | Onde |
| --- | --- | --- | --- |
| D19 | Cidade no detalhe do ponto | "{bairro}, {cidade}", como no layout; a lista de pontos continua só com o bairro | 4.14 |
| D20 | Título acima do número de kits | "Kits neste ponto" (em vez de "Produto disponível") | 4.15 |
| D21 | Banheiro do ponto | Seção "Banheiro" abaixo da reserva | 4.20 |
| D22 | Horários da semana | No fim da tela | 4.21 |
| D23 | Posição de "Escolher este ponto" | Logo abaixo de "Reservar 1 kit" | 4.19 |

### 9.2 Decisões da tela "Reserva"

Decididas pela usuária em 17/12/2026. Perguntas completas em `docs/telas/reserva.md`.

| Código | Assunto | Valor final | Onde |
| --- | --- | --- | --- |
| D24 | Título da tela no modo normal | "Kit reservado!", como no mock. No modo discreto continua "Reserva confirmada" (chave `reserva.confirmada`) | 8.1 |
