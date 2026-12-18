---
name: acessibilidade-checklist
description: Checklist WCAG 2.1 AA do HerShield, com contrastes já calculados para as cores da marca (#411942, #57134F, #B92C59, #CA3C6D), navegação por teclado, foco visível, aria-label, alvo de toque, mobile-first e leitura em voz alta (P1). Use sempre que for criar ou revisar componentes, telas, cores, botões, formulários, ícones, gráficos do painel ou o design system, ao testar a jornada só com o teclado, ou quando alguém escolher cores de texto e fundo, mesmo que o pedido não diga "acessibilidade".
---

# Acessibilidade (WCAG 2.1 AA)

Critério de aceite (§7): *"Jornada completa navegável só com o teclado."* Público: qualquer mulher, muitas vezes no celular, com pressa, em lugar público e talvez com pouca bateria ou sinal. Acessibilidade aqui também é usabilidade sob estresse.

## Contraste das cores da marca (calculado)

| Cor | Sobre branco `#FFF` | Sobre preto | Uso permitido |
| --- | --- | --- | --- |
| `#411942` | **14.56** | 1.44 | Texto de qualquer tamanho sobre branco; fundo com texto branco |
| `#57134F` | **13.03** | 1.61 | Igual à anterior |
| `#B92C59` | **5.89** | 3.57 | Texto normal sobre branco; botão com texto branco |
| `#CA3C6D` | **4.80** | 4.38 | Texto normal sobre branco (passa por pouco, 4.5); botão com texto branco. Em fundos não brancos, recalcule |

Combinações que **falham** para texto (mínimo de 4.5:1; 3:1 só para texto grande ≥ 24 px, ou ≥ 18,66 px em negrito):
- `#411942` sobre `#CA3C6D`: 3.04 (só texto grande).
- `#57134F` sobre `#CA3C6D`: 2.72 ✗
- `#411942` sobre `#B92C59`: 2.47 ✗
- Rosas da marca sobre cinza-claro ou bege: recalcule antes de usar.

Contraste não-texto (1.4.11): a informação visual **necessária para identificar** um componente ou o estado dele precisa de 3:1 contra o fundo adjacente. Isso vale sempre para borda de campo de formulário, caixa de checkbox, ícone que é o único rótulo de um botão e anel de foco. Já a borda de um botão que **tem texto visível** não é exigida, porque o texto identifica o controle. Para fazer as contas, use a fórmula de luminância relativa da WCAG ou um verificador de contraste. Não confie no olho.

**Exceção registrada (D7, decidida pela usuária em 17/12/2026):** a borda do botão "Escolher ponto de apoio" / "Trocar ponto de apoio" na Home fica `#C58AD9`, como no layout, com 2.09:1 contra o fundo `#F2E2E0` (2.62:1 contra o branco do botão). A usuária recusou o escurecimento por escolha consciente. **Não é falha AA** enquanto: o botão tiver sempre texto visível; o foco for o anel `#411942` afastado 2 px (11.60:1); nenhum estado depender só da borda. Não estenda essa cor a borda de campo nem a controle sem texto (use `#A65BC0`, 3.43:1 sobre o fundo e 4.30:1 sobre o branco). Ao revisar, registre a D7 como exceção aceita e não como achado.

## Teclado e foco

- Toda ação é alcançável com Tab, Shift+Tab, Enter e Espaço, na ordem visual. Esc fecha diálogos.
- **Foco visível sempre.** Nunca use `outline: none` sem substituto. No Tailwind: `focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#411942]`, com no mínimo 3:1 contra o fundo.
- O anel de 3 px afastado 2 px é o padrão de todos os controles. No item roxo do menu (`#7B209C`), o afastamento é obrigatório: encostado no roxo, o anel `#411942` teria só 1.75:1.
- **Exceção registrada (foco do campo de busca, decidida pela usuária em 17/12/2026):** ela pediu para tirar o espaço entre o campo e o anel. No `CampoBusca`, o indicador fica no container, colado na borda, quando o input tem `:focus-visible`. A borda de 2 px troca de `#A65BC0` para `#411942`, e um contorno de 1 px na mesma cor, **sem afastamento** (`outline-offset: 0`), completa 3 px por fora da borda. Contraste do indicador: **14.56:1** sobre o branco do campo e **11.60:1** sobre o fundo `#F2E2E0`. Não é falha AA. O input fica sem outline próprio só porque o container mostra o indicador; nunca tire os dois. **Vale só para o campo de busca**: os outros controles, inclusive o botão "Limpar busca" dentro do campo, continuam com o anel de 3 px afastado 2 px. Ao revisar, registre essa exceção como aceita e não como achado. Detalhes em `docs/design-system.md` 4.8.
- Use `<button>` para ações e `<a href>` para navegação. Nada de `div onClick`.
- Link "Pular para o conteúdo" como primeiro foco.
- Ao trocar de tela na SPA, leve o foco ao `<h1>` da nova tela (`tabIndex={-1}` + `focus()`) e atualize `document.title`.
- Diálogos: foco preso dentro, volta ao gatilho ao fechar, `role="dialog"` e `aria-modal="true"`.
- Filtros de banheiro como checkboxes reais (`<input type="checkbox">` com `<label>`). Os ícones `filtro-marcado` e `filtro-desmarcado` são apenas visuais.

## Semântica e ARIA

- Ícones com significado: `aria-label` ou `alt` descritivo, **traduzido pelo modo discreto** (ver skill `modo-discreto`). Ícones decorativos: `alt=""` ou `aria-hidden="true"`.
- Botão só com ícone precisa de nome acessível.
- O status do recurso (Disponível / Indisponível / Não informado) aparece em **texto + ícone**, nunca só pela cor. O mesmo vale para "Aberto agora / Fechado agora" e para os níveis Autocuidado / Atenção / Urgência.
- Mensagens dinâmicas (reserva criada, erro, sem estoque) em uma região `aria-live="polite"`. Use `assertive` só para erro bloqueante.
- **Botão de alternância com rótulo que muda** (o botão do modo discreto, decisão D5): **sem `aria-pressed`**. A WAI-ARIA (APG, padrão *Button*) diz que, com `aria-pressed`, o rótulo não deve mudar; o README exige que ele mostre a ação e mude. O nome é o texto visível, e a troca é anunciada numa região `aria-live="polite"` ("Textos discretos ativados" / "Textos originais ativados"). Para alternâncias com rótulo fixo, use `aria-pressed` ou um checkbox real. Detalhes na skill `modo-discreto`.
- Formulários: `<label>` ligado ao campo, erros com `aria-describedby` e `aria-invalid`, contador "x/300" no relato anunciado de forma discreta.
- Hierarquia de títulos correta (um `h1` por tela) e `lang="pt-BR"` no `<html>`.

## Toque e layout (mobile-first)

- Alvos de toque com **no mínimo 44×44 px** (os botões do menu inicial devem ser bem maiores) e 8 px de espaço entre eles.
- Layout a partir de 320 px de largura, sem rolagem horizontal, funcionando com zoom de 200%.
- Unidades relativas (`rem`) para texto. Não bloqueie o zoom (`user-scalable=no` é proibido).
- Respeite `prefers-reduced-motion`.

## Linguagem

Frases curtas, palavras comuns, verbos de ação nos botões ("Reservar kit", "Ver banheiros"). Evite siglas sem explicação (escreva "UBS (posto de saúde)" na primeira vez).

## Painel (Recharts)

- Gráfico também em forma de texto ou tabela (dados acessíveis), com título e denominador visíveis.
- Séries diferenciadas por mais do que cor (rótulos diretos ou padrões). Use a skill `dataviz` para a paleta.
- Selo "dados simulados" como texto, não só como imagem.

## Leitura em voz alta (P1)

Só depois do P0. Botão "Ouvir" nos cartões de cuidados e sintomas com `window.speechSynthesis` (`lang = 'pt-BR'`), com controles de parar e pausar acessíveis pelo teclado. Não dispare a leitura automaticamente. Lembre que, em público, a voz pode expor a usuária; no modo discreto, o botão continua disponível, mas nunca toca sozinho.

## Como testar

1. Faça toda a jornada (menu → busca → ponto → reserva → código → voltar) **só com o teclado**.
2. Rode o axe (extensão ou `@axe-core/react` em desenvolvimento) em cada tela: zero violações sérias.
3. Teste no Chrome com zoom de 200% e largura de 320 px (skill `claude-in-chrome`).
4. Faça uma passada com leitor de tela (NVDA no Windows ou TalkBack) pelo menu e pela reserva.
5. Verifique o contraste de toda combinação nova de cor.

## Checklist

- [ ] Contraste AA em todos os textos e componentes (tabela acima); a borda `#C58AD9` do botão secundário é a exceção D7, aceita enquanto ele tiver texto.
- [ ] Botão do modo discreto sem `aria-pressed`, com aviso `aria-live` na troca (D5).
- [ ] Jornada completa só com o teclado; foco sempre visível.
- [ ] Anel de foco de 3 px afastado 2 px em todos os controles (afastamento obrigatório no item roxo); só o campo de busca usa a borda `#411942` + contorno de 1 px colado (exceção aceita de 17/12).
- [ ] Nada de `div` clicável; diálogos acessíveis.
- [ ] Ícones com nome acessível (neutro no modo discreto) ou ocultos.
- [ ] Estados em texto + ícone, nunca só pela cor.
- [ ] Alvos ≥ 44 px; layout a partir de 320 px; zoom de 200% sem quebrar.
- [ ] `aria-live` nas mensagens de reserva e de erro.
- [ ] Gráficos com alternativa em texto e denominadores.
