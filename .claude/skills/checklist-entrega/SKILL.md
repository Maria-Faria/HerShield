---
name: checklist-entrega
description: Checklist e modelo do e-mail de entrega do HerShield no Hackathon Tech Girls 2026 (prazo 21/12/2026, 23h59), com destinatário, assunto, itens obrigatórios (problema, solução, relevância, tecnologias, link da HostGator e do GitHub) e os critérios de validação da demo. Use sempre que o assunto for entrega, submissão, envio final, README final, descrição do projeto, prazo do hackathon, "o que falta para entregar" ou revisão final antes do envio.
---

# Checklist de entrega

**Prazo: 21/12/2026, 23h59** (horário de Brasília). Entrega individual.
**Quem envia o e-mail é a usuária.** O agente prepara o rascunho e o checklist, e não envia nada sozinho.

## E-mail

- **Para:** `comunidade.techgirls@gmail.com`
- **Assunto:** `Entrega Hackathon Tech Girls — <Nome Completo>`. O `<Nome Completo>` é um placeholder: peça à usuária ou deixe para ela preencher. Não invente nem deduza o nome.

### Modelo

```
Olá, equipe Tech Girls!

Segue minha entrega para o Hackathon Tech Girls 2026, trilha de Saúde Pública.

Projeto: HerShield — Saúde e dignidade menstrual para mulheres

Aplicação online: <link HTTPS da HostGator>
Repositório (público): <link do GitHub>
Acesso de demonstração ao painel: <e-mail de teste> / <senha de teste>   (se aplicável)

Problema
<2 a 4 frases: a menstruação chega fora de casa e não se sabe onde há absorvente ou banheiro com água, sabonete e tranca; barreiras de acesso não são medidas.>

Solução
<2 a 4 frases: app web sem cadastro que liga a necessidade a um ponto de apoio, com reserva discreta de kit por código de uso único, filtros de banheiro, conteúdo educativo com fontes oficiais, registro anônimo de barreiras e painel coletivo para quem gere os pontos.>

Relevância
<2 a 4 frases ligadas aos pilares: prevenção, saúde menstrual, acesso ao cuidado e saúde coletiva; citar OMS 2022 / UNICEF-UNFPA 2021 (Pobreza menstrual no Brasil).>

Tecnologias
React, TypeScript, Vite, Tailwind CSS, Recharts · PHP (API REST, PDO) · MySQL · HostGator (HTTPS) · Vitest / testes de API e de concorrência.

Limites
Dados fictícios; conteúdo educativo, que não substitui atendimento profissional (SAMU 192); códigos válidos só na demonstração, sem vínculo com programas públicos.

Obrigada!
<Nome Completo>
```

Escreva os textos de problema, solução e relevância a partir do README e do briefing, sem exagero nem números que não estejam nas fontes. Revise com a skill `humanizer` antes de enviar.

## Itens obrigatórios

- [ ] Link da aplicação na HostGator, com HTTPS, abrindo em janela anônima.
- [ ] Link do GitHub **público**, abrindo sem login.
- [ ] Problema, solução, relevância e tecnologias no corpo do e-mail.
- [ ] Assunto exatamente no formato, com o nome completo preenchido.
- [ ] Credencial de demonstração do painel (conta de teste, nunca uma senha real reutilizada), se a banca for testar a área institucional.

## Repositório antes do envio

- [ ] README final atualizado: o que é, como funciona, como rodar localmente, stack, link online, limites e privacidade.
- [ ] Nenhum segredo no histórico do Git (`.env` ignorado; procure `git log -p | grep -iE "pass|secret|pepper"`).
- [ ] `.env.example` presente.
- [ ] Nome **HerShield** em todo lugar (nenhum "Âmparo").
- [ ] Último commit enviado (`git push`) e o deploy refletindo esse commit.

## Critérios de validação da demo (§7)

Confira cada um **na versão online**:

- [ ] Duas reservas simultâneas pelo último kit: só uma é aceita.
- [ ] Código duplicado, vencido ou inválido é rejeitado; o código não pode ser usado duas vezes.
- [ ] Estoque vazio leva a sugestão de outro ponto ou ao canal de apoio, e a barreira é contada.
- [ ] Recurso "não informado" aparece diferente de "indisponível".
- [ ] Rotas do painel recusam acesso sem login.
- [ ] Jornada completa navegável só com o teclado.
- [ ] Modo discreto troca todos os termos e ícones sem recarregar a página.
- [ ] Todo conteúdo educativo mostra a fonte e o aviso de limite.
- [ ] Painel mostra os denominadores e o selo "dados simulados".
- [ ] Nenhum dado pessoal coletado e nenhum segredo no repositório.

Se algum critério falhar perto do prazo, registre no README como limitação conhecida em vez de esconder, e priorize corrigir os P0.

## Linha do tempo final (21/12)

1. Até 18h: congelar funcionalidades e corrigir só bugs.
2. Até 20h: deploy final + checklist §7 online.
3. Até 22h: README final + rascunho do e-mail revisado.
4. Antes de 23h59: a usuária envia o e-mail. Guarde a confirmação de envio.
