#!/usr/bin/env node
/**
 * Teste de concorrência e das invariantes de estoque no MySQL (skill regras-estoque).
 *
 * Metas: ZERO saldo negativo e ZERO retirada duplicada.
 *
 * Como roda:
 *   node database/tests/concorrencia.mjs            (da raiz do repositório)
 *   node database/tests/concorrencia.mjs --rodadas 10 --paralelo 30
 *
 * Sem dependência nova: usa só o Node 22 e o cliente `mysql` (MYSQL_BIN, o PATH
 * ou C:/Program Files/MySQL/MySQL Server 8.4/bin/mysql.exe). Cada sessão
 * concorrente é um PROCESSO `mysql` separado, com a própria conexão: nada de
 * chamadas sequenciais.
 *
 * Credencial: lida do .env da raiz (DB_HOST, DB_PORT, DB_NAME, DB_USER,
 * DB_PASS). A senha vai para um --defaults-extra-file temporário (fora do
 * repositório), que é apagado no fim, e nunca é impressa.
 *
 * Isolamento: o `hershield_app` local não pode criar outro banco, então o teste
 * cria um PONTO DE TESTE próprio no banco `hershield` ("QA concorrência"),
 * trabalha só nele e, no fim (mesmo com erro), apaga tudo o que criou e devolve
 * o AUTO_INCREMENT. Os 10 pontos do seed não são tocados.
 *
 * O SQL de cada sessão segue o padrão da skill regras-estoque:
 *   reserva  = START TRANSACTION; SELECT saldo FROM estoque ... FOR UPDATE;
 *              conta ativas (status='ativa' AND expira_em > NOW()); INSERT só se disponível > 0.
 *   retirada = SELECT reserva ... FOR UPDATE; UPDATE reservas ... WHERE status='ativa' AND vigente;
 *              baixa no estoque e INSERT em movimentacoes só se o UPDATE afetou 1 linha.
 * Um SLEEP dentro da seção crítica alarga a janela da corrida. Um controle SEM
 * FOR UPDATE mostra que o teste detecta a corrida quando o lock falta.
 *
 * Código de teste: o hash é SHA2 de um texto fixo de teste (a API usa HMAC com
 * CODIGO_PEPPER; aqui só importa a unicidade). Nenhum código real é gerado.
 */
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const opt = (nome, padrao) => {
  const i = args.indexOf(`--${nome}`);
  return i >= 0 ? Number(args[i + 1]) : padrao;
};
const RODADAS = opt('rodadas', 5);
const PARALELO = opt('paralelo', 20);
const NOME_TESTE = 'QA concorrência (temporário)';

// ---------------------------------------------------------------- conexão
function lerEnv() {
  const arq = join(RAIZ, '.env');
  if (!existsSync(arq)) throw new Error('.env não encontrado na raiz');
  const env = {};
  for (const linha of readFileSync(arq, 'utf8').split(/\r?\n/)) {
    const m = linha.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  for (const k of ['DB_NAME', 'DB_USER', 'DB_PASS']) if (!env[k]) throw new Error(`${k} ausente no .env`);
  if (env.DB_USER === 'root') throw new Error('o teste não roda com root');
  return env;
}

function acharMysql() {
  if (process.env.MYSQL_BIN) return process.env.MYSQL_BIN;
  const r = spawnSync(process.platform === 'win32' ? 'where' : 'which', ['mysql'], { encoding: 'utf8' });
  if (r.status === 0 && r.stdout.trim()) return r.stdout.trim().split(/\r?\n/)[0];
  const padrao = 'C:/Program Files/MySQL/MySQL Server 8.4/bin/mysql.exe';
  if (existsSync(padrao)) return padrao;
  throw new Error('cliente mysql não encontrado (defina MYSQL_BIN)');
}

const env = lerEnv();
const MYSQL = acharMysql();
const DIR_TMP = mkdtempSync(join(tmpdir(), 'hs-qa-'));
const CNF = join(DIR_TMP, 'cliente.cnf');
const aspas = (v) => `"${String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
writeFileSync(
  CNF,
  `[client]\nuser=${aspas(env.DB_USER)}\npassword=${aspas(env.DB_PASS)}\nhost=${aspas(env.DB_HOST || 'localhost')}\nport=${Number(env.DB_PORT) || 3306}\ndefault-character-set=utf8mb4\n`,
  { mode: 0o600 },
);

// Toda sessão: UTC e modo estrito, como a conexão PDO da API.
const PREAMBULO =
  "SET time_zone = '+00:00'; SET SESSION sql_mode = 'STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION';\n";

/** Roda SQL num processo mysql próprio (= uma conexão). Resolve com stdout, stderr e código de saída. */
function sessao(sql) {
  return new Promise((ok) => {
    const p = spawn(MYSQL, [`--defaults-extra-file=${CNF}`, '--batch', '--skip-column-names', env.DB_NAME]);
    let out = '';
    let err = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (err += d));
    p.on('close', (codigo) => ok({ out: out.trim(), err: err.trim(), codigo }));
    p.stdin.end(PREAMBULO + sql);
  });
}

async function sql1(sql) {
  const r = await sessao(sql);
  if (r.codigo !== 0) throw new Error(`SQL falhou: ${r.err}`);
  return r.out;
}

// ---------------------------------------------------------------- relatório
let falhas = 0;
const linhas = [];
function conferir(nome, cond, detalhe) {
  const s = `${cond ? 'PASSOU' : 'FALHOU'}  ${nome}${detalhe ? `  (${detalhe})` : ''}`;
  if (!cond) falhas++;
  linhas.push(s);
  console.log(s);
}

// ---------------------------------------------------------------- SQL das sessões
const hashTeste = (txt) => `SHA2(${aspas(`qa-teste:${txt}`).replace(/"/g, "'")}, 256)`;

/** Sessão de reserva com o padrão da skill (lock na linha do estoque). `inicio` = barreira de tempo (epoch s). */
function sqlReserva(pontoId, inicio, comLock = true) {
  const lock = comLock ? 'FOR UPDATE' : '';
  return `
DO SLEEP(GREATEST(0, ${inicio} - UNIX_TIMESTAMP(NOW(6))));
START TRANSACTION;
SELECT saldo_fisico INTO @saldo FROM estoque WHERE ponto_id = ${pontoId} ${lock};
SELECT COUNT(*) INTO @ativas FROM reservas WHERE ponto_id = ${pontoId} AND status = 'ativa' AND expira_em > NOW();
DO SLEEP(0.05);
INSERT INTO reservas (ponto_id, codigo_hash, status, criada_em, expira_em)
SELECT ${pontoId}, SHA2(CONCAT('qa-reserva:', UUID(), RAND()), 256), 'ativa', NOW(), NOW() + INTERVAL 30 MINUTE
FROM DUAL WHERE CAST(@saldo AS SIGNED) - @ativas > 0;
SELECT ROW_COUNT();
COMMIT;`;
}

/** Sessão de retirada (balcão) com o padrão da skill: reserva → estoque, tudo na mesma transação. */
function sqlRetirada(hashExpr, inicio) {
  return `
DO SLEEP(GREATEST(0, ${inicio} - UNIX_TIMESTAMP(NOW(6))));
START TRANSACTION;
SET @rid = NULL, @pid = NULL;
SELECT id, ponto_id INTO @rid, @pid FROM reservas WHERE codigo_hash = ${hashExpr} FOR UPDATE;
DO SLEEP(0.1);
UPDATE reservas SET status = 'retirada', finalizada_em = NOW()
 WHERE id = @rid AND status = 'ativa' AND expira_em > NOW();
SET @ok = ROW_COUNT();
SELECT saldo_fisico INTO @s FROM estoque WHERE ponto_id = @pid FOR UPDATE;
UPDATE estoque SET saldo_fisico = saldo_fisico - 1, versao = versao + 1
 WHERE ponto_id = @pid AND saldo_fisico > 0 AND @ok = 1;
INSERT INTO movimentacoes (ponto_id, tipo, quantidade, reserva_id, criada_em)
SELECT @pid, 'retirada', -1, @rid, NOW() FROM DUAL WHERE @ok = 1;
SELECT @ok;
COMMIT;`;
}

const CONFERENCIAS_11 = `
SELECT
 (SELECT COUNT(*) FROM estoque WHERE saldo_fisico < 0),
 (SELECT COUNT(*) FROM reservas WHERE status <> 'ativa' AND finalizada_em IS NULL),
 (SELECT COUNT(*) FROM reservas WHERE status = 'ativa' AND finalizada_em IS NOT NULL),
 (SELECT COUNT(*) FROM reservas r LEFT JOIN movimentacoes m ON m.reserva_id = r.id
   WHERE (r.status = 'retirada') <> (m.id IS NOT NULL)),
 (SELECT COUNT(*) FROM movimentacoes
   WHERE (tipo = 'retirada' AND quantidade <> -1)
      OR (tipo = 'retirada' AND reserva_id IS NULL AND criada_em > NOW() - INTERVAL 7 DAY)
      OR (tipo = 'reposicao' AND quantidade <= 0)
      OR (tipo = 'ajuste' AND quantidade = 0)),
 (SELECT COUNT(*) FROM (SELECT reserva_id FROM movimentacoes WHERE reserva_id IS NOT NULL
   GROUP BY reserva_id HAVING COUNT(*) > 1) d),
 (SELECT COUNT(*) FROM (SELECT r.ponto_id FROM reservas r JOIN estoque e ON e.ponto_id = r.ponto_id
   WHERE r.status = 'ativa' AND r.expira_em > NOW() GROUP BY r.ponto_id, e.saldo_fisico
   HAVING COUNT(*) > e.saldo_fisico) x);`;

const agoraMais = (s) => (Date.now() / 1000 + s).toFixed(3);

// ---------------------------------------------------------------- fixture
let pontoId = null;
/** AUTO_INCREMENT de cada tabela tocada, para devolver no fim. */
let autoIncOriginal = null;
const TABELAS_AI = ['pontos_apoio', 'reservas', 'movimentacoes'];

async function criarPontoTeste() {
  // stats_expiry = 0: sem isso o MySQL 8 devolve um AUTO_INCREMENT em cache.
  const ai = await sql1(`SET SESSION information_schema_stats_expiry = 0;
    SELECT TABLE_NAME, AUTO_INCREMENT FROM information_schema.TABLES
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN ('${TABELAS_AI.join("','")}');`);
  autoIncOriginal = Object.fromEntries(ai.split(/\r?\n/).map((l) => l.split('\t')).map(([t, v]) => [t, Number(v) || 1]));
  pontoId = Number(
    await sql1(`INSERT INTO pontos_apoio (nome, rua, numero, bairro, cidade, possui_banheiro)
                VALUES ('${NOME_TESTE}', 'Rua Teste', '0', 'Teste', 'Teste', 0);
                SELECT LAST_INSERT_ID();`),
  );
  await sql1(`INSERT INTO estoque (ponto_id, saldo_fisico) VALUES (${pontoId}, 0);`);
}

async function zerar(saldo) {
  await sql1(`DELETE FROM movimentacoes WHERE ponto_id = ${pontoId};
              DELETE FROM reservas WHERE ponto_id = ${pontoId};
              UPDATE estoque SET saldo_fisico = ${saldo}, versao = 0 WHERE ponto_id = ${pontoId};`);
}

async function limpar() {
  if (pontoId === null) return;
  await sql1(`DELETE FROM movimentacoes WHERE ponto_id = ${pontoId};
              DELETE FROM reservas WHERE ponto_id = ${pontoId};
              DELETE FROM estoque WHERE ponto_id = ${pontoId};
              DELETE FROM pontos_apoio WHERE id = ${pontoId};
              ${TABELAS_AI.map((t) => `ALTER TABLE ${t} AUTO_INCREMENT = ${autoIncOriginal?.[t] ?? 1};`).join('\n')}`);
}

const estado = async () => {
  const [saldo, ativas, disp, retiradas, movs] = (
    await sql1(`SELECT e.saldo_fisico, v.reservas_ativas, v.disponivel,
      (SELECT COUNT(*) FROM reservas WHERE ponto_id = ${pontoId} AND status = 'retirada'),
      (SELECT COUNT(*) FROM movimentacoes WHERE ponto_id = ${pontoId})
      FROM estoque e JOIN v_estoque_disponivel v ON v.ponto_id = e.ponto_id WHERE e.ponto_id = ${pontoId};`)
  )
    .split('\t')
    .map(Number);
  return { saldo, ativas, disp, retiradas, movs };
};

// ---------------------------------------------------------------- casos
async function caso1UltimoKit() {
  console.log(`\n[1] Último kit: ${PARALELO} sessões simultâneas, ${RODADAS} rodadas (com FOR UPDATE)`);
  for (let r = 1; r <= RODADAS; r++) {
    await zerar(1);
    const inicio = agoraMais(2.5);
    const res = await Promise.all(Array.from({ length: PARALELO }, () => sessao(sqlReserva(pontoId, inicio))));
    const erros = res.filter((x) => x.codigo !== 0);
    const criadas = res.filter((x) => x.out.split(/\s+/).includes('1')).length;
    const e = await estado();
    conferir(
      `rodada ${r}: exatamente 1 reserva criada, ${PARALELO - 1} recusadas, disponível 0`,
      erros.length === 0 && criadas === 1 && e.ativas === 1 && e.disp === 0 && e.saldo === 1,
      `criadas=${criadas} erros=${erros.length} ativas=${e.ativas} disponivel=${e.disp} saldo=${e.saldo}`,
    );
  }
}

async function controleSemLock() {
  console.log('\n[controle] Mesma corrida SEM FOR UPDATE (deve vender o último kit mais de uma vez)');
  await zerar(1);
  const inicio = agoraMais(2.5);
  const res = await Promise.all(Array.from({ length: PARALELO }, () => sessao(sqlReserva(pontoId, inicio, false))));
  const criadas = res.filter((x) => x.out.split(/\s+/).includes('1')).length;
  // O controle "passa" quando a corrida aparece: prova que o caso 1 detectaria a falta do lock.
  conferir('controle sem lock: o teste detecta a corrida (mais de 1 reserva)', criadas > 1, `criadas=${criadas}`);
  await zerar(0);
}

async function caso2RetiradaDupla() {
  console.log(`\n[2] Mesmo código validado por 2 balcões ao mesmo tempo, ${RODADAS} rodadas`);
  for (let r = 1; r <= RODADAS; r++) {
    await zerar(1);
    const h = hashTeste(`dupla-${r}-${randomBytes(4).toString('hex')}`);
    await sql1(`INSERT INTO reservas (ponto_id, codigo_hash, status, criada_em, expira_em)
                VALUES (${pontoId}, ${h}, 'ativa', NOW(), NOW() + INTERVAL 30 MINUTE);`);
    const inicio = agoraMais(2);
    const res = await Promise.all([sessao(sqlRetirada(h, inicio)), sessao(sqlRetirada(h, inicio))]);
    const ok = res.filter((x) => x.out.split(/\s+/).pop() === '1').length;
    const e = await estado();
    conferir(
      `rodada ${r}: 1 retirada, saldo 1→0, 1 movimentação`,
      res.every((x) => x.codigo === 0) && ok === 1 && e.saldo === 0 && e.retiradas === 1 && e.movs === 1,
      `retiradas_aceitas=${ok} saldo=${e.saldo} movimentacoes=${e.movs}`,
    );
  }
}

async function casosSequenciais() {
  console.log('\n[3-10] Casos sequenciais');
  // 3. Código já retirado, validado de novo
  await zerar(2);
  const h3 = hashTeste(`reuso-${randomBytes(4).toString('hex')}`);
  await sql1(`INSERT INTO reservas (ponto_id, codigo_hash, status, criada_em, expira_em)
              VALUES (${pontoId}, ${h3}, 'ativa', NOW(), NOW() + INTERVAL 30 MINUTE);`);
  const a = await sessao(sqlRetirada(h3, 0));
  const b = await sessao(sqlRetirada(h3, 0));
  let e = await estado();
  conferir(
    '3: código já retirado é rejeitado na 2ª vez; estoque cai só 1',
    a.out.endsWith('1') && b.out.endsWith('0') && e.saldo === 1 && e.movs === 1,
    `1a=${a.out.split(/\s+/).pop()} 2a=${b.out.split(/\s+/).pop()} saldo=${e.saldo}`,
  );

  // 3b. UNIQUE(movimentacoes.reserva_id): 2ª movimentação da mesma reserva falha no banco (1062)
  const dup = await sessao(`INSERT INTO movimentacoes (ponto_id, tipo, quantidade, reserva_id, criada_em)
    SELECT ${pontoId}, 'retirada', -1, id, NOW() FROM reservas WHERE codigo_hash = ${h3};`);
  conferir('3b: UNIQUE(reserva_id) barra a 2ª movimentação (erro 1062)', dup.codigo !== 0 && /1062/.test(dup.err));

  // 4. Código vencido
  await zerar(1);
  const h4 = hashTeste(`vencido-${randomBytes(4).toString('hex')}`);
  await sql1(`INSERT INTO reservas (ponto_id, codigo_hash, status, criada_em, expira_em)
              VALUES (${pontoId}, ${h4}, 'ativa', NOW() - INTERVAL 40 MINUTE, NOW() - INTERVAL 10 MINUTE);`);
  e = await estado();
  conferir('10: reserva vencida e não varrida não conta como ativa na view', e.ativas === 0 && e.disp === 1);
  const v = await sessao(sqlRetirada(h4, 0));
  e = await estado();
  conferir('4: código vencido é rejeitado; estoque intacto', v.out.endsWith('0') && e.saldo === 1 && e.movs === 0);
  // Expiração pela regra do cron: finalizada_em = expira_em
  await sql1(`UPDATE reservas SET status = 'expirada', finalizada_em = expira_em
              WHERE status = 'ativa' AND expira_em <= NOW() AND ponto_id = ${pontoId};`);
  const fin = await sql1(`SELECT status, finalizada_em = expira_em FROM reservas WHERE codigo_hash = ${h4};`);
  conferir('4: cron marca "expirada" com finalizada_em = expira_em', fin === 'expirada\t1', fin);

  // 10b. Reserva pelo último kit com uma vencida no ponto: a vencida não segura o kit
  const r10 = await sessao(sqlReserva(pontoId, 0));
  conferir('10: com só uma reserva vencida, a nova reserva do último kit é aceita', r10.out.endsWith('1'));

  // 5. Código inexistente
  const inex = await sessao(sqlRetirada(hashTeste('nao-existe'), 0));
  conferir('5: código inexistente é rejeitado', inex.codigo === 0 && inex.out.endsWith('0'));

  // 6. Estoque zerado
  await zerar(0);
  const r6 = await sessao(sqlReserva(pontoId, 0));
  e = await estado();
  conferir('6: estoque zerado nega a reserva; disponível 0', r6.out.endsWith('0') && e.ativas === 0 && e.disp === 0);

  // 7. Cancelamento devolve o kit e o código não serve mais
  await zerar(1);
  const h7 = hashTeste(`cancel-${randomBytes(4).toString('hex')}`);
  await sql1(`INSERT INTO reservas (ponto_id, codigo_hash, status, criada_em, expira_em)
              VALUES (${pontoId}, ${h7}, 'ativa', NOW(), NOW() + INTERVAL 30 MINUTE);`);
  const antes = await estado();
  const canc = await sql1(`UPDATE reservas SET status = 'cancelada', finalizada_em = NOW()
     WHERE codigo_hash = ${h7} AND status = 'ativa' AND expira_em > NOW(); SELECT ROW_COUNT();`);
  const depois = await estado();
  const reuso = await sessao(sqlRetirada(h7, 0));
  conferir(
    '7: cancelar devolve o kit (disponível 0→1) e o código não retira mais',
    canc === '1' && antes.disp === 0 && depois.disp === 1 && reuso.out.endsWith('0') && depois.movs === 0,
    `disponivel ${antes.disp}→${depois.disp}`,
  );

  // Código duplicado: UNIQUE(codigo_hash) barra a 2ª reserva com o mesmo hash
  const cd = await sessao(`INSERT INTO reservas (ponto_id, codigo_hash, status, criada_em, expira_em)
     VALUES (${pontoId}, ${h7}, 'ativa', NOW(), NOW() + INTERVAL 30 MINUTE);`);
  conferir('9: código duplicado (mesmo hash) é rejeitado pelo banco (1062)', cd.codigo !== 0 && /1062/.test(cd.err));

  // Saldo negativo: UNSIGNED + modo estrito transformam a baixa abaixo de 0 em erro
  await zerar(0);
  const neg = await sessao(`UPDATE estoque SET saldo_fisico = saldo_fisico - 1 WHERE ponto_id = ${pontoId};`);
  e = await estado();
  conferir('saldo nunca negativo: baixa com saldo 0 vira erro (UNSIGNED + modo estrito)', neg.codigo !== 0 && e.saldo === 0, (neg.err.match(/ERROR \d+/) || [''])[0]);
}

async function caso11() {
  console.log('\n[11] Conferências globais (todas devem dar 0)');
  const vals = (await sql1(CONFERENCIAS_11)).split('\t').map(Number);
  const nomes = [
    'saldo negativo',
    'finalizada sem finalizada_em',
    'ativa com finalizada_em',
    'retirada sem 1 movimentação (ou vice-versa)',
    'movimentação com sinal errado',
    'retirada duplicada (mesma reserva_id 2x)',
    'reservas ativas acima do saldo físico',
  ];
  nomes.forEach((n, i) => conferir(`11: ${n} = 0`, vals[i] === 0, `valor=${vals[i]}`));
}

// ---------------------------------------------------------------- main
const inicioTotal = Date.now();
try {
  console.log(`HerShield: teste de concorrência no MySQL (banco ${env.DB_NAME}, usuário ${env.DB_USER})`);
  console.log(`servidor: ${await sql1('SELECT CONCAT(VERSION(), " / ", @@transaction_isolation);')}`);
  await criarPontoTeste();
  console.log(`ponto de teste criado: id ${pontoId}`);
  await caso1UltimoKit();
  await controleSemLock();
  await caso2RetiradaDupla();
  await casosSequenciais();
  await caso11();
} catch (e) {
  falhas++;
  console.error(`ERRO: ${e.message}`);
} finally {
  try {
    await limpar();
    const resto = await sql1(`SELECT COUNT(*) FROM pontos_apoio WHERE nome = '${NOME_TESTE}';`);
    conferir('limpeza: ponto de teste e dados apagados', resto === '0');
  } catch (e) {
    falhas++;
    console.error(`ERRO na limpeza: ${e.message}`);
  }
  rmSync(DIR_TMP, { recursive: true, force: true });
}
console.log(`\n${linhas.length - falhas} de ${linhas.length} conferências passaram em ${((Date.now() - inicioTotal) / 1000).toFixed(1)} s.`);
console.log(falhas === 0 ? 'RESULTADO: VERDE' : `RESULTADO: VERMELHO (${falhas} falha(s))`);
process.exit(falhas === 0 ? 0 : 1);
