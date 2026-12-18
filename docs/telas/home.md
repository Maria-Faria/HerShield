# Tela: Home (menu inicial)

Fonte: `Screens/Home.png` (402 x 874 px). Tokens e componentes: `docs/design-system.md`. As decisões D1 a D10 foram todas tomadas pela usuária em 17/12/2026; as que não aparecem aqui estão no design system (resumo na seção 9 dele).

## 1. Estrutura

```
<a class="sr-only focus:not-sr-only" href="#conteudo">Pular para o conteúdo</a>
<header>                                   Cabecalho (todas as telas públicas)
  <a href="/"> logo HerShield </a>
  <span aria-hidden="true"> divisor </span>
  <button> olho + "Modo discreto" </button>
</header>
<main id="conteudo">
  <section aria-labelledby="titulo-home">  BlocoTitulo
    <h1 id="titulo-home" tabIndex="-1">Como podemos ajudar?</h1>
  </section>
  <nav aria-labelledby="titulo-home">       menu principal
    <ul>
      <li> ItemMenu           → /kits      </li>
      <li> ItemMenu           → /banheiros </li>
      <li> ItemMenu           → /cuidados  </li>
      <li> ItemMenu           → /saude     </li>
      <li> ItemMenu           → /relatar   </li>
    </ul>
  </nav>
  BotaoSecundario "Escolher ponto de apoio" → /pontos
</main>
<div aria-live="polite" class="sr-only"></div>   anúncios (ver seção 6)
```

- Largura mínima de 320 px, sem rolagem horizontal. Em telas largas, limite o conteúdo a `max-w-md` (448 px) e centralize.
- O conteúdo cabe numa tela de 874 px de altura sem rolar. Em telas menores, a página rola normalmente; nada fica fixo no rodapé.
- As rotas são sugestões neutras (a URL fica visível na barra de endereço) e são iguais nos dois modos. O frontend-react pode trocar os nomes, desde que nenhum seja explícito.
- **[decidido] D10, destino de "Escolher ponto de apoio".** Decidido pela usuária em 17/12/2026: abre a **busca de pontos por cidade ou bairro (`/pontos`)**, **sem pedir a localização do aparelho** (decisão 6 da §8). O pino é só ilustração, e o botão nunca chama `navigator.geolocation`.
- **[decidido] D3, margem lateral:** 16 px em tudo (bloco do título, itens e botão de baixo).

## 2. Itens do menu

| # | Chave | Modo normal | Modo discreto | Ícone normal | Ícone discreto | Rota |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `menu.absorvente` | Preciso de absorvente | Preciso de um kit | absorvente (`Icons/absorvente-36x36.svg`) | caixa (`Icons/caixa-36x36.svg`) | `/kits` sem ponto escolhido; `/reserva` com ponto escolhido (seção 9; regra da usuária de 17/12) |
| 2 | `menu.higiene` | Preciso me higienizar | Encontrar banheiro | `Icons/higiene-36x36.svg` (gota) | igual | `/banheiros` |
| 3 | `menu.cuidados` | Dúvidas sobre cuidados | Cuidados pessoais | `Icons/cuidados-36x36.svg` (livro) | igual | `/cuidados` |
| 4 | `menu.sintomas` | Tenho dúvidas sobre sintomas | Informações de saúde | `Icons/sintomas-36x36.svg` (coração com pulso) | igual | `/saude` |
| 5 | `menu.barreira` | Não consegui atendimento | Relatar dificuldade | `Icons/atendimento-36x36.svg` (balão) | igual | `/relatar` |

Os ícones e a seta são SVG inline com `currentColor` (`src/components/IconesMenu.tsx`), com os desenhos de `Icons/`: escuros (`#35092F`) em repouso e brancos no estado interativo. A seta não muda com o modo.

**[decidido] D6, roxo do menu.** Decidido pela usuária em 17/12/2026: nenhum item fica roxo parado. Os 5 itens são iguais em repouso (fundo `#F9F2F9`, quadro `#EED7FA`, texto e ícones escuros). O visual roxo (fundo `#7B209C`, quadro `#A65BC0`, texto, ícone e seta brancos) é o estado de **hover** (só em aparelhos com mouse), **ativo** (clique ou toque, enquanto o dedo está na tela) e **foco pelo teclado** (`:focus-visible`), igual nos 5 itens. Detalhes em `docs/design-system.md`, seção 4.4.

Outros elementos:

| Elemento | Modo normal | Modo discreto |
| --- | --- | --- |
| Título | Como podemos ajudar? | igual |
| Botão de baixo | `Icons/localizacao-36x36.svg` + "Escolher ponto de apoio" | igual |
| Logo | `HerShield-Logo.svg` | igual (D4, decidido: mesmo logo nos dois modos) |
| Botão do cabeçalho | `Icons/olho-riscado.svg` + "Modo discreto" | `Icons/olho-normal.svg` + "Modo normal" |

Ordem, rotas e cores (em repouso e no estado interativo) são as mesmas nos dois modos. Só mudam os textos e o ícone do item 1 (absorvente → caixa).

**[decidido] D9, ícone de gota.** Decidido pela usuária em 17/12/2026: **manter a gota nos dois modos**. Ela representa água, é escura, sem cor de sangue, e o rótulo discreto "Encontrar banheiro" dá o contexto. Não haverá ícone de pia ou torneira.

## 3. Botão do cabeçalho

- **Mostra a ação que acontece ao tocar**, não o estado atual: no modo normal, olho riscado + "Modo discreto"; no discreto, olho aberto + "Modo normal".
- Troca na hora, sem recarregar, sem confirmação e sem animação. O foco **continua no botão** depois do toque, para a usuária poder voltar com Enter.
- Sem `aria-pressed`; o leitor de tela recebe um aviso curto na região `aria-live` (D5, seção 6).
- Ao voltar para a Home vindo de outra tela, o modo escolhido continua (contexto React, com `sessionStorage` opcional).

## 4. Ordem de tabulação

| Ordem | Elemento | Tecla | Observação |
| --- | --- | --- | --- |
| 1 | "Pular para o conteúdo" | Enter | Invisível até receber foco; leva a `#conteudo` |
| 2 | Logo (link para `/`) | Enter | |
| 3 | Botão do modo discreto | Enter ou Espaço | |
| 4 | Item 1 | Enter | Fica roxo enquanto tem o foco (D6) |
| 5 | Item 2 | Enter | |
| 6 | Item 3 | Enter | |
| 7 | Item 4 | Enter | |
| 8 | Item 5 | Enter | |
| 9 | "Escolher ponto de apoio" | Enter | |

- A ordem segue a ordem visual, sem `tabIndex` positivo.
- O `<h1>` tem `tabIndex={-1}`: recebe foco por código quando a usuária chega à Home pela navegação da SPA, mas não entra na ordem do Tab.
- `document.title`: "Início · HerShield" nos dois modos.

## 5. Nomes acessíveis

| Elemento | Elemento HTML | Nome acessível | Ícone |
| --- | --- | --- | --- |
| Pular | `<a href="#conteudo">` | "Pular para o conteúdo" (texto) | — |
| Logo | `<a href="/">` + `<img>` | `alt="HerShield, página inicial"` | — |
| Divisor | `<span>` | — | `aria-hidden="true"` |
| Botão do modo | `<button type="button">` | o texto visível: "Modo discreto" ou "Modo normal" | olho com `alt=""` e `aria-hidden="true"` |
| Itens 1 a 5 | `<a href>` | o rótulo visível, traduzido pelo dicionário | ícone e seta (`<svg>` inline) com `aria-hidden="true"` e `focusable="false"`, sem `<title>` |
| Botão de baixo | `<a href>` | "Escolher ponto de apoio" (texto) | pino com `alt=""` e `aria-hidden="true"` |

Todos os ícones da Home vêm acompanhados de texto que diz a mesma coisa, então são **decorativos**. Não ponha `aria-label` neles: isso faria o leitor repetir a informação e, no item 1, diria "absorvente" no modo discreto. Se algum ícone ficar sozinho no futuro, ele ganha um `aria-label` que passa pelo dicionário (`icone.produto`: "absorvente" / "caixa").

Não use `aria-label` nos links do menu: o nome tem que ser o texto visível (critério 2.5.3, rótulo no nome), para quem usa comando de voz conseguir dizer "clicar Preciso de um kit".

## 6. Estado do botão para leitor de tela

**[decidido] D5.** Decidido pela usuária em 17/12/2026:
- **sem** `aria-pressed`; o nome acessível é o texto visível, que mostra a ação ("Modo discreto, botão" / "Modo normal, botão");
- depois do toque, a região `aria-live="polite"` escreve um aviso curto e neutro: **"Textos discretos ativados"** ou **"Textos originais ativados"**. Os dois avisos ficam fora do dicionário porque não contêm termos explícitos.

Motivo: a WAI-ARIA (APG, padrão *Button*) diz que o rótulo de um botão de alternância não deve mudar quando o estado muda. O README exige que o rótulo mostre a ação e mude, então `aria-pressed` não pode ser usado junto: no modo discreto o leitor diria "Modo normal, botão de alternância, pressionado", e a usuária não saberia se "pressionado" quer dizer que o modo normal está ativo. A skill `modo-discreto` foi atualizada com esta decisão.

## 7. Contraste da Home

Nenhum par de texto falha. Detalhe completo em `docs/design-system.md`, seção 6. Pontos de atenção, nenhum deles falha WCAG:

| Elemento | Par | Razão | Ajuste | Decisão |
| --- | --- | --- | --- | --- |
| Pino de localização | `#B92C59` sobre `#FFFFFF` | 5.89 | Trocado do coral do layout (2.71) | D8, decidido pela usuária em 17/12: `#B92C59` |
| Borda de "Escolher ponto de apoio" | `#C58AD9` sobre `#F2E2E0` (e sobre o branco do botão) | 2.09 (2.62) | Nenhum. Escurecimento para `#A65BC0` recusado | D7, decidido pela usuária em 17/12: manter `#C58AD9`. Contraste baixo por escolha consciente. Não falha o 1.4.11 porque o texto identifica o botão (design system 4.5) |
| Anel de foco dos itens (roxos com foco) | `#411942` encostado em `#7B209C` | 1.75 | afastamento de 2 px (anel sobre o fundo, 11.60) | Já incluído na especificação |
| Texto, ícone e seta brancos no item interativo | `#FFFFFF` sobre `#7B209C` / quadro `#A65BC0` | 8.30 / 4.30 | — | Passa (4.5 texto, 3.0 ícone) |

## 8. Checklist de aceite da Home

- [ ] Os 5 rótulos e o ícone do item 1 trocam ao tocar no botão, sem recarregar.
- [ ] Em repouso, nenhum item é roxo. Hover (com mouse), toque/clique e foco pelo teclado deixam qualquer um dos 5 roxos, com texto, ícone e seta brancos; no celular, o roxo some quando o dedo sai.
- [ ] No modo discreto, nenhum texto da coluna "Modo normal" fica no DOM e nenhum `alt` ou `aria-label` contém "absorvente" ou "menstrua".
- [ ] O botão mostra a ação: olho riscado + "Modo discreto" no modo normal; olho aberto + "Modo normal" no discreto.
- [ ] O botão não tem `aria-pressed`; a troca anuncia "Textos discretos ativados" ou "Textos originais ativados" (D5).
- [ ] O pino é `#B92C59` (D8) e a borda do botão de baixo é `#C58AD9` (D7); o botão de baixo tem sempre texto visível.
- [ ] Tab percorre os 9 elementos na ordem da seção 4, com foco visível em todos.
- [ ] Todos os alvos têm pelo menos 44 px de altura (itens com 68 px, botão de baixo com 56 px, botão do cabeçalho com 44 px).
- [ ] Sem rolagem horizontal a 320 px e com zoom de 200%.
- [ ] `lang="pt-BR"` no `<html>` e um único `<h1>`.
- [ ] O botão "Escolher ponto de apoio" não pede a localização do aparelho.
- [ ] O item 1 segue a regra da seção 9: `/kits` sem ponto escolhido; com ponto escolhido, `/reserva` (ou o detalhe do ponto, se não der para reservar).
- [ ] Com ponto escolhido, aparecem "Trocar ponto de apoio" e "Limpar escolha"; limpar anuncia e devolve o foco ao "Escolher ponto de apoio".

## 9. Ponto de apoio escolhido

Regra definida pela usuária em 17/12/2026. Especificação completa em `docs/telas/encontrar-kit.md`, seção 1.

- Estado: contexto `PontoEscolhidoProvider` + `sessionStorage`, chave `hershield.ponto`, valor só com o `id` do catálogo (ex.: `"04"`). Some ao fechar a aba; nunca vai para URL, log ou servidor.
- **Item 1 do menu:** sem ponto escolhido, `href="/kits"` (tela "Encontrar kit"). Com ponto escolhido (**regra da usuária em 17/12, substitui a P1**), `href="/reserva"`: o toque recalcula `podeReservar(ponto, agora)` e cria a reserva simulada (ou mostra a que já está ativa) e abre a tela de kit reservado (`reserva.md`). Se o ponto estiver fechado, sem kits ou sem informação, não reserva e abre `/pontos/{id}`, onde o aviso explica o motivo. Rótulo, ícone e ordem não mudam.
- **Botão de baixo:**

| Estado | Botão | Abaixo |
| --- | --- | --- |
| Sem ponto | pino + "Escolher ponto de apoio" → `/pontos` | — |
| Com ponto | pino + "Trocar ponto de apoio" e, em segunda linha menor, "Escolhido: {nome}" → `/pontos` | `<button>` "Limpar escolha" (`BotaoTexto`, 44 px) |

- "Limpar escolha": apaga a chave, anuncia "Escolha de ponto removida." na região `aria-live` e leva o foco ao link "Escolher ponto de apoio".
- Ordem de tabulação com ponto escolhido: a da seção 4, com "Limpar escolha" no item 10.
- Os nomes dos pontos do catálogo são neutros; a segunda linha não precisa de versão discreta.
