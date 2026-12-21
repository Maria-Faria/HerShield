# HerShield

**Saúde e dignidade menstrual para mulheres**

O HerShield é uma aplicação web pensada para ajudar mulheres a encontrar absorventes, localizar banheiros com os recursos de que precisam e consultar orientações sobre saúde menstrual. A proposta prevê acesso sem cadastro e sem acompanhamento do ciclo menstrual.

> Projeto em desenvolvimento para o **Hackathon Tech Girls 2026**, na trilha de Saúde Pública. As funcionalidades descritas abaixo fazem parte do escopo do protótipo.

## Por que o HerShield?

Quando a menstruação chega de surpresa fora de casa, onde conseguir um absorvente? E como saber se há um banheiro por perto com água, sabonete e uma porta que tranque?

O HerShield propõe reunir essas informações para que cada mulher possa escolher onde buscar apoio, seja durante o trabalho, em uma viagem ou no caminho de casa. Os locais participantes também poderão identificar quais recursos faltam e onde a demanda ficou sem atendimento.

## O problema

A menstruação muitas vezes chega fora de casa: no trabalho, numa viagem, no caminho de volta. Nessa hora, a pessoa não sabe onde conseguir um absorvente nem se o banheiro mais próximo tem água, sabonete e uma porta que tranque. Quando ela não consegue atendimento, essa falha costuma não ser registrada em lugar nenhum, e quem gere os pontos de apoio fica sem dados para decidir onde repor produtos ou consertar banheiros.

## Relevância para a saúde pública

A OMS reconhece a saúde menstrual como questão de saúde e de direitos humanos (2022). No Brasil, o relatório *Pobreza menstrual no Brasil* (UNICEF/UNFPA, 2021) descreve como a falta de absorventes, de água e de banheiros adequados afeta meninas e mulheres. O HerShield atua em quatro frentes: prevenção (informação de fonte oficial), saúde menstrual (acesso a produtos e higiene), acesso ao cuidado (quando procurar a UBS ou o SAMU 192) e saúde coletiva (as barreiras viram dados para orientar compras e manutenção).

Referências:

1. OMS (2022). *WHO statement on menstrual health and rights.*
2. UNICEF (2026). *Garantir dignidade menstrual vai além do acesso a absorventes* (PeNSE 2024).
3. UNICEF/UNFPA (2021). *Pobreza menstrual no Brasil.*
4. Ministério da Saúde. *Dignidade Menstrual.*
5. Fontes de cada cartão: campo `fontes` em `catalogo_hershield.json`.

## Como funciona

No primeiro acesso, a usuária escolhe o que precisa. Para encontrar produtos ou banheiros, ela pode pesquisar por cidade ou bairro e selecionar um ponto de apoio. As orientações educativas ficam disponíveis sem informar a localização.

| Opção na tela inicial | O que a usuária pode fazer |
| --- | --- |
| **Preciso de absorvente** | Consultar o estoque dos pontos de apoio e reservar um kit para retirada. |
| **Preciso me higienizar** | Filtrar banheiros por água, sabonete, tranca, lixeira e acessibilidade. |
| **Dúvidas sobre cuidados** | Consultar orientações sobre higiene, uso e descarte de produtos menstruais. |
| **Tenho dúvidas sobre sintomas** | Ler informações gerais sobre quando procurar atendimento profissional. |
| **Não consegui atendimento** | Informar o que dificultou o acesso, sem se identificar ou escrever um relato. |

## Exemplo de retirada

Neste exemplo fictício, uma mulher está a caminho do trabalho e precisa de um absorvente.

1. A usuária escolhe **Preciso de absorvente** e pesquisa pelo bairro onde está.
2. Um centro comunitário próximo informa que há três kits disponíveis. A usuária reserva um deles.
3. O sistema gera um código temporário de uso único. Dois kits continuam disponíveis para outras pessoas.
4. No balcão do centro comunitário, a usuária mostra o código. A equipe valida a reserva, entrega o kit e registra a saída do estoque.

Se a reserva expirar ou for cancelada, o kit volta a ficar disponível. Se faltar estoque, o sistema indica outro ponto de apoio ou, quando não houver alternativa, oferece um canal de contato com a equipe responsável.

## Gestão dos pontos de apoio

A equipe responsável poderá atualizar o estoque, registrar reposições e informar as condições dos banheiros. O painel reunirá contagens de retiradas, solicitações não atendidas e problemas de infraestrutura para orientar decisões de compra e manutenção.

## Modo discreto

Em locais públicos, a usuária pode trocar termos e ícones explícitos por alternativas mais neutras. O ícone e o texto no cabeçalho indicam **o que acontece ao tocar no botão**.

| Modo atual | Botão exibido | Ação ao tocar |
| --- | --- | --- |
| Normal | Olho riscado · **Modo discreto** | Ativa o modo discreto. |
| Discreto | Olho aberto · **Modo normal** | Restaura os textos e ícones originais. |

A mudança é imediata, sem recarregar a página nem pedir confirmação. As ações continuam as mesmas nos dois modos.

| Modo normal | Modo discreto |
| --- | --- |
| Preciso de absorvente | Preciso de um kit |
| Preciso me higienizar | Encontrar banheiro |
| Dúvidas sobre cuidados | Cuidados pessoais |
| Tenho dúvidas sobre sintomas | Informações de saúde |
| Não consegui atendimento | Relatar dificuldade |
| Kit menstrual reservado | Reserva confirmada |

No modo discreto, uma caixa substitui o ícone de absorvente e o código de retirada fica oculto até a usuária tocar em **Mostrar código**. Depois, ela pode tocar em **Ocultar código** sem sair do modo discreto.

## Privacidade e limites

- O HerShield não acessa a localização do dispositivo; a busca é feita por cidade ou bairro.
- Os registros de barreiras são organizados por categoria e apresentados de forma agregada.
- O conteúdo sobre sintomas é educativo. O HerShield não realiza diagnóstico nem substitui atendimento profissional.
- Os códigos de retirada valem apenas para os pontos participantes da demonstração e não têm vínculo com programas públicos.

## Demonstração e desenvolvimento

[Abrir o HerShield](https://hershield.duckdns.org/). Os pontos de apoio do catálogo são fictícios.

Para executar localmente, use Node.js 22 ou superior, PHP 8.3 com PDO MySQL e mbstring e um banco MySQL de desenvolvimento.

1. Se já tem a aplicação configurada, mantenha seu banco e seu arquivo `.env`. Para uma instalação nova, copie `.env.example` para `.env` na raiz, configure a conexão e siga [as instruções do banco](database/README.md). Use um banco vazio. O script original `database/schema.sql` apaga as tabelas existentes.
2. Para as chaves CODIGO_PEPPER e RATE_LIMIT_PEPPER, gere dois valores distintos localmente com `node -e "for(let i=0;i<2;i++) console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Mantenha as chaves em segredo. Para o ambiente local use CORS_ORIGIN=http://localhost:5173.
3. Na raiz, com PHP no PATH, execute `php -S 127.0.0.1:8000 -t api/public api/public/router.php`.
4. Em outro terminal, execute `cd frontend`, `npm ci` e `npm run dev`. Acesse http://localhost:5173.
5. Em `frontend`, rode `npm test` e `npm run build` para validar o frontend.

## Interface e publicação

O layout responsivo está em `frontend/src/responsivo.css`. A página inicial e os cartões de pontos usam duas colunas a partir de 900 px. Cuidados e sintomas mantêm uma lista vertical em todas as larguras.

Consulte o [guia da HostGator](docs/deploy.md). Para atualizar apenas a interface de uma instalação existente, envie o conteúdo de `frontend/dist/assets` para `public_html/assets` e depois substitua `public_html/index.html` pelo novo `frontend/dist/index.html`. Preserve os arquivos da API, o .htaccess, as configurações privadas e o banco existente.
