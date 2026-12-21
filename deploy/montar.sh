#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
if [ "${1:-}" != --dist ]; then
 (cd frontend && npm ci && VITE_FONTE_DADOS=api npm run build)
fi
test -s frontend/dist/index.html
out=$(mktemp -d)
mkdir -p "$out"/{public_html/api/public,hershield-config/{api/public,sessoes},SQL}
cp -r frontend/dist/. "$out/public_html/"
cp deploy/.htaccess "$out/public_html/"
cp deploy/index.php "$out/public_html/api/public/"
cp -r api/{src,cron,scripts} "$out/hershield-config/api/"
cp api/public/index.php "$out/hershield-config/api/public/"
cp database/scripts/gerar-hash-admin.php "$out/hershield-config/"
sed -e 's|http://localhost:5173|https://hershield.duckdns.org|' -e 's/APP_ENV=development/APP_ENV=production/' -e 's|^SESSION_SAVE_PATH=.*|SESSION_SAVE_PATH=/home/CONTA/hershield-config/sessoes|' .env.example > "$out/hershield-config/env.modelo"
sed -e '7,9d' -e '/^DROP /d' -e '/^SET FOREIGN_KEY_CHECKS/d' database/schema.sql > "$out/SQL/01-estrutura.sql"
cp database/seed.sql "$out/SQL/02-dados.sql"
cp database/scripts/validar-seed.sql "$out/SQL/03-conferir.sql"
cp docs/deploy.md "$out/"
cp -r deploy "$out/"
(cd "$out" && zip -qr privado.zip hershield-config && (cd public_html && zip -qr ../site.zip .) && zip -qr HerShield-HostGator.zip privado.zip site.zip SQL deploy deploy.md)
echo "$out/HerShield-HostGator.zip"
