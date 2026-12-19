#!/usr/bin/env node
// Gera database/seed.sql a partir de catalogo_hershield.json e valida contra `resumo`.
// Uso: node gerar-seed.mjs <catalogo.json> [saida.sql]
// Sem saída: só valida e imprime o resumo calculado. Exit 1 se algo divergir.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const [, , entrada, saida] = process.argv;
if (!entrada) {
  console.error('Uso: node gerar-seed.mjs <catalogo.json> [saida.sql]');
  process.exit(2);
}

const cat = JSON.parse(readFileSync(entrada, 'utf8'));
const q = (v) => (v === null || v === undefined ? 'NULL' : `'${String(v).replace(/\\/g, '\\\\').replace(/'/g, "''")}'`);
const num = (id) => parseInt(id, 10);
const STATUS = new Map([[true, 'disponivel'], [false, 'indisponivel'], [null, 'nao_informado']]);
const DIAS = ['segunda_a_sexta', 'sabado', 'domingo'];

const pontos = cat.pontos_de_apoio;
// Campos de texto obrigatórios e não vazios: cidade (desde a v1.3), rua e numero
// (desde a v1.4, endereço fictício do ponto). Sem eles o INSERT falharia ou a busca
// ficaria incompleta: falha cedo, apontando ponto e campo.
const OBRIGATORIOS = ['nome', 'bairro', 'cidade', 'rua', 'numero'];
const faltando = pontos.flatMap((p) =>
  OBRIGATORIOS.filter((c) => typeof p[c] !== 'string' || !p[c].trim()).map((c) => `${p.id}.${c}`));
if (faltando.length) {
  console.error(`Campos obrigatórios ausentes ou vazios: ${faltando.join(', ')}`);
  process.exit(1);
}
const recursos = cat.recursos_dos_banheiros.itens;
const categorias = cat.problemas_de_atendimento.categorias;

const linhas = [];
const sql = (s) => linhas.push(s);
sql(`-- Gerado por .claude/skills/catalogo-para-banco/scripts/gerar-seed.mjs`);
sql(`-- Fonte: ${entrada} (versão ${cat.versao}). Não edite à mão: regenere.`);
sql(`SET NAMES utf8mb4;`);
sql(`SET time_zone = '+00:00'; -- DATETIME em UTC (ver database/schema.sql)`);
sql(`START TRANSACTION;\n`);

sql(`INSERT INTO recursos (id, nome, descricao) VALUES`);
sql(recursos.map((r) => `  (${num(r.id)}, ${q(r.nome)}, ${q(r.descricao)})`).join(',\n') + ';\n');

sql(`INSERT INTO categorias_barreira (id, nome, descricao) VALUES`);
sql(categorias.map((c) => `  (${num(c.id)}, ${q(c.nome)}, ${q(c.descricao)})`).join(',\n') + ';\n');

sql(`INSERT INTO pontos_apoio (id, nome, rua, numero, bairro, cidade, possui_banheiro, atualizado_em) VALUES`);
sql(pontos.map((p) => `  (${num(p.id)}, ${q(p.nome)}, ${q(p.rua.trim())}, ${q(p.numero.trim())}, ${q(p.bairro)}, ${q(p.cidade)}, ${p.possui_banheiro ? 1 : 0}, NOW())`).join(',\n') + ';\n');

const horarios = [];
const pr = [];
for (const p of pontos) {
  for (const d of DIAS) {
    const h = p.horario_funcionamento?.[d];
    if (h) horarios.push(`  (${num(p.id)}, '${d}', '${h.abre}:00', '${h.fecha}:00')`); // null = sem linha = fechado
  }
  if (p.possui_banheiro && p.recursos_banheiro) {
    for (const r of recursos) {
      const v = p.recursos_banheiro[r.id];
      const st = STATUS.get(v === undefined ? null : v);
      if (!st) throw new Error(`Valor inesperado em ${p.id}.${r.id}: ${v}`);
      pr.push(`  (${num(p.id)}, ${num(r.id)}, '${st}', NOW())`);
    }
  }
}
sql(`INSERT INTO horarios (ponto_id, dias, abre, fecha) VALUES`);
sql(horarios.join(',\n') + ';\n');
sql(`INSERT INTO ponto_recurso (ponto_id, recurso_id, status, atualizado_em) VALUES`);
sql(pr.join(',\n') + ';\n');
sql(`INSERT INTO estoque (ponto_id, saldo_fisico, versao) VALUES`);
sql(pontos.map((p) => `  (${num(p.id)}, ${p.kits_absorventes}, 0)`).join(',\n') + ';\n');
sql(`COMMIT;`);

// ---- Validação contra resumo ----
const is24h = (p) => DIAS.every((d) => { const h = p.horario_funcionamento?.[d]; return h && h.abre === '00:00' && h.fecha === '23:59'; });
const calc = {
  estabelecimentos: pontos.length,
  kits: pontos.reduce((s, p) => s + p.kits_absorventes, 0),
  com_absorventes: pontos.filter((p) => p.kits_absorventes > 0).length,
  com_banheiro: pontos.filter((p) => p.possui_banheiro).length,
  com_ambos: pontos.filter((p) => p.possui_banheiro && p.kits_absorventes > 0).length,
  bairros: new Set(pontos.map((p) => `${p.cidade}|${p.bairro}`)).size, // pares (cidade, bairro)
  cidades: new Set(pontos.map((p) => p.cidade)).size,
  abertos_sabado: pontos.filter((p) => p.horario_funcionamento?.sabado).length,
  abertos_domingo: pontos.filter((p) => p.horario_funcionamento?.domingo).length,
  funcionamento_24h: pontos.filter(is24h).length,
};
const erros = [];
for (const [k, v] of Object.entries(cat.resumo)) {
  if (calc[k] !== v) erros.push(`resumo.${k}: catálogo=${v}, calculado=${calc[k]}`);
}
for (const r of recursos) {
  const cont = { disponivel: 0, indisponivel: 0, nao_informado: 0 };
  for (const p of pontos) {
    if (!p.possui_banheiro || !p.recursos_banheiro) continue;
    const v = p.recursos_banheiro[r.id];
    cont[STATUS.get(v === undefined ? null : v)]++;
  }
  for (const k of Object.keys(cont)) {
    if (r.resumo?.[k] !== cont[k]) erros.push(`recurso ${r.id} ${k}: catálogo=${r.resumo?.[k]}, calculado=${cont[k]}`);
  }
}

console.log('Resumo calculado:', JSON.stringify(calc));
console.log(`Linhas: ${pontos.length} pontos, ${horarios.length} horários, ${pr.length} ponto_recurso, ${recursos.length} recursos, ${categorias.length} categorias`);
if (erros.length) {
  console.error('DIVERGÊNCIAS:\n  ' + erros.join('\n  '));
  process.exit(1);
}
console.log('OK: confere com o resumo do catálogo.');
if (saida) {
  mkdirSync(dirname(saida), { recursive: true });
  writeFileSync(saida, linhas.join('\n') + '\n', 'utf8');
  console.log(`Seed gravado em ${saida}`);
}
