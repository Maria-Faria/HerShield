# Tela: Kit reservado (`/reserva`)

Fonte: `Screens/Kit reserved.png` (402 x 874 px, escala 1x). Tokens e componentes: `docs/design-system.md`. Telas ligadas: `docs/telas/home.md` (item 1) e `docs/telas/detalhe-ponto.md` ("Reservar 1 kit"). A usuária pediu em 17/12 para montar a tela direto, sem etapa separada de especificação; este documento descreve o que foi implementado. Tamanhos marcados como **estimado** vieram da imagem.

Código: `src/pages/Reserva.tsx`, textos em `src/pages/reserva/decisoes.ts`, contador em `src/pages/reserva/validade.ts`, diálogo de confirmação em `src/components/DialogoConfirmacao.tsx`, camada de reserva em `src/reserva/` (`servicoReserva.ts`, `ReservaProvider.tsx`, `estoque.ts`, `useIrParaReserva.ts`). Testes: `src/pages/Reserva.test.tsx`.

---

## 1. Quando a tela aparece (regra de navegação)

**18/12 (decisão da usuária, substitui a regra de 17/12 abaixo):** reservar não guarda o ponto e `hershield.ponto` saiu. O item 1 do Início abre sempre `/kits`; a reserva nasce em "Reservar 1 kit", no detalhe do ponto. Com reserva aberta, o atalho "Ver minha reserva" do Início leva a esta tela (`home.md`, seção 9). Na própria tela: reserva expirada mostra "Reservar de novo"; cancelada mostra "Ver o ponto"; vazia (recarregou) mostra "Ir para o início".

**[substituída em 18/12] Regra da usuária em 17/12:** com um ponto escolhido, o item 1 da Home ("Preciso de absorvente" / "Preciso de um kit") leva direto a esta tela. Sem ponto escolhido, nada muda: vai para `/kits`.

| Origem | O que acontece no toque | "Voltar" leva a |
| --- | --- | --- |
| Atalho "Ver minha reserva" do Início (18/12) | link com state `{ origem: 'inicio' }` | `/` |
| "Reservar 1 kit" no detalhe | `useIrParaReserva(id, { origem: 'ponto', origemPonto })` | `/pontos/{id}` (com a origem do detalhe) |
| Endereço digitado, favorito, recarga | nada é criado | `/` |

No toque, tudo é recalculado (`podeReservar(ponto, agora)`, com o disponível já descontado):

1. **Há reserva ativa:** abre esta tela com a mesma reserva (uma por vez) e anuncia "Você já tem uma reserva aberta. Esta é a mesma reserva."
2. **Não dá para reservar** (fechado, sem kits, kits não informados ou id inválido): **não reserva**. Abre `/pontos/{id}` com `state.aviso = 'nao-reservou'`; lá o `AvisoReserva` explica o motivo e a região `aria-live` diz "Não foi possível reservar agora. Veja o motivo nesta tela."
3. **Senão:** cria a reserva e abre `/reserva`.

O `href` do item 1 é `/reserva` (o link continua um `<a>`), e o clique é tratado por código. Não há redirecionamento ao abrir `/reserva`: sem reserva em memória, a tela mostra o estado vazio (5.4). Por isso não existe laço de navegação.

Reservar **não** escolhe o ponto (`hershield.ponto` não muda).

## 2. Estrutura semântica

```
<main id="conteudo">
  <a> seta + "Voltar" </a>                                        LinkVoltar
  <h1 id="titulo-reserva" tabIndex="-1">{título}</h1>             TituloTela (foco ao chegar)
  ── reserva ativa ──────────────────────────────────────────────
  <section aria-labelledby="titulo-codigo">                       ticket
    <h2 id="titulo-codigo">Código de retirada</h2>
    <p id="codigo-retirada" data-codigo="visivel|oculto">
      visível: <span aria-hidden>492 816</span><span class="sr-only">4 9 2 8 1 6</span>
      oculto:  <span aria-hidden>••• •••</span><span class="sr-only">Código oculto</span>
    </p>
    <hr aria-hidden> (tracejado)
    relógio (aria-hidden) + "Válido até <strong>10h30</strong>"
      / <span role="timer" aria-live="off">Faltam 30 min</span> · Uso único        (D29)
  </section>
  <section aria-labelledby="nome-ponto-reserva"> pino + <h2>{nome}</h2> + {rua}, {numero}, {bairro}, {cidade} </section>   (D25, 18/12)
  <p> Mostre o código na recepção </p>
  <p> Código válido só nesta demonstração. Sem vínculo com o Meu SUS Digital ou programas públicos. </p>   (M6)
  <button aria-controls="codigo-retirada"> olho + "Ocultar código" | "Mostrar código" </button>
  <button aria-haspopup="dialog"> Cancelar reserva </button>
  <dialog role="alertdialog" aria-modal="true"                    só enquanto aberto (D26)
          aria-labelledby="dialogo-cancelar-titulo" aria-describedby="dialogo-cancelar-texto">
    <h2>Cancelar a reserva?</h2> <p>O kit volta a ficar disponível para outras pessoas.</p>
    <button> Não, manter reserva </button> <button> Sim, cancelar </button>
  </dialog>
  ── expirada / cancelada / vazia: texto + ações (seção 5) ───────
  <div role="status" aria-live="polite" class="sr-only"> anúncios </div>
</main>
```

`document.title`: "Reserva · HerShield" em todos os estados e nos dois modos. Nada na URL além de `/reserva`.

## 3. Textos (modo normal e modo discreto)

| Elemento | Modo normal | Modo discreto |
| --- | --- | --- |
| `<h1>` com reserva ativa | Kit reservado! (`reserva.confirmada`, D24) | Reserva confirmada |
| Título do ticket | Código de retirada | igual |
| Código | visível ("492 816") ao criar | **oculto** ("••• •••") até tocar em "Mostrar código" (D32: ver 4) |
| Validade | Válido até **{hora}** / **Faltam {n} min** (último minuto: **Faltam 0:45**) · Uso único (D29) | igual |
| Ponto | {nome} / {rua}, {numero}, {bairro}, {cidade} (D25, alterada em 18/12; ex.: "Rua das Violetas, 120, Centro, Porto Lilás") | igual |
| Instrução | Mostre o código na recepção | igual |
| Aviso de limite (M6, briefing §3.4; aprovado pela usuária em 18/12) | Código válido só nesta demonstração. Sem vínculo com o Meu SUS Digital ou programas públicos. Fica logo abaixo da instrução, centralizado, em texto secundário (16 px, `text-tinta-suave`), fora da caixa da instrução. Texto em `TEXTOS_RESERVA.limiteDemo` | igual (sem termo explícito) |
| Botão do código | Ocultar código (olho riscado) / Mostrar código (olho aberto) | igual |
| Link de baixo | Cancelar reserva | igual |
| Diálogo (D26) | **Cancelar a reserva?** / "O kit volta a ficar disponível para outras pessoas." / "Não, manter reserva" / "Sim, cancelar" | igual (neutro: "kit" vale nos dois modos) |
| Expirada | **Reserva expirada** / "O código não vale mais. O kit voltou para o ponto." / "Reservar de novo" (ou "Ver o ponto") / "Ir para o início" | igual |
| Cancelada | **Reserva cancelada** / "O kit voltou para o ponto." / "Ver o ponto" / "Ir para o início" | igual |
| Vazia | **Nenhuma reserva aberta** / "Não há reserva aberta nesta página. Ao recarregar, a reserva some deste aparelho." / "Ir para o início" | igual |

O único texto explícito é o `<h1>` no modo normal. O mock não tem ícone de produto nesta tela, então não há ícone a trocar (D31).

## 4. Código de retirada

- 6 dígitos (o mock mostra "492 816"), gerados com `crypto.getRandomValues` com amostragem por rejeição (sem viés); **nunca** `Math.random`. Exibidos em dois grupos de 3.
- Uso único e temporário: vale `TTL_RESERVA_MIN` minutos (`src/config/reserva.ts`, hoje 30). "Válido até" mostra a hora de expiração em São Paulo ("10h30", "9h05", "18h").
- **Só em memória** (`ReservaProvider`, acima das rotas). Nunca vai para URL, `state` do roteador, `sessionStorage`, `localStorage`, cookie, console ou rede. Recarregar a página perde a reserva (aceito na demo).
- Leitor de tela: o número visual é `aria-hidden`; o texto lido é cada dígito separado por espaço ("4 9 2 8 1 6").
- Visibilidade (D32): o estado "código visível" fica no `ReservaProvider` (`codigoVisivel`), não na tela, e deixa de depender do modo depois de criado:
  - ao criar a reserva: visível no modo normal, oculto no discreto;
  - entrar no modo discreto **sempre** oculta (com a tela aberta ou não);
  - voltar ao modo normal **não** mostra: o código continua como estava até a pessoa tocar em "Mostrar código".
- O botão alterna "Mostrar código" / "Ocultar código" nos dois modos (como no mock), então "Mostrar código" existe também no modo normal sempre que o código estiver oculto. Sem `aria-pressed` (o rótulo já mostra a ação, mesmo critério da D5); anuncia "Código visível." / "Código oculto.". Ocultar é só visual: o código não sai da memória.
- Trocar de modo não recarrega a tela nem perde o código.

## 5. Estados

### 5.1 Ativa (o layout)
Ticket, ponto, instrução, botão do código e "Cancelar reserva".

### 5.2 Expirada
Ao chegar a `expiraEm`, o `ReservaProvider` marca a reserva como expirada (timer) e o kit volta ao saldo. A tela troca para "Reserva expirada", o foco vai para o `<h1>` e a região `aria-live` diz "A reserva expirou. O kit voltou para o ponto." Ação principal: "Reservar de novo" se o ponto ainda puder reservar agora; senão "Ver o ponto" (D27).

### 5.3 Cancelada
"Cancelar reserva" abre o diálogo "Cancelar a reserva?" (D26). "Não, manter reserva" ou Esc fecham o diálogo, a reserva continua igual e o foco volta para "Cancelar reserva". "Sim, cancelar" libera o kit: ele volta ao saldo, a tela troca para "Reserva cancelada", o foco vai para o `<h1>` e o anúncio diz "Reserva cancelada. O kit voltou para o ponto." Se a reserva expirar com o diálogo aberto, o diálogo some junto com a reserva ativa e vale a 5.2.

### 5.4 Vazia (recarregou ou abriu `/reserva` direto)
"Nenhuma reserva aberta" + link primário "Ir para o início" (D28). Não redireciona.

## 6. Regras de estoque (simulação)

- `disponivel = saldo_fisico − reservas_ativas`, nunca abaixo de 0 (`src/reserva/estoque.ts`). Na simulação, `kits_absorventes` do catálogo é o saldo físico. `null` continua "não informado" e nunca vira número.
- `usePontos()` já devolve o disponível descontado: a lista de `/kits`, o detalhe e a Home veem o saldo 1 menor durante a reserva, e o valor volta ao cancelar ou expirar.
- A reserva só é criada com `disponivel > 0` e o ponto aberto. Uma reserva ativa por vez; toque duplo não cria duas.
- O serviço (`servicoReserva.ts`) é trocável pela API (`POST /api/reservas`, `POST /api/reservas/cancelamento` com o código no corpo, nunca na URL; decisão 11 do briefing) com `usarServicoReserva`, no mesmo padrão de `src/dados/pontos.ts`.

## 7. Teclado e anúncios

Ordem do Tab (reserva ativa): Pular para o conteúdo, logo, botão do modo, Voltar, Ocultar/Mostrar código, Cancelar reserva. Ao chegar pela SPA, o foco vai para o `<h1>`. Foco visível com o anel padrão (3 px afastado 2 px).

Diálogo de cancelamento (D26): `<dialog>` nativo aberto com `showModal()` (o resto da página fica inerte e o fundo escurece), `role="alertdialog"`, `aria-modal="true"`, título e texto ligados por `aria-labelledby` e `aria-describedby`. O foco inicial vai para "Não, manter reserva" (a opção segura). Tab e Shift+Tab ficam presos entre os dois botões. Esc equivale a "Não". Ao fechar sem cancelar, o foco volta para "Cancelar reserva".

Contador (D29): `role="timer"` com `aria-live="off"`, fora de qualquer região viva; o leitor de tela lê o valor só quando a pessoa chega nele. O texto muda uma vez por minuto (e por segundo no último minuto), com um timer por mudança e sem animação (nada a desligar em `prefers-reduced-motion`).

Anúncios (`role="status"`, `aria-live="polite"`): reserva já existente; "Faltam 5 minutos para a reserva expirar." (uma vez; o contador visível não é anunciado); expirou; cancelada; código visível/oculto. No detalhe, quando o toque não pôde reservar: "Não foi possível reservar agora. Veja o motivo nesta tela."

## 8. Medidas (estimadas na imagem)

| Elemento | Layout | Implementação |
| --- | --- | --- |
| Título | ≈ 36 px, 800, centralizado, ≈ 120 px abaixo do "Voltar" | `2.25rem/2.625rem`, `font-extrabold`, `mt-[7.5rem]` (64 px abaixo de 360 px de largura) |
| Ticket | 358 x 210, raio ≈ 20, fundo `#F1E3F9`, borda `#D4B3E5` | largura total com margem de 16 px (D3), `rounded-bloco`, `lilas-50`, `borda-cartao` |
| Recortes laterais | semicírculos ≈ 18 x 36 na altura do código | `span` decorativos com fundo `fundo` |
| Código | ≈ 56 px, 800 | `3.5rem/4.5rem`, `font-extrabold` |
| Linha tracejada | 2 px, lilás | `border-dashed` `roxo-300`, decorativa |
| Relógio | 34 px | `IconeRelogio` 34 |
| Ponto | pino + nome 20 px 700 + localização 17 px, sem fundo | idem |
| Instrução | caixa ≈ 50 px, `#F7ECF9`, raio ≈ 14 | `superficie`, `rounded-xl`, `min-h-[3.125rem]` |
| Botão do código | 52 px, roxo, ícone branco 32 | `BotaoPrimario grande` |
| Cancelar reserva | roxo, 20 px, 700, sublinhado | `<button>` com o visual do `LinkTexto destaque`, alvo de 44 px |
| Contador (D29) | não existe no mock | 2ª linha do bloco de "Válido até", 17 px, "Faltam 12 min" em 700 + " · Uso único" em 400 |
| Diálogo (D26) | não existe no mock | caixa branca, largura total menos 16 px de cada lado (máx. 384 px), raio `bloco`, borda `borda-cartao`, padding 24 px; título 20 px 700, texto 16 px; botões empilhados de 44 px no mínimo com 12 px entre eles (primário "Não, manter reserva", secundário "Sim, cancelar"); fundo `tinta` a 60% |

## 9. Contraste

| Elemento | Frente | Fundo | Razão | Resultado |
| --- | --- | --- | --- | --- |
| Título | `#21021E` | `#F2E2E0` | 15.32 | Passa |
| Texto e código no ticket | `#21021E` | `lilas-50` `#F4E8F8` | 16.25 | Passa |
| Relógio | `#35092F` | `#F4E8F8` | 14.41 | Passa (decorativo) |
| Instrução | `#21021E` | `#F9F2F9` | 17.49 | Passa |
| Aviso de limite (M6) | `#5C4A60` | `#F2E2E0` | 6.43 | Passa |
| Botão do código | `#FFFFFF` | `#7B209C` | 8.30 | Passa |
| Cancelar reserva | `#7B209C` | `#F2E2E0` | 6.62 | Passa |
| Pino | `#B92C59` | `#F2E2E0` | 4.69 | Passa (decorativo) |
| Borda do ticket, recortes e tracejado | `#D4B3E5` / `#C58AD9` | | | Decorativos, sem informação |
| Contador (D29) | `#21021E` | `#F4E8F8` | 16.25 | Passa |
| Título e texto do diálogo | `#21021E` | `#FFFFFF` | 19.23 | Passa |
| "Não, manter reserva" | `#FFFFFF` | `#7B209C` | 8.30 | Passa |
| "Sim, cancelar" | `#21021E` | `#FFFFFF` | 19.23 | Passa; borda `#C58AD9` = exceção D7 (botão com texto) |
| Anel de foco no diálogo | `#411942` | `#FFFFFF` | 14.56 | Passa |

## 10. Decisões D24 a D32 (decididas pela usuária em 17/12)

Todas aplicadas. Textos em `src/pages/reserva/decisoes.ts`; o título em `src/discreto/termos.ts`.

**D24. Título no modo normal.** Decidido pela usuária em 17/12: **"Kit reservado!"**, como no mock. No modo discreto continua "Reserva confirmada" (chave `reserva.confirmada`). `docs/design-system.md` 8.1 e a skill `modo-discreto` já foram atualizados. Divergência que resta: o `README.md` (tabela do modo discreto) e o `BRIEFING-CONSTRUCAO.md` ainda citam "Kit menstrual reservado"; a correção é da documentacao-entrega.

**D25. Endereço do ponto.** Decidido pela usuária em 17/12: **só bairro e cidade** ("Tinga, Serra Violeta"), como no detalhe (D11 e D19). **Alterada pela usuária em 18/12:** com o catálogo v1.4, mostra rua e número fictícios, igual ao detalhe: "{rua}, {numero}, {bairro}, {cidade}" (função `enderecoCompleto`). Sem rua no catálogo, volta a "{bairro}, {cidade}".

**D26. Confirmação ao cancelar.** Decidido pela usuária em 17/12: **sim, pergunta antes**. Diálogo "Cancelar a reserva?" / "O kit volta a ficar disponível para outras pessoas." com "Não, manter reserva" (foco inicial) e "Sim, cancelar". Detalhes em 5.3 e 7.

**D27. Reserva expirada.** Decidido pela usuária em 17/12: **"Reserva expirada" + "Reservar de novo" (ou "Ver o ponto", se não der) + "Ir para o início"**. Não volta sozinho para o detalhe.

**D28. Abrir `/reserva` sem reserva (recarregar).** Decidido pela usuária em 17/12: **"Nenhuma reserva aberta" + "Ir para o início"**, sem redirecionar.

**D29. Contagem regressiva.** Decidido pela usuária em 17/12: **contador visível**, além de "Válido até". Formato "Faltam 12 min" e, no último minuto, "Faltam 0:45". Fica no bloco de "Válido até" (o mock não tem outro lugar), fora de qualquer região `aria-live`. O leitor de tela continua ouvindo só o aviso dos 5 minutos e o da expiração.

**D30. Reserva aberta e toque em "Reservar 1 kit" em outro ponto.** Decidido pela usuária em 17/12: **mostrar a reserva que já existe**, com o aviso "Você já tem uma reserva aberta. Esta é a mesma reserva." Uma por vez.

**D31. Ícone de produto.** Decidido pela usuária em 17/12: **sem ícone, como no mock**. Nada a trocar no modo discreto nesta tela.

**D32. Saindo do modo discreto com o código oculto.** Decidido pela usuária em 17/12: **o código continua oculto**. Regras em 4.

## 11. Checklist de aceite

- [x] Home com ponto aberto vai para `/reserva` e cria a reserva; com ponto fechado ou sem kits vai para o detalhe e não cria; com reserva ativa mostra a mesma.
- [x] Código de 6 dígitos via `crypto.getRandomValues`, lido dígito a dígito.
- [x] Nada vai para storage, URL, cookie, console ou rede.
- [x] Expiração e cancelamento devolvem o saldo; o saldo nunca fica negativo.
- [x] Modo discreto oculta e mostra o código e troca o título, na hora; voltar ao normal mantém o código oculto (D32).
- [x] Título "Kit reservado!" / "Reserva confirmada" (D24).
- [x] "Cancelar reserva" pede confirmação num diálogo acessível: foco em "Não", Tab preso, Esc = "Não", foco volta ao botão (D26).
- [x] Contador "Faltam N min" / "Faltam 0:45" visível, fora de região `aria-live` (D29).
- [x] Recarregar mostra o estado vazio, sem laço.
- [x] Foco no título ao chegar e ao mudar de estado; anúncio só aos 5 minutos e ao expirar.
