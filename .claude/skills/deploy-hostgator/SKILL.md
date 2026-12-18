---
name: deploy-hostgator
description: Passo a passo de deploy do HerShield na HostGator (hospedagem compartilhada com cPanel), com build do Vite, upload por FTP ou Git, `.htaccess` para a SPA e para `/api`, banco MySQL, variáveis de ambiente, HTTPS e cron de expiração de reservas. Use sempre que for publicar, atualizar a versão online, configurar o servidor, o banco remoto, o domínio ou o SSL, criar o `.htaccess`, agendar o cron, ou investigar "funciona local mas não online", mesmo que o pedido só diga "subir o site".
---

# Deploy na HostGator

Alvo: build estático do React e API PHP no mesmo domínio, com HTTPS (§3). Itens marcados com **(confirmar no plano)** dependem do plano contratado. Verifique no cPanel antes de assumir.

## 0. Antes de começar (confirmar no plano)

- [ ] Versão do PHP disponível (cPanel → "Select PHP Version" / MultiPHP). O código usa PDO MySQL. **(confirmar no plano)**
- [ ] Versão do MySQL ou MariaDB. Se for anterior ao MySQL 8, evite recursos exclusivos do 8 (CTEs recursivas, funções de janela). **(confirmar no plano)**
- [ ] Acesso SSH e Git Version Control no cPanel. Se não houver, faça o deploy por FTP. **(confirmar no plano)**
- [ ] SSL gratuito (AutoSSL / Let's Encrypt) ativo no domínio. **(confirmar no plano)**
- [ ] Cron Jobs disponíveis no cPanel. **(confirmar no plano)**
- [ ] Node **não** roda na hospedagem compartilhada. O build é feito localmente (ou no CI) e só a pasta `dist/` sobe.

## 1. Estrutura no servidor

```
~/                      (home da conta, fora da web)
├── hershield-config/.env      ← segredos FORA de public_html
└── public_html/               (ou a pasta do subdomínio)
    ├── index.html, assets/    ← conteúdo de dist/
    ├── .htaccess              ← SPA + HTTPS + /api
    └── api/
        ├── index.php          ← front controller da API
        ├── .htaccess
        └── (src/, vendor/ de preferência fora de public_html, incluídos por caminho)
```

Se não for possível guardar arquivos fora de `public_html` **(confirmar no plano)**, coloque `.env` e o código PHP em uma pasta com `.htaccess` contendo `Require all denied`.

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

# Bloqueia dotfiles e pastas ocultas (.git/, .env, .htpasswd...), menos .well-known/ (AutoSSL)
RewriteRule "(^|/)\.(?!well-known/)" - [F]

# Força HTTPS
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
  Header always set Strict-Transport-Security "max-age=31536000"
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
- **O clone do Git do cPanel nunca fica dentro de `public_html`.** Clone em `~/repositories/hershield` (fora da web) e copie para `public_html` só `dist/` e a API, via `.cpanel.yml` ou FTP.
- **CSP e o build:** o `index.html` do Vite não tem script nem estilo inline, as fontes (Nunito) são servidas do próprio domínio e os SVGs pequenos que o Vite embute viram `data:image/svg+xml` em `<img>`, cobertos por `img-src 'self' data:`. A prop `style={...}` do React é aplicada via CSSOM (`el.style.x = …`), que a CSP não bloqueia; o que `style-src 'self'` bloqueia é `<style>` inline, atributo `style` em HTML e `setAttribute('style', …)`. Se uma biblioteca nova (ex.: Recharts) fizer isso, o ajuste mínimo é `style-src-attr 'unsafe-inline'` (só atributos, sem liberar `<style>` nem scripts). Depois de cada build, confira o console do navegador em produção: violações de CSP aparecem lá.
- Nunca use `'unsafe-inline'` ou `'unsafe-eval'` em `script-src`.
## 4. `api/.htaccess` (front controller)

```apache
RewriteEngine On
RewriteCond %{REQUEST_FILENAME} !-f
RewriteRule ^ index.php [QSA,L]

# Garante que o PHP receba o header Authorization, se usado
RewriteRule .* - [E=HTTP_AUTHORIZATION:%{HTTP:Authorization}]
```

O `index.php` roteia por `$_SERVER['REQUEST_METHOD']` e pelo path (`/api/pontos`, `/api/reservas`, `POST /api/reservas/cancelamento` …). O cancelamento leva o código **no corpo JSON**, nunca no path.

**Nada de código de retirada, termo de busca ou dado da usuária em URL ou query string.** O access log da HostGator (hospedagem compartilhada) não é configurável e grava a URL completa; corpo de requisição não é registrado. Use `POST` com corpo JSON para tudo que for sensível. Teste localmente com `php -S localhost:8000 -t public_html`, lembrando que o servidor embutido ignora o `.htaccess`; use um router script.

## 5. Banco MySQL

1. cPanel → **MySQL Databases**: crie o banco e o usuário, e dê ao usuário **só** os privilégios necessários (SELECT, INSERT, UPDATE, DELETE e, para importar, CREATE, ALTER, INDEX). Os nomes ganham o prefixo da conta (`conta_hershield`).
2. phpMyAdmin → Importar `database/schema.sql` e depois `database/seed.sql` (gerado pela skill `catalogo-para-banco`).
3. Rode `references/validacao.sql` daquela skill: os números devem bater com o `resumo` (10 pontos, 95 kits).
4. Tabelas em InnoDB, `utf8mb4`. Host normalmente `localhost` **(confirmar no plano)**.
5. Crie o primeiro admin com um script ou SQL que use `password_hash`. Nunca grave senha em claro no seed.

## 6. Variáveis de ambiente

A hospedagem compartilhada não oferece variáveis de ambiente de processo de forma confiável **(confirmar no plano)**. Use um arquivo `.env` fora de `public_html`, lido pela API (parser simples ou `vlucas/phpdotenv`):

```
DB_HOST=localhost
DB_NAME=conta_hershield
DB_USER=conta_hsapi
DB_PASS=...
CODIGO_PEPPER=...        # bytes aleatórios longos (ex.: bin2hex(random_bytes(32)))
RATE_LIMIT_PEPPER=...
CORS_ORIGIN=https://seu-dominio
TTL_RESERVA_MIN=30
APP_ENV=production
```

Em produção: `display_errors=Off`, `log_errors=On` (via MultiPHP INI Editor **(confirmar no plano)**).

## 7. Upload

- **FTP/SFTP** (FileZilla): envie o conteúdo de `dist/` para `public_html/` e a API para `public_html/api/`. Apague os `assets/` antigos para não acumular bundles com hash.
- **Git do cPanel** (se houver): clone o repositório público e use `.cpanel.yml` para copiar `dist/` e `api/`. Como o `dist/` precisa ser buildado antes, ou você versiona um branch de deploy com o build, ou faz o upload do `dist/` por FTP.
- **Nunca** envie `.env`, `node_modules/`, `.git/` nem dumps de banco para `public_html`.

## 8. HTTPS

cPanel → **SSL/TLS Status** → executar AutoSSL no domínio **(confirmar no plano)**. Depois confirme: `http://` redireciona para `https://`, não há conteúdo misto (no console do navegador) e o cookie de sessão do admin é `Secure`.

## 9. Crons (expiração e limpeza)

cPanel → **Cron Jobs**, dois agendamentos:

```
# Expiração das reservas: a cada 5 minutos
*/5 * * * * /usr/local/bin/php /home/CONTA/public_html/api/cron/expirar.php >/dev/null 2>&1

# Limpeza de tentativas_codigo e retenção: uma vez por dia (03:15 no relógio do servidor)
15 3 * * * /usr/local/bin/php /home/CONTA/public_html/api/cron/limpar.php >/dev/null 2>&1
```

(A pasta `api/cron/` leva um `.htaccess` com `Require all denied`. Se o código PHP estiver fora de `public_html`, ajuste o caminho.)

- Os comandos SQL de cada cron (expiração, limpeza de `tentativas_codigo`, retenção) estão em **`database/README.md`**. Use os de lá; não copie para cá, para não divergir.
- O caminho do binário PHP varia **(confirmar no plano)**; use o que o cPanel mostrar.
- Os scripts recusam execução via web (`if (PHP_SAPI !== 'cli') exit;`) e não gravam códigos nem IPs na saída.
- O banco e a expiração ficam em UTC; o horário do cron segue o relógio do servidor, o que só importa para a limpeza diária.
- A correção não depende do cron, porque a leitura já considera `expira_em > UTC_TIMESTAMP()`.

## 10. Verificação pós-deploy

- [ ] `https://dominio/` carrega e um refresh em rota interna (ex.: `/kits`) não dá 404.
- [ ] `GET /api/pontos` responde JSON com 10 pontos.
- [ ] Reserva → código → validação no painel funciona online.
- [ ] `/api/admin/indicadores` sem login → 401.
- [ ] `https://dominio/.env`, `/api/../.env` e `/.git/HEAD` → 403 ou 404.
- [ ] Header `Content-Security-Policy` presente e nenhuma violação de CSP no console.
- [ ] Nenhuma requisição leva código de retirada ou termo de busca na URL (aba Rede).
- [ ] HTTP → HTTPS; sem conteúdo misto.
- [ ] Cron executou (reservas vencidas viram `expirada`).
