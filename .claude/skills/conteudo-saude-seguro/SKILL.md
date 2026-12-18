---
name: conteudo-saude-seguro
description: Checklist de segurança para o conteúdo educativo de saúde do HerShield (cartões de cuidados e de sintomas): fonte oficial obrigatória, aviso de limite, SAMU 192, classificação Autocuidado/Atenção/Urgência, sem diagnóstico, sem triagem e sem texto médico gerado. Use sempre que for criar, editar, revisar ou exibir cartões de `orientacoes_sobre_cuidados` ou `sintomas`, escrever qualquer texto sobre saúde, sintomas ou produtos menstruais na interface, ou quando alguém sugerir IA, quiz ou "avaliar sintomas", mesmo que o pedido pareça só de layout.
---

# Conteúdo de saúde seguro

O HerShield **informa, não diagnostica**. O conteúdo vem pronto e com fontes em `catalogo_hershield.json`. O papel do código e do agente é exibir esse conteúdo com fidelidade, não reescrevê-lo nem ampliá-lo. Um erro aqui pode levar alguém a adiar um atendimento que era urgente.

## Regras

1. **Não gerar orientação médica nova.** Não invente sintomas, causas, doses, remédios ou prazos. Pode simplificar a linguagem de um texto existente sem mudar o sentido. Se faltar informação, sinalize; não complete por conta própria.
2. **Toda tela de cartão mostra as fontes** (`fontes[]`: instituição, título, link). Cartão sem fonte não vai ao ar.
3. **Aviso de limite em toda tela de conteúdo**, visível sem rolar até o fim: *"Conteúdo educativo. Não substitui avaliação profissional. Em emergências no Brasil, ligue para o SAMU 192."* (texto de `observacoes` do catálogo). Nos sintomas, o SAMU 192 deve ser clicável (`<a href="tel:192">`).
4. **Sem diagnóstico e sem triagem automatizada.** Nada de "responda estas perguntas e descubra o que você tem", pontuação de sintomas, recomendação personalizada ou chatbot respondendo sobre sintomas. A classificação Autocuidado/Atenção/Urgência é **informativa e fixa**, não calculada a partir das respostas da usuária. Triagem e diagnóstico estão fora do escopo (§2.5).
5. **Sem pedir dados:** os cartões abrem sem localização, sem cadastro e sem perguntar idade ou ciclo.
6. **Linguagem simples:** frases curtas, voz ativa, "você", termos técnicos explicados na hora. Evite alarmismo e julgamento.
7. **Não prometer:** nada de "cura", "garante" ou "seguro". O conteúdo não garante a segurança dos locais.
8. O cartão de cuidados 10, "Como monitorar seu ciclo menstrual", é **só texto educativo**. Não crie nenhuma função de registro ou acompanhamento de ciclo (decisão 7 do briefing).

## Estrutura dos cartões (do catálogo)

**Cuidados** (`orientacoes_sobre_cuidados.itens`, 10): ícone · `nome` · `descricao` · `orientacoes_praticas[]` · `dicas_adicionais[]` · `alertas[]` (quando houver) · `fontes[]`.

**Sintomas** (`sintomas.itens`, 10): ícone · `nome` · `o_que_e` · `possiveis_causas[]` · `o_que_fazer[]` · `quando_procurar_atendimento` · `urgencia` · `fontes[]`.

Exiba os campos nessa ordem, com os títulos de seção de `estrutura`. Não esconda `urgencia` nem `alertas` atrás de "ver mais": são as partes que protegem a usuária.

## Classificação dos sintomas

Do catálogo (`sintomas.classificacao_sugerida`). Critério: *"Considerar intensidade, duração e sintomas associados, sem diagnósticos automáticos."*

| Nível | Significado | Campo do cartão | Apresentação sugerida |
| --- | --- | --- | --- |
| **Autocuidado** | Orientações para desconfortos leves | `o_que_fazer` | Neutra |
| **Atenção** | Recomendação de avaliação profissional | `quando_procurar_atendimento` | Destaque moderado + "procure a UBS" |
| **Urgência** | Orientação para buscar atendimento imediato | `urgencia` | Destaque forte + **SAMU 192** clicável |

Cada cartão traz os três níveis como seções de leitura. O app **não** escolhe o nível pela usuária. Não use só a cor para diferenciar os níveis: inclua também texto e ícone (ver skill `acessibilidade-checklist`).

## Fontes

- Mantenha `instituicao`, `titulo` e `url` exatamente como no catálogo.
- Links externos: `target="_blank" rel="noopener noreferrer"` e texto que diga para onde o link leva.
- Para conferir se as URLs respondem, use o agente `web-fetch`. Se uma fonte quebrar, sinalize para a equipe. Não troque por outra fonte escolhida por conta própria.

## Ícones citados pelo catálogo

Vários ainda não existem em `Icons/`: `lixeira`, `gota`, `produtos`, `bolsa`, `roupa`, `alimentacao`, `calendario`, `colica`, `fluxo`, `escape`, `ciclo`, `tontura`, `cabeca`, `alerta`, `inchaco`, `seios`, `humor`. Existem `absorvente`, `relogio` (em `HerShield-reserva-36x36/`) e `cuidados`. Crie os que faltarem conforme a necessidade (decisão 4), no mesmo estilo de 36×36, e lembre que, no modo discreto, os ícones explícitos do menu trocam.

## Checklist por cartão

- [ ] O texto é o do catálogo (ou uma simplificação fiel), sem informação médica nova.
- [ ] Fontes visíveis e com link.
- [ ] Aviso "não substitui avaliação profissional" presente.
- [ ] SAMU 192 presente nos sintomas, clicável.
- [ ] `urgencia`, `quando_procurar_atendimento` e `alertas` visíveis sem esconder.
- [ ] Nenhuma pergunta à usuária, nenhum cálculo de nível, nenhuma IA.
- [ ] Linguagem simples, sem promessa nem julgamento.
