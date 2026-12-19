---
name: privacidade-dados-minimos
description: Regras de privacidade e segurança do HerShield (dados mínimos e LGPD): dados proibidos, o que pode ir para log, hash de código, rate limit com `tentativas_codigo`, `.env` fora do Git, CORS, sessão do painel e relatos anônimos com moderação. Use sempre que for escrever ou revisar endpoints PHP, formulários, logs, autenticação de admin, configuração de servidor, analytics, `.gitignore` ou qualquer código que receba, guarde ou registre dados de quem usa o app, e antes de rodar /security-review, mesmo que o pedido não fale em privacidade.
---

# Privacidade e dados mínimos

Premissa do produto: a usuária não se cadastra e o sistema não sabe quem ela é. O que não é coletado não vaza. Por isso a regra padrão é **não coletar**. Toda coluna, campo ou log novo precisa de um motivo ligado a um requisito do briefing.

## Dados proibidos (área pública)

Nunca peça, guarde nem registre: nome, CPF, RG, telefone, e-mail, data de nascimento ou idade, endereço, **localização do dispositivo** (sem Geolocation API, sem GPS; a busca é por cidade ou bairro), dados do ciclo, histórico de saúde, sintomas da usuária, fotos.

Também não use analytics de terceiros, pixels, fingerprinting nem cookies de rastreamento. O único dado de sessão da área pública é a preferência do modo discreto, que fica em `sessionStorage` no próprio aparelho.

O único cadastro é o de **administradores** (`administradores: email, senha_hash, ponto_id`).

## Código de retirada

- 6 dígitos numéricos (ex.: `482 913`), gerados com `random_int` (CSPRNG). Um milhão de combinações só é seguro junto com HMAC + pepper, uso único, TTL de 30 min e rate limit.
- Banco guarda só `codigo_hash`: HMAC-SHA256 com `CODIGO_PEPPER` do `.env` (o pepper é passado já validado, nunca lido com `getenv()` na hora do hash). Detalhes na skill `regras-estoque`.
- O código em claro aparece **só** na resposta do `POST /api/reservas`. Ele nunca vai para log, URL, query string, mensagem de erro, analytics ou e-mail.
- Cancelamento: `POST /api/reservas/cancelamento` com `{ "codigo": "..." }` no corpo. **Não existe** `DELETE /api/reservas/{codigo}`.
- Status: `POST /api/reservas/status` com `{ "codigo": "..." }` no corpo → `{"status": "ativa"|"retirada"|"cancelada"|"expirada"}` e nada mais (nem horário, nem ponto). Inexistente, malformado ou já apagado pela retenção: o mesmo 404 neutro do cancelamento.

## Nada da usuária em URL

Nenhum código de retirada, termo de busca ou dado da usuária vai em path ou query string. O access log da HostGator grava a URL inteira de cada requisição, junto com o IP e o horário, e a API não controla esse log. Esses valores vão sempre no corpo JSON de um `POST`. Não há exceção nem a saída "documentar o risco".

- **Decisão nº 12:** `GET /api/pontos` não recebe termo de busca nem bairro na query string. A API devolve a lista completa de pontos (são 10) e o front filtra localmente por cidade, bairro, necessidade e recursos.
- O mesmo vale para o `Referer`: com `Referrer-Policy: no-referrer`, nem a URL do front vaza para terceiros.
- Ids internos de ponto (`/api/pontos/{id}`, `/api/admin/pontos/{id}/recursos`, `/api/admin/relatos/{id}`) podem ir no path: não identificam a usuária.

## Rate limit (`tentativas_codigo`)

Igual a `database/schema.sql`:

```sql
CREATE TABLE tentativas_codigo (
  ip_hash  CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  acao     ENUM('reserva','reserva_tentativa','cancelamento','status','validacao','relato','login','evento') NOT NULL,
  janela   DATETIME     NOT NULL,
  contagem INT UNSIGNED NOT NULL DEFAULT 1,
  PRIMARY KEY (ip_hash, acao, janela),
  KEY idx_tentativas_janela (janela)
);
```

- `ip_hash = HMAC-SHA256(chave do IP, RATE_LIMIT_PEPPER)`. **Nunca grave o IP em claro.** O `RATE_LIMIT_PEPPER` é validado no bootstrap junto com o `CODIGO_PEPPER` (ver "Segredos e `.env`").
- `acao` separa o limite de cada endpoint: estourar o limite de reservas não bloqueia relatos.
- `janela` = início da janela truncada em UTC, no tamanho da janela daquela `acao`: `gmdate('Y-m-d H:i:s', intdiv(time(), $segundos) * $segundos)`.
- Incremente de forma atômica, **antes** de consultar o banco (inclusive com entrada malformada), e depois leia o valor:
  `INSERT INTO tentativas_codigo (ip_hash, acao, janela, contagem) VALUES (?, ?, ?, 1) ON DUPLICATE KEY UPDATE contagem = contagem + 1`.
- Limites por IP (nunca afrouxados para um teste passar), as mesmas ações da skill `regras-estoque`. `validacao` conta também por `admin_id`:

| `acao` | Endpoint | Janela | Limite |
| --- | --- | --- | --- |
| `reserva` | `POST /api/reservas`, **só reservas criadas (201)** (decisão da usuária, 18/12: CGNAT). Conferida e incrementada dentro da transação da reserva, logo depois do lock do estoque (ordem estoque → cota); recusas (409, 404, 400) fazem rollback e não gastam a cota | 30 min | 2 |
| `reserva_tentativa` | `POST /api/reservas`, toda tentativa, antes de tudo (contra abuso). | 10 min | 10 |
| `cancelamento` | `POST /api/reservas/cancelamento` | 10 min | 5 |
| `status` | `POST /api/reservas/status` (o app consulta ao abrir o Início ou a reserva, ao voltar à aba e a cada 30 s na tela da reserva). | 10 min | 30 |
| `validacao` | retirada no balcão (`POST /api/admin/retiradas`, só com login) | 10 min | 20 |
| `relato` | `POST /api/relatos` | 10 min | 5 |
| `login` | `POST /api/admin/login` | 10 min | 10 |
| `evento` | `POST /api/tentativas-sem-opcao` (contagem D16) | 10 min | 10 |

- Acima do limite: HTTP 429 com mensagem neutra.
- **Por que só 2 reservas em 30 min:** uma pessoa precisa de uma reserva por vez (a segunda cobre um cancelamento e uma nova tentativa). Um limite maior deixa uma pessoa só segurar o estoque de um ponto, renovando reservas sem retirar. O rate limit não basta sozinho, porque trocar de IP é barato: a API também aplica o **teto de reservas ativas por ponto** (padrão: no máximo 50% do `saldo_fisico` em reserva ao mesmo tempo, `TETO_RESERVAS_PCT`), descrito na skill `regras-estoque`.
- **`evento`:** o `POST /api/tentativas-sem-opcao` só grava `eventos.tipo = 'busca_sem_opcao'` com `ponto_id = NULL`. O corpo não leva termo de busca, bairro nem filtro; o limite impede que alguém infle o indicador D16.

### De onde vem o IP

O IP do rate limit vem **só** de `$_SERVER['REMOTE_ADDR']`. `X-Forwarded-For`, `Client-IP` e parecidos são enviados pelo cliente e qualquer um os falsifica, então são ignorados. A única exceção é um proxy confiável conhecido, com uma lista fixa de IPs: **confirmar no plano da HostGator** se existe proxy reverso (ou Cloudflare) na frente do PHP. Enquanto não for confirmado, a lista fica vazia.

IPv6: uma pessoa recebe um /64 inteiro e pode trocar de endereço à vontade dentro dele. Por isso o IPv6 é agrupado pelo prefixo /64 antes do HMAC. IPv4 mapeado em IPv6 (`::ffff:a.b.c.d`) conta como IPv4.

```php
// Confirmar no plano: IPs fixos do proxy reverso, se houver. Vazio = sem proxy.
const PROXIES_CONFIAVEIS = [];

function ipCliente(): string {
    $remoto = $_SERVER['REMOTE_ADDR'] ?? '';
    if ($remoto !== '' && in_array($remoto, PROXIES_CONFIAVEIS, true)) {
        // Só aqui o X-Forwarded-For vale. O último item é o que o proxy confiável viu.
        $lista = array_map('trim', explode(',', $_SERVER['HTTP_X_FORWARDED_FOR'] ?? ''));
        $ultimo = end($lista);
        if (is_string($ultimo) && filter_var($ultimo, FILTER_VALIDATE_IP)) {
            return $ultimo;
        }
    }
    return $remoto;
}

// IPv4 → o próprio endereço; IPv6 → prefixo /64.
function chaveIp(string $ip): string {
    if (!filter_var($ip, FILTER_VALIDATE_IP)) {
        return 'ip_invalido';                       // todos os inválidos dividem o mesmo balde
    }
    $bin = inet_pton($ip);
    if (strlen($bin) === 4) {
        return inet_ntop($bin);
    }
    if (strncmp($bin, str_repeat("\0", 10) . "\xff\xff", 12) === 0) {
        return inet_ntop(substr($bin, 12));         // ::ffff:a.b.c.d → a.b.c.d
    }
    return inet_ntop(substr($bin, 0, 8) . str_repeat("\0", 8)) . '/64';
}

function ipHash(string $rateLimitPepperHex): string {
    return hash_hmac('sha256', chaveIp(ipCliente()), hex2bin($rateLimitPepperHex));
}
```

## Retenção

O cron apaga o que não precisa mais existir (SQL completo na skill `regras-estoque`, seção "Cron de retenção"):

| Dado | Prazo |
| --- | --- |
| `tentativas_codigo` | apagar janelas com mais de 24 h |
| Reservas finalizadas | apagar 7 dias após `finalizada_em` (a movimentação fica, com `reserva_id = NULL`) |
| Relatos `rejeitado` | apagar 30 dias após `moderado_em` |
| Relatos `pendente` nunca moderados | apagar 30 dias após `criado_em` (decisão da usuária, 18/12) |
| `descricao` e `especificar_outros` de relatos | zerar **na moderação** (aprovar ou rejeitar), no mesmo `UPDATE`; o texto só existe enquanto o relato está `pendente`. O passo de 90 dias do cron fica como rede |
| Arquivos de sessão do painel (`SESSION_SAVE_PATH`) | apagar `sess_*` com mais de 8 h (cron diário) |
| `eventos` | apagar após 180 dias (`criado_em` já na hora cheia) |

## Logs

- **Pode:** horário, rota, método, status HTTP, tempo, ids internos (ponto_id, reserva_id), tipo do erro.
- **Não pode:** código de retirada, corpo de relato, senha, hash de senha, IP em claro, headers `Authorization`/`Cookie`, stack trace exposto ao cliente.
- Erros ao cliente: mensagem genérica + código de erro. O detalhe fica no log interno, sem dados sensíveis.
- `display_errors = Off` em produção.

## Relatos de barreira (`POST /api/relatos`)

Formulário do catálogo (`problemas_de_atendimento.formulario`):
- `estabelecimento_id`: obrigatório, automático ou manual.
- `categorias_ids`: múltiplo, mínimo 1, só ids válidos (01–08).
- `descricao`: **opcional, até 300 caracteres**, validado também no servidor (`mb_strlen`). Mostre junto ao campo o aviso: *"Não inclua nome, telefone, documentos ou outros dados pessoais."*
- `especificar_outros`: só quando a categoria 08 (Outros) estiver marcada. Aplique o mesmo limite e o mesmo aviso.
- `data_hora` (`relatos.criado_em`): definido pelo servidor, nunca pelo cliente, e **arredondado para a hora cheia ao gravar**. O access log guarda IP e horário exato de cada `POST /api/relatos`; com o minuto e o segundo no banco, daria para ligar um relato a um IP. A coluna não tem `DEFAULT` e tem `CHECK` de hora cheia: a API **precisa** enviar o valor arredondado, senão o INSERT falha (erro 1364). Grave assim:
  ```sql
  INSERT INTO relatos (ponto_id, criado_em, descricao, especificar_outros, status_moderacao)
  VALUES (?, DATE_FORMAT(UTC_TIMESTAMP(), '%Y-%m-%d %H:00:00'), ?, ?, 'pendente');
  ```
- O `id` do relato também não sai do painel: na área pública só aparecem agregados, e ninguém de fora vê a ordem em que os relatos chegaram.
- Sem cadastro, sem IP e sem identificador de aparelho junto ao relato.
- **Moderação:** `status_moderacao` começa `pendente`. Relatos só alteram informação pública (ex.: status de um recurso) depois de aprovados no painel (`PATCH /api/admin/relatos/{id}`). Só o **admin geral** lê e modera relatos (decisão da usuária, 18/12): o admin de um ponto não vê as queixas contra o próprio ponto. Aprovar ou rejeitar **zera `descricao` e `especificar_outros`** no mesmo `UPDATE`; `moderado_em` guarda a primeira moderação (remoderar não adia a retenção).
- **Dado pessoal no texto:** a API recusa com 422 `possivel_dado_pessoal` texto que pareça e-mail ou tenha 8+ dígitos numa sequência (CPF, RG, telefone), e com 400 caracteres de controle e `\p{Cf}` (inclusive controles bidirecionais).
- **Indicadores:** contagens de relatos aprovados por ponto ou por categoria abaixo de 5 saem como `"<5"`, com o denominador mantido (`{"valor": "<5", "de": 20}`). O admin de um ponto recebe `"relatos": null`.
- Exiba relatos **só de forma agregada** (contagens por categoria e por ponto), nunca o texto individual em área pública.
- Na exibição, escape tudo (React escapa por padrão; nunca use `dangerouslySetInnerHTML` com texto de relato).

## Segredos e `.env`

- `.env` no `.gitignore` **antes** do primeiro commit com código. Versione apenas `.env.example`, com chaves e sem valores.
- Variáveis esperadas: `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASS`, `CODIGO_PEPPER`, `RATE_LIMIT_PEPPER`, `CORS_ORIGIN`, `SESSION_NAME`, `TTL_RESERVA_MIN`, `TETO_RESERVAS_PCT`.
- **Peppers obrigatórios, a API falha fechada.** No bootstrap (antes do roteador), `CODIGO_PEPPER` e `RATE_LIMIT_PEPPER` precisam ter exatamente 64 caracteres hexadecimais (`strlen($v) === 64 && ctype_xdigit($v)`) e ser **diferentes entre si**. Se algum faltar, estiver vazio, malformado ou repetido, a API não atende nenhuma rota: devolve 500 genérico (`{"erro":"erro_interno"}`) e grava no log só qual regra falhou, nunca o valor. Motivo: `getenv()` devolve `false` quando a variável falta, e `hash_hmac` com chave vazia gera hashes que qualquer um recalcula. Função `carregarSegredos()` na skill `regras-estoque`. Gere cada pepper com `php -r "echo bin2hex(random_bytes(32)), PHP_EOL;"`.
- O `.env` fica fora da pasta pública (`public_html`) ou protegido por `.htaccess` (`Require all denied`).
- Antes de cada commit: `git diff --cached` sem senhas, tokens ou dumps de banco.

## CORS e HTTP

- `Access-Control-Allow-Origin` = **somente** o domínio do front (de `CORS_ORIGIN`), nunca `*` nas rotas de admin. Se front e API ficarem no mesmo domínio, desligue o CORS.
- HTTPS obrigatório, com redirecionamento 80 → 443 e `Strict-Transport-Security`.
- Headers: `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY` (ou `frame-ancestors 'none'`) e uma CSP básica.

## Painel administrativo

- Senha com `password_hash(PASSWORD_DEFAULT)` / `password_verify`. Login com rate limit e mensagem genérica ("e-mail ou senha inválidos").
- Sessão PHP com cookie `Secure; HttpOnly; SameSite=Strict` e `session_regenerate_id(true)` no login.
- Toda rota `/api/admin/*` verifica a sessão **no servidor** e devolve 401 sem ela (critério §7).
- Mutações (POST/PATCH) com proteção CSRF: token na sessão, ou SameSite=Strict mais verificação do `Origin`.
- Admin vinculado a um ponto (`ponto_id`) só altera esse ponto.

## Injeção e XSS

- Use só PDO com prepared statements. Nunca concatene entrada em SQL, nem em `ORDER BY` ou `LIMIT` (para esses, use uma whitelist).
- Valide tipo, faixa e tamanho no servidor, mesmo que o front já valide.

## Avisos ao público

Não prometa anonimato absoluto. Prefira "não pedimos dados pessoais". Mostre que os códigos valem só na demonstração e não têm vínculo com programas públicos nem com o Meu SUS Digital.

## Checklist de revisão

- [ ] Nenhum campo novo coleta dado pessoal ou localização.
- [ ] Nenhum log contém código, relato, senha ou IP em claro.
- [ ] Códigos só em hash (HMAC + pepper); peppers validados no bootstrap (64 hex, diferentes), senão 500.
- [ ] Nenhum código, termo de busca ou dado da usuária em URL ou query string; cancelamento por `POST /api/reservas/cancelamento`; `GET /api/pontos` sem filtros de busca (decisão nº 12).
- [ ] Rate limit nas 7 ações (`reserva` 2/30 min só para reservas criadas, `reserva_tentativa` 10/10 min, `cancelamento`, `validacao`, `relato`, `login`, `evento`), com IP só de `REMOTE_ADDR` e IPv6 por /64.
- [ ] Teto de reservas ativas por ponto (`TETO_RESERVAS_PCT`).
- [ ] `relatos.criado_em` e `eventos.criado_em` arredondados para a hora (`DATE_FORMAT(UTC_TIMESTAMP(), '%Y-%m-%d %H:00:00')`; colunas sem `DEFAULT`).
- [ ] Cron de retenção com os prazos da seção "Retenção".
- [ ] `.env` ignorado; `.env.example` versionado.
- [ ] CORS restrito; HTTPS forçado; headers de segurança.
- [ ] Admin: sessão segura, 401 sem login, CSRF, escopo por ponto.
- [ ] Relatos: no máximo 300 caracteres, aviso, moderação, exibição agregada.
