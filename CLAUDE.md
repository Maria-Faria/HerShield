# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Working mode

The main session only coordinates and does no hands-on work itself. Send every task to the matching subagent in `.claude/agents/` and name the project skill to use (from `.claude/skills/`) in the prompt. Review the agent's report, then pass the result on to the user or hand it to the next agent in the flow (`BRIEFING-CONSTRUCAO.md` §4.1).

Agents created during a session only become available as a `subagent_type` after Claude Code restarts. Until then, use `general-purpose` and tell it to read the agent's file in `.claude/agents/` first and follow it.

## Project state

HerShield is a menstrual-health web app for the **Hackathon Tech Girls 2026** (Public Health track), due **21/12/2026 23:59**. As of 18/12/2026:
- **Front-end** (`frontend/`): four screens, Início, `/kits`, `/pontos/:id` and `/reserva`. The reservation is simulated in the browser until the API exists.
- **Database** (`database/`): schema, generated seed, validation script and a concurrency test. Tested on local MySQL 8.4.13; compatible with MySQL 5.7 and MariaDB 10.2+.
- **PHP API** (`api/`): every endpoint of §3.2 plus the admin panel routes (login, session, pickup, restock, bathroom resources, report moderation, indicators), plain PHP 8.2 without Composer. Covered by its own test runner (concurrency, rate limits, CSRF, sessions, retention). The front-end uses it by default (`VITE_FONTE_DADOS=api`).

Further sources: `docs/telas/` (screen specs) and `docs/relatorio-testes.md` (test report).

Sources of truth, in order of precedence:
1. `BRIEFING-CONSTRUCAO.md`: the build spec (scope, architecture, data model, endpoints, agents, skills, schedule, acceptance criteria). Section 8 records the decisions that resolve conflicts between the other documents. Read it before any non-trivial work.
2. `catalogo_hershield.json` (v1.4): all fictitious data (3 fictitious cities, 10 support points, 95 kits, 7 bathroom resources, 10 care cards, 10 symptom cards, 8 barrier categories, `resumo` totals).
3. `README.md`: public product description.
4. `HerShield-briefing.pdf` (v2.0): original brief; older, and calls the product "Âmparo". That name is retired: use **HerShield** everywhere.

All UI text, data, and docs are in **Brazilian Portuguese**.

## Commands

### Front-end (run in `frontend/`)

- `npm install`
- `npm run gerar:catalogo`: regenerates `src/data/catalogo-publico.json` from `catalogo_hershield.json`. It also runs automatically before `dev`, `build`, `test` and `typecheck`.
- `npm run dev`: dev server at http://localhost:5173 (`strictPort`: fails if the port is taken instead of moving to another one; listens on `localhost`, which on Windows is IPv6 `::1`, so open `localhost`, not `127.0.0.1`)
- `npm run build`: `tsc -b` + `vite build`, output in `dist/`
- `npm test` (`vitest run`); `npm run test:watch` for watch mode
- One file: `npx vitest run src/pages/Inicio.test.tsx`
- One test: `npx vitest run src/pages/Inicio.test.tsx -t "<test name>"`
- `npm run typecheck`
- `npm audit`: must report 0 high or critical findings
- Data source: `VITE_FONTE_DADOS=api|local` (`src/api/cliente.ts`). Default `api` in dev and build, `local` in Vitest (catalog + simulated reservation, also the demo fallback). With `api`, the Vite dev server proxies `/api` to `http://127.0.0.1:8000` (start the PHP API first, see below).

Requires **Node 22** (`frontend/.nvmrc`, `"engines": { "node": ">=22" }`; jsdom 31 needs 22.22.2 or later). With nvm-windows: `nvm use 22.24.0`, then open a new terminal and check `node -v`. Main versions: Vite 8.4, Vitest 5.1, jsdom 31, React Router 7.18 (package `react-router`, there is no `react-router-dom`), Tailwind 4.3 via `@tailwindcss/vite` (no `tailwind.config.ts` or PostCSS config), React 19.3, TypeScript 5.9. Tailwind tokens live in the `@theme` block of `src/index.css` and mirror `src/design/tokens.ts`, which keeps the pending decisions D1–D9; `src/design/tokens.test.ts` fails if the two drift apart.

### Database (run from the repo root)

The local credential lives in the root `.env` (copy `.env.example`). Never put the password on the command line: pass it to the `mysql` client through a temporary option file with `--defaults-extra-file=<file>` (must be the first option), kept outside the repo and deleted afterwards.

- Import, in order: `mysql --defaults-extra-file=<cnf> --default-character-set=utf8mb4 hershield < database/schema.sql`, then the same with `database/seed.sql` (`schema.sql` drops all data).
- Validate: same command with `--table` and `database/scripts/validar-seed.sql`; every line of the first query must read `OK`.
- Concurrency test: `node database/tests/concorrencia.mjs`. Reads the `.env` itself; set `MYSQL_BIN` if the `mysql` client is not on the PATH.
- Regenerate the seed (never edit `seed.sql` by hand): `node .claude/skills/catalogo-para-banco/scripts/gerar-seed.mjs catalogo_hershield.json database/seed.sql`.

Details (users and grants, demo admin hash, time zone, version differences, retention): `database/README.md`.

### PHP API (run from the repo root)

Plain PHP 8.2, no Composer. Locally PHP is `C:\xampp\php\php.exe` (not on the PATH). The API reads the root `.env` (or `HERSHIELD_ENV_PATH`); without `CODIGO_PEPPER` and `RATE_LIMIT_PEPPER` every route answers 500.

- Dev server: `C:\xampp\php\php.exe -S 127.0.0.1:8000 -t api/public api/public/router.php`. The Vite dev server proxies `/api` to it, so the admin panel stays same-origin. It needs `CODIGO_PEPPER` and `RATE_LIMIT_PEPPER` (64 hex each): for a local run, export temporary values in that shell only (`node -e "process.stdout.write(require('crypto').randomBytes(32).toString('hex'))"`), never write them to `.env` from a script.
- Tests (local database only; they refuse to run unless `HERSHIELD_TESTES=1` and `DB_HOST` is `localhost` or `127.0.0.1`): `HERSHIELD_TESTES=1 C:/xampp/php/php.exe api/tests/run.php`. The runner starts and stops its own `php -S` servers on ports 8000–8010 (they must be free), generates temporary peppers in memory and restores the database at the end (10 points, 95 kits, 0 reservations). Unit tests only (no database): add `--unidade`.
- Crons (CLI only): `php api/cron/expirar.php` every 5 min (expires reservations, clears old rate-limit windows) and `php api/cron/limpar.php` once a day (retention, plus `sess_*` files older than 8 h in `SESSION_SAVE_PATH`).
- First admin: generate the hash with `php database/scripts/gerar-hash-admin.php` (bcrypt cost 10+ or argon2 only) and paste or pipe it in: `php api/scripts/criar-admin.php --email=<e-mail> [--ponto=<id>]`. Without `--ponto` the admin is global. Without `--email` the script reads the e-mail from STDIN first, then the hash. The password never goes on the command line.

## Planned architecture

- **Front-end:** React + TypeScript + Vite + Tailwind CSS, Recharts for the admin dashboard, Vitest for tests. Care and symptom content can stay as static JSON in the front-end.
- **Front-end layout (`frontend/src/`):** discreet mode lives in `discreto/` (dictionary `termos.ts`, `icones.ts`, the context, and the `useModoDiscreto` hook with `t()`/`icone()`); every visible text or icon goes through it. Design tokens are in `design/tokens.ts`, where the still-open design decisions D1–D9 (see `docs/design-system.md`) are isolated constants. Public routes use neutral paths (`/kits`, `/banheiros`, `/cuidados`, `/saude`, `/relatar`, `/pontos`) defined in `rotas.ts`. Screen specs are in `docs/telas/`. The header is fixed on every screen.
- **Swappable data layers:** `src/dados/pontos.ts` (support points) and `src/reserva/servicoReserva.ts` (reservation) pick the API or the local simulation from `VITE_FONTE_DADOS`; screens never call `fetch` directly.
- **In-memory state only:** search, reservation and pickup code live in React state and are lost on reload (decision D28: show "Nenhuma reserva aberta").
- **Only `hershield.modo` goes to `sessionStorage`** (`hershield.ponto` was removed on 18/12: reserving no longer stores the point). Nothing else is persisted on the device.
- **Back-end:** PHP REST API under `/api/...` with PDO parameterized queries, server-side validation, admin auth. MySQL database (`database/schema.sql`, `database/seed.sql`).
- **Hosting:** static build + PHP API on HostGator over HTTPS, `.htaccess` routing for SPA and API, cron job for reservation expiry. Secrets in `.env`, never committed.
- Data model and endpoint list: `BRIEFING-CONSTRUCAO.md` §3.1–3.2.

### Stock / reservation invariants (critical, tested)

1. `disponivel = saldo_fisico − reservas_ativas`, never below 0.
2. Create a reservation only if `disponivel > 0`, inside a transaction (`SELECT … FOR UPDATE` or a conditional update).
3. Pickup decrements physical stock and closes the reservation **in the same transaction**.
4. Reject duplicate pickups, races for the last kit, and expired, invalid or used codes.
5. Expiry releases the reservation (computed on read or by cron).

Pickup codes: **6 digits** (shown as `482 913`), CSPRNG (`random_int`), single use, temporary, **store only the HMAC-SHA256 hash** with `CODIGO_PEPPER`, rate-limit attempts, never log codes. `CODIGO_PEPPER` and `RATE_LIMIT_PEPPER` are mandatory (64 hex chars each, different from each other): without them the API fails closed with a generic 500. The database stores every `DATETIME` in UTC (`SET time_zone = '+00:00'` on each connection); only `horarios.abre/fecha` are local time. Test goals: zero negative stock, zero duplicate pickups.

API rules from briefing decisions 11 and 12 and the security review:
- **Nothing from the user goes in a URL or query string** (no code, search term or neighborhood): the HostGator access log records full URLs.
- Cancellation is `POST /api/reservas/cancelamento` with the code in the JSON body; there is no `DELETE /api/reservas/{codigo}`.
- `GET /api/pontos` takes no parameters; it returns every point and the front-end filters locally.
- Data retention periods and the cron SQL are in `database/README.md`.

### Seeding from the catalog

- Bathroom resource values `true / false / null` map to `disponivel / indisponivel / nao_informado`. "Não informado" must never be treated or displayed as "disponível".
- `kits_absorventes` maps to `saldo_fisico`; reservations start empty.
- `horario_funcionamento`: `null` = closed that day; `00:00–23:59` = open 24h; times are America/Sao_Paulo.
- The seed must match the catalog's `resumo` block.

## Product rules that constrain code

- **No user data:** no sign-up for users, no name/CPF/phone/email, **no GPS or device location** (manual city/neighborhood search with simulated proximity), no cycle tracking, no clinical data. Only admins log in.
- **Barrier reports** (`problemas_de_atendimento`): anonymous, one or more categories, optional description of at most 300 characters with a warning against personal data, a "especificar" field for "Outros", moderated before affecting public info, shown only in aggregate.
- **Health content:** every card shows its official source, the "não substitui profissional" disclaimer and SAMU 192. No diagnosis, triage, or newly generated medical guidance.
- **Discreet mode** (`README.md` has the full vocabulary table): the header button shows the *action* it performs (crossed eye + "Modo discreto" in normal mode, open eye + "Modo normal" in discreet mode). It switches instantly, with no reload and no confirmation. The `caixa` icon replaces `absorvente`; the pickup code stays hidden behind "Mostrar código" / "Ocultar código". Every explicit term and icon must be covered.
- **Admin dashboard:** always show denominators and a "dados simulados" badge.
- **Accessibility:** WCAG AA, keyboard navigable, visible focus, `aria-label` on icons, mobile-first.
- **Scope:** P0 before P1. Out of scope: user accounts, GPS, diagnosis, payments, SUS integration (full list in §2.5).

## Assets

- Brand colors: `#411942`, `#57134F`, `#B92C59`, `#CA3C6D`. Three text pairings fail WCAG AA contrast for normal text (4.5:1), so don't use them for body text: `#411942` on `#CA3C6D` (3.04), `#57134F` on `#CA3C6D` (2.72) and `#411942` on `#B92C59` (2.47).
- Icons are SVG files in `Icons/` (36x36) and `Icons/HerShield-reserva-36x36/` (reservation flow). Some icons the catalog references (e.g. `lixeira`, `gota`, `colica`) don't exist yet; create them as needed. `minha-localizacao` is not used in the MVP.

## Agents and skills

The ten project subagents from `BRIEFING-CONSTRUCAO.md` §4 already exist in `.claude/agents/`, and the eight project skills from §5 in `.claude/skills/`. Each agent preloads these skills (the `skills:` frontmatter of its file):

- orquestrador-produto → regras-estoque, modo-discreto, conteudo-saude-seguro, privacidade-dados-minimos, acessibilidade-checklist, checklist-entrega
- arquiteto-dados → catalogo-para-banco, regras-estoque, privacidade-dados-minimos
- backend-php → regras-estoque, privacidade-dados-minimos
- frontend-react → modo-discreto, acessibilidade-checklist, conteudo-saude-seguro, privacidade-dados-minimos
- design-acessibilidade → modo-discreto, acessibilidade-checklist
- curador-conteudo-saude → conteudo-saude-seguro, modo-discreto
- seguranca-privacidade → privacidade-dados-minimos, regras-estoque
- qa-testes → regras-estoque, acessibilidade-checklist, modo-discreto, privacidade-dados-minimos
- devops-hostgator → deploy-hostgator, privacidade-dados-minimos
- documentacao-entrega → checklist-entrega, conteudo-saude-seguro, privacidade-dados-minimos

Acceptance criteria for the demo are in §7.
