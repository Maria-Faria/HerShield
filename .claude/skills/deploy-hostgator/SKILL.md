---
name: deploy-hostgator
description: Passo a passo de deploy do HerShield na HostGator (hospedagem compartilhada com cPanel), com build do Vite, upload por FTP ou Git, `.htaccess` para a SPA e para `/api`, banco MySQL, variáveis de ambiente, HTTPS e cron de expiração de reservas. Use sempre que for publicar, atualizar a versão online, configurar o servidor, o banco remoto, o domínio ou o SSL, criar o `.htaccess`, agendar o cron, ou investigar "funciona local mas não online", mesmo que o pedido só diga "subir o site".
---

# Deploy na HostGator

Alvo: build estático do React e API PHP no mesmo domínio, com HTTPS (§3). Itens marcados com **(confirmar no plano)** dependem do plano contratado. Verifique no cPanel antes de assumir.

## 0. Antes de começar (confirmar no plano)

- [ ] **PHP 8.1 ou mais** no domínio (cPanel → MultiPHP Manager). A API usa propriedades `readonly`, que não existem no 8.0: com PHP antigo ela quebra com erro de sintaxe. Extensões: `pdo_mysql`, `mbstring`. **(confirmar no plano)**
- [ ] Versão do MySQL ou MariaDB. Se for anterior ao MySQL 8, evite recursos exclusivos do 8 (CTEs recursivas, funções de janela). **(confirmar no plano)**
- [ ] **Proxy ou CDN na frente do PHP** (Cloudflare, balanceador da HostGator): faça o teste da seção 8.1. Se houver, o `REMOTE_ADDR` passa a ser o IP do proxy e o rate limit vira um balde só para todas as usuárias. **(confirmar no plano)**
- [ ] Acesso SSH e Git Version Control no cPanel. Se não houver, faça o deploy por FTP. **(confirmar no plano)**
- [ ] SSL gratuito (AutoSSL / Let's Encrypt) ativo no domínio. **(confirmar no plano)**
- [ ] Cron Jobs disponíveis no cPanel. **(confirmar no plano)**
- [ ] Node **não** roda na hospedagem compartilhada. O build é feito localmente (ou no CI) e só a pasta `dist/` sobe.

## 1. Estrutura no servidor

```
/home/CONTA/                    (home da conta, fora da web)
├── hershield-config/           (700)
│   ├── .env                    ← segredos, FORA de public_html (600)
│   └── sessoes/                ← sessões PHP do painel (700)
├── hershield-api/
│   ├── src/                    ← api/src/
│   └── cron/                   ← api/cron/expirar.php e limpar.php
├── hershield-logs/             ← saída de erro dos crons
└── public_html/                (ou a pasta do domínio adicional)
    ├── index.html, assets/     ← conteúdo de frontend/dist/
    ├── .htaccess               ← deploy/.htaccess (SPA + HTTPS + /api)
    └── api/
        ├── index.php           ← api/public/index.php
        └── .htaccess           ← api/public/.htaccess
```

O `index.php` acha o código por `HERSHIELD_API_SRC` e o `.env` por `HERSHIELD_ENV_PATH`. Defina os dois com `SetEnv` no `.htaccess` da raiz (seção 3). Não conte com `HOME` no PHP via web: no PHP-FPM ele costuma vir vazio, e aí o `~/hershield-config/.env` não é encontrado.

**Domínio adicional (addon) ou subdomínio:** a raiz do site muda (ex.: `/home/CONTA/dominio.com.br/` ou `public_html/dominio.com.br/`), mas `.env`, `hershield-api/` e `hershield-logs/` continuam no home, fora de qualquer raiz de site. Nunca coloque o `.env` dentro de uma pasta de domínio, nem de outro domínio da mesma conta. A API recusa um `.env` dentro do `DOCUMENT_ROOT`.

Se não for possível guardar arquivos fora de `public_html` **(confirmar no plano)**, use `public_html/api/src/` e `public_html/api/cron/`, cada um com um `.htaccess` contendo só `Require all denied`, e o `.env` numa pasta com o mesmo bloqueio.

### O que vai e o que não vai para o servidor

| Vai | Destino |
| --- | --- |
| `frontend/dist/**` | raiz do site |
| `deploy/.htaccess` | raiz do site |
| `api/public/index.php`, `api/public/.htaccess` | `public_html/api/` |
| `api/src/**` | `~/hershield-api/src/` |
| `api/cron/*.php` | `~/hershield-api/cron/` |

**Não vai:** `api/tests/` (cria e apaga dados, usa peppers de teste), `api/public/router.php` (só para o `php -S` local), `.env` local, `.env.example`, `database/` (importado pelo phpMyAdmin, não enviado como arquivo), `frontend/` fora de `dist/`, `node_modules/`, `.git/`, `.claude/`, `docs/`, `catalogo_hershield.json`, dumps de banco.

Use **lista do que vai**, nunca "tudo menos": arquivo novo no repositório só sobe se for incluído de propósito. O `api/public/.htaccess` já nega `router.php`, mas isso é segunda camada; o arquivo não deve estar no servidor.

## 2. Build do front

```bash
npm ci
npm run build          # vite build → dist/
```

- A URL da API vem de `import.meta.env.VITE_API_URL`. Com front e API no mesmo domínio, use `/api` (caminho relativo, sem CORS).
- Se o app ficar em uma subpasta, configure `base: '/subpasta/'` no `vite.config.ts`.
- Nunca coloque segredos em variáveis `VITE_*`: elas vão para o bundle público.

## 3. `.htaccess` da raiz (SPA + HTTPS)

```apache
Options -Indexes
RewriteEngine On

# Caminhos no servidor (sem segredo; o .env continua fora da web)
SetEnv HERSHIELD_API_SRC /home/CONTA/hershield-api/src
SetEnv HERSHIELD_ENV_PATH /home/CONTA/hershield-config/.env

# Bloqueia dotfiles e pastas ocultas (.git/, .env, .htpasswd...), menos .well-known/ (AutoSSL)
RewriteRule "(^|/)\.(?!well-known/)" - [F]

# Força HTTPS (80 → 443). Antes de publicar, rode o teste da seção 8.1.
RewriteCond %{HTTPS} !=on
RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]

# A API segue para a pasta api/ (tratada pelo .htaccess de lá)
RewriteRule ^api/ - [L]

# Arquivos e pastas reais são servidos direto
RewriteCond %{REQUEST_FILENAME} -f [OR]
RewriteCond %{REQUEST_FILENAME} -d
RewriteRule ^ - [L]

# Fallback da SPA
RewriteRule ^ index.html [L]

<IfModule mod_headers.c>
  # Sem includeSubDomains (ver abaixo)
  Header always set Strict-Transport-Security "max-age=31536000" "expr=%{HTTPS} == 'on'"
  Header always set X-Content-Type-Options "nosniff"
  Header always set Referrer-Policy "no-referrer"
  Header always set X-Frame-Options "DENY"
  Header always set Content-Security-Policy "default-src 'self'; img-src 'self' data:; style-src 'self'; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
</IfModule>

<FilesMatch "^\.(env|git)">
  Require all denied
</FilesMatch>
```

- A regra de dotfiles fica **no topo**, antes do redirecionamento e do fallback da SPA; o `<FilesMatch>` é uma segunda camada.
- `SetEnv` vale para as subpastas (`api/`). Se `getenv()` não enxergar o valor, o teste da seção 8.1 mostra isso.
- **O clone do Git do cPanel nunca fica dentro de `public_html`.** Clone em `~/repositories/hershield` (fora da web) e copie só o que está na tabela da seção 1.
- **CSP e o build:** o `index.html` do Vite não tem script nem estilo inline, as fontes (Nunito) são servidas do próprio domínio e os SVGs pequenos que o Vite embute viram `data:image/svg+xml` em `<img>`, cobertos por `img-src 'self' data:`. A prop `style={...}` do React é aplicada via CSSOM (`el.style.x = …`), que a CSP não bloqueia; o que `style-src 'self'` bloqueia é `<style>` inline, atributo `style` em HTML e `setAttribute('style', …)`. Se uma biblioteca nova (ex.: Recharts) fizer isso, o ajuste mínimo é `style-src-attr 'unsafe-inline'` (só atributos, sem liberar `<style>` nem scripts). Depois de cada build, confira o console do navegador em produção: violações de CSP aparecem lá.
- Nunca use `'unsafe-inline'` ou `'unsafe-eval'` em `script-src`.

### HSTS: comece sem `includeSubDomains`

Com `includeSubDomains`, o navegador passa a exigir HTTPS em **todos** os subdomínios do domínio por um ano (`max-age`): `webmail.`, `cpanel.`, `ftp.`, `mail.` e outros sites da mesma conta. Qualquer um sem certificado válido fica inacessível para quem já visitou o site, e não dá para desfazer pelo servidor: o navegador guarda a regra até o `max-age` vencer. Por isso:

- comece com `max-age=31536000` **sem** `includeSubDomains` (e sem `preload`);
- só acrescente depois de confirmar no cPanel (SSL/TLS Status) que todos os subdomínios têm certificado válido, e se a usuária concordar;
- o header que o PHP envia nas respostas da API precisa seguir a mesma regra. Se a API mandar `includeSubDomains`, devolva ao `backend-php`: não edite `api/` no deploy.

## 4. `api/.htaccess` (front controller)

É o `api/public/.htaccess` do repositório, enviado como está: tudo vai para o `index.php`, dotfiles são negados e `router.php` é negado. Não edite no servidor; mudança nele volta para o `backend-php`.

O `index.php` roteia por `$_SERVER['REQUEST_METHOD']` e pelo path (`/api/pontos`, `/api/reservas`, `POST /api/reservas/cancelamento` …). O cancelamento leva o código **no corpo JSON**, nunca no path.

**Nada de código de retirada, termo de busca ou dado da usuária em URL ou query string.** O access log da HostGator (hospedagem compartilhada) não é configurável e grava a URL completa; corpo de requisição não é registrado. Teste localmente com `php -S 127.0.0.1:8000 -t api/public api/public/router.php` (o servidor embutido ignora o `.htaccess`).

## 5. Banco MySQL

1. cPanel → **MySQL Databases**: crie o banco e o usuário, e dê ao usuário **só** os privilégios necessários (SELECT, INSERT, UPDATE, DELETE e, para importar, CREATE, ALTER, INDEX). Os nomes ganham o prefixo da conta (`conta_hershield`).
2. phpMyAdmin → Importar `database/schema.sql` e depois `database/seed.sql` (gerado pela skill `catalogo-para-banco`). O `schema.sql` apaga tudo: reimportar em produção só com confirmação da usuária.
3. Rode `database/scripts/validar-seed.sql`: os números devem bater com o `resumo` (10 pontos, 95 kits).
4. Tabelas em InnoDB, `utf8mb4`. Host normalmente `localhost` **(confirmar no plano)**.
5. Crie o primeiro admin com um script ou SQL que use `password_hash`. Nunca grave senha em claro no seed.

**Os testes da API (`api/tests/`) e o teste de concorrência nunca rodam contra o banco de produção.** Eles criam reservas, esgotam estoque e apagam dados. Rodam só no MySQL local, com o `.env` local. Por isso `api/tests/` não sobe para o servidor, e o `.env` de produção nunca é copiado para a máquina local.

## 6. Variáveis de ambiente

A hospedagem compartilhada não oferece variáveis de ambiente de processo de forma confiável **(confirmar no plano)**. A API lê um `.env` fora de `public_html` (`/home/CONTA/hershield-config/.env`, apontado por `HERSHIELD_ENV_PATH`):

```
DB_HOST=localhost
DB_NAME=conta_hershield
DB_USER=conta_hsapi
DB_PASS=...
CODIGO_PEPPER=...
RATE_LIMIT_PEPPER=...
CORS_ORIGIN=https://seu-dominio
TTL_RESERVA_MIN=30
TETO_RESERVAS_PCT=50
SESSION_SAVE_PATH=/home/CONTA/hershield-config/sessoes
APP_ENV=production
```

Permissão do arquivo: `chmod 600` (ou 640), pasta `hershield-config` com 700.

### Sessões do painel

```bash
mkdir -p ~/hershield-config/sessoes && chmod 700 ~/hershield-config/sessoes
```

- `SESSION_SAVE_PATH` aponta para essa pasta, que fica fora de `public_html`. Assim, os arquivos `sess_*` do admin não ficam no `/tmp` compartilhado do servidor.
- O cPanel costuma vir com `session.gc_maxlifetime = 1440` (24 min). No diretório padrão, o coletor de lixo do PHP (ou o cron de limpeza do próprio cPanel, que lê esse valor) apaga a sessão após 24 min sem atividade. O admin é deslogado no meio do turno no balcão, e a validação de retirada falha com 401. Com a pasta própria, quem apaga as sessões é o `cron/limpar.php` diário, que remove os `sess_*` com mais de 8 h. Não aumente o `gc_maxlifetime` no MultiPHP INI Editor para "resolver": isso vale para todos os sites da conta e não substitui a pasta própria.
- Se a pasta não existir ou não tiver permissão de escrita, o login falha. Confira isso no teste de fumaça (seção 10).

### Peppers de produção

- Gere cada um **no servidor** (Terminal do cPanel ou SSH), um comando por pepper:
  ```bash
  php -r "echo bin2hex(random_bytes(32)), PHP_EOL;"
  ```
- Os dois precisam ser **diferentes** entre si (64 caracteres hex cada); senão a API responde 500 em todas as rotas.
- Cole os valores **só** no `.env` do servidor. Não mande por chat, e-mail ou relatório, não grave em arquivo do repositório e não deixe no histórico do shell (limpe com `history -c` se rodou por SSH).
- **Nunca reaproveite os peppers do `.env` local** nem os dos testes. Trocar o pepper depois invalida códigos ativos e zera o rate limit; faça isso fora do horário de uso.

Em produção: `display_errors=Off`, `log_errors=On` (via MultiPHP INI Editor **(confirmar no plano)**).

## 7. Upload

Envie **só** o que está na tabela "O que vai" da seção 1.

### FTP/SFTP (FileZilla)

1. `frontend/dist/*` → `public_html/`. Apague os `assets/` antigos para não acumular bundles com hash (antes de apagar, confirme com a usuária se há algo além do HerShield em `public_html`).
2. `deploy/.htaccess` → `public_html/.htaccess`.
3. `api/public/index.php` e `api/public/.htaccess` → `public_html/api/`. **Não** arraste a pasta `api/public` inteira: ela tem o `router.php`.
4. `api/src/` → `~/hershield-api/src/`; `api/cron/*.php` → `~/hershield-api/cron/`. **Não** envie `api/tests/`.
5. No FileZilla, um filtro (Exibir → Filtros de nome de arquivo) para `tests`, `router.php` e `.env` evita arrastar por engano.
6. Depois, liste o servidor e confirme que `public_html/api/router.php` e `~/hershield-api/tests/` não existem.

### Git do cPanel (`.cpanel.yml`)

O clone fica em `~/repositories/hershield`. Como o `dist/` não é versionado, ou ele vem de um branch de deploy com o build, ou sobe por FTP e o `.cpanel.yml` cuida só da API. Modelo, só com caminhos explícitos:

```yaml
---
deployment:
  tasks:
    - export H=/home/CONTA
    - /bin/mkdir -p $H/hershield-api/src $H/hershield-api/cron $H/hershield-logs $H/public_html/api
    - /bin/cp -R api/src/. $H/hershield-api/src/
    - /bin/cp api/cron/expirar.php api/cron/limpar.php $H/hershield-api/cron/
    - /bin/cp api/public/index.php api/public/.htaccess $H/public_html/api/
    - /bin/cp deploy/.htaccess $H/public_html/.htaccess
    # se houver branch de deploy com o build:
    # - /bin/cp -R frontend/dist/. $H/public_html/
```

- Nada de `cp -R api/ ...` nem `cp -R api/public/ ...`: levaria `tests/` e `router.php`.
- Nada de `rm -rf` ou `rsync --delete` em `public_html` sem confirmação da usuária.
- **Nunca** envie `.env`, `node_modules/`, `.git/` nem dumps de banco para o servidor.

## 8. HTTPS

cPanel → **SSL/TLS Status** → executar AutoSSL no domínio **(confirmar no plano)**. Depois confirme: `http://` redireciona para `https://`, não há conteúdo misto (no console do navegador) e o cookie de sessão do admin é `Secure`.

### 8.1 Teste temporário: HTTPS, proxy e `SetEnv`

A API só manda HSTS e cookie `Secure` se `$_SERVER['HTTPS']` vier preenchido, e o rate limit depende de `REMOTE_ADDR` ser o IP real de quem acessa. Atrás de um balanceador que termina o TLS, `HTTPS` pode chegar vazio (e o redirecionamento da seção 3 entra em loop) e `REMOTE_ADDR` pode ser o IP do proxy.

1. Crie `public_html/diag-<sufixo aleatório>.php` (nome difícil de adivinhar):
   ```php
   <?php
   header('Content-Type: text/plain; charset=utf-8');
   header('Cache-Control: no-store');
   echo 'PHP: ', PHP_VERSION, "\n";
   echo 'HTTPS: ', var_export($_SERVER['HTTPS'] ?? null, true), "\n";
   echo 'SERVER_PORT: ', $_SERVER['SERVER_PORT'] ?? '', "\n";
   echo 'REMOTE_ADDR: ', $_SERVER['REMOTE_ADDR'] ?? '', "\n";
   foreach (['HTTP_X_FORWARDED_FOR', 'HTTP_X_FORWARDED_PROTO', 'HTTP_CF_CONNECTING_IP', 'HTTP_X_REAL_IP'] as $h) {
       echo $h, ': ', isset($_SERVER[$h]) ? 'presente' : 'ausente', "\n";
   }
   echo 'HERSHIELD_API_SRC visível: ', getenv('HERSHIELD_API_SRC') ? 'sim' : 'não', "\n";
   echo 'HERSHIELD_ENV_PATH visível: ', getenv('HERSHIELD_ENV_PATH') ? 'sim' : 'não', "\n";
   ```
2. Abra `https://dominio/diag-<sufixo>.php` **e** `http://dominio/diag-<sufixo>.php`. Compare `REMOTE_ADDR` com o IP público da própria usuária (o que o roteador ou um "qual é meu IP" mostra). Não registre o IP em relatório.
3. **Apague o arquivo** logo depois e confirme que a URL dá 404. Ele não pode ficar no servidor.

Como ler:

| Resultado | O que fazer |
| --- | --- |
| `REMOTE_ADDR` = `127.0.0.1` (ou `::1`) | Há um nginx local na frente do Apache sem `mod_remoteip`. Nesse caso, a API aceitaria HTTP como se fosse HTTPS, o cookie do admin sairia sem `Secure` e o rate limit valeria para todas as usuárias juntas. **Não publique.** Abra um chamado no suporte da HostGator pedindo `mod_remoteip` (ou o repasse do IP real e de `HTTPS`) e só siga quando o teste mostrar o IP da usuária. Não contorne isso confiando em `X-Forwarded-For`. |
| `HTTPS: 'on'` no acesso https, `REMOTE_ADDR` = IP da usuária, headers de proxy ausentes | Sem proxy. Segue a seção 3 como está; `PROXIES_CONFIAVEIS` fica vazio. |
| `HTTPS` vazio no acesso https, com `X-Forwarded-Proto` presente | Há terminação de TLS na frente. O redirecionamento com `%{HTTPS}` entra em loop e a API não manda HSTS nem cookie `Secure`. Pare e devolva ao coordenador: confiar em `X-Forwarded-Proto` exige saber os IPs do proxy (ver abaixo). |
| `REMOTE_ADDR` diferente do IP da usuária (e igual em acessos de redes diferentes) | Há proxy ou CDN. O rate limit fica compartilhado por todas. Se for Cloudflare ligado pela usuária, a saída mais simples é desligar o proxy (nuvem cinza no DNS). Se for da HostGator, peça ao suporte a lista fixa de IPs do proxy e devolva ao `backend-php` para preencher `PROXIES_CONFIAVEIS` em `api/src/Seguranca.php` (hoje é comparação exata, sem faixas CIDR). Não aceite `X-Forwarded-For` de qualquer origem. |
| `HERSHIELD_*` visível: não | O `SetEnv` não chega ao PHP neste plano. Devolva ao coordenador; não mova o `.env` para dentro de `public_html`. |

## 9. Crons (expiração e limpeza)

cPanel → **Cron Jobs**. Os scripts rodam na **linha de comando** (`php` + caminho do arquivo), nunca por `wget`/`curl` numa URL. Deixe o campo "E-mail do cron" vazio e mande a saída de erro para um arquivo **fora** de `public_html`, nunca para `/dev/null` (erro silencioso = reservas que não expiram e retenção que não roda):

```
# Expiração das reservas: a cada 5 minutos
*/5 * * * * /usr/local/bin/php /home/CONTA/hershield-api/cron/expirar.php >/dev/null 2>>/home/CONTA/hershield-logs/cron-erros.log

# Limpeza e retenção: uma vez por dia (03:15 no relógio do servidor)
15 3 * * * /usr/local/bin/php /home/CONTA/hershield-api/cron/limpar.php >/dev/null 2>>/home/CONTA/hershield-logs/cron-erros.log
```

- Crie `~/hershield-logs/` com permissão 700 antes de agendar. Os scripts não escrevem códigos, IPs nem corpo de relato; o arquivo só recebe nomes de passo e erros. Confira-o de vez em quando e esvazie se crescer.
- O cron também precisa achar o `.env`: no cron, `HOME` existe e `~/hershield-config/.env` é encontrado. Para não depender disso, prefixe a linha com `HERSHIELD_ENV_PATH=/home/CONTA/hershield-config/.env `. Vale igual para domínio adicional: o `.env` continua no home.
- O `limpar.php` diário também apaga os `sess_*` com mais de 8 h em `SESSION_SAVE_PATH` (seção 6). O backend ainda está implementando isso: confira antes de publicar.
- Primeira execução: rode o comando uma vez no Terminal do cPanel e confira que sai sem erro.
- Os comandos SQL de cada cron (expiração, limpeza de `tentativas_codigo`, retenção) estão em **`database/README.md`**. Use os de lá; não copie para cá, para não divergir.
- O caminho do binário PHP varia **(confirmar no plano)**; use o que o cPanel mostrar e garanta que é o 8.1+ (`/usr/local/bin/php -v`), não um PHP antigo do sistema.
- Os scripts recusam execução via web (`PHP_SAPI !== 'cli'` → 404). Se ficarem dentro de `public_html` (plano sem pasta fora da web), a pasta leva `.htaccess` com `Require all denied`.
- O banco e a expiração ficam em UTC; o horário do cron segue o relógio do servidor, o que só importa para a limpeza diária.
- A correção não depende do cron, porque a leitura já considera `expira_em > UTC_TIMESTAMP()`.

## 10. Verificação pós-deploy

- [ ] `https://dominio/` carrega e um refresh em rota interna (ex.: `/kits`) não dá 404.
- [ ] `GET /api/pontos` responde JSON com 10 pontos.
- [ ] Reserva → código → validação no painel funciona online.
- [ ] `/api/admin/indicadores` sem login → 401.
- [ ] `GET /api/admin/sessao` sem cookie → 401.
- [ ] Login no painel: a resposta traz `Set-Cookie` com `Secure`, `HttpOnly` e `SameSite=Strict` (aba Rede). Um arquivo `sess_*` aparece em `~/hershield-config/sessoes/`.
- [ ] O teste da seção 8.1 mostrou `REMOTE_ADDR` diferente de `127.0.0.1`/`::1`.
- [ ] `https://dominio/.env`, `/api/../.env` e `/.git/HEAD` → 403 ou 404.
- [ ] `/api/router.php` → 403 ou 404, e o arquivo não existe no servidor; `api/tests/` não existe no servidor.
- [ ] O `diag-*.php` da seção 8.1 foi apagado (URL → 404).
- [ ] Header `Strict-Transport-Security` presente nas respostas HTTPS, sem `includeSubDomains` (inclusive em `/api/pontos`).
- [ ] Header `Content-Security-Policy` presente e nenhuma violação de CSP no console.
- [ ] Nenhuma requisição leva código de retirada ou termo de busca na URL (aba Rede).
- [ ] HTTP → HTTPS sem loop de redirecionamento; sem conteúdo misto.
- [ ] Cron executou (reservas vencidas viram `expirada`) e `~/hershield-logs/cron-erros.log` está vazio.
