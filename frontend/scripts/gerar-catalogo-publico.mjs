/**
 * Gera src/data/catalogo-publico.json a partir de ../catalogo_hershield.json,
 * só com os campos que a área pública usa. Roda no predev, pretest,
 * pretypecheck e prebuild (package.json).
 *
 * Por quê: importar o catálogo inteiro levava ao bundle a `descricao` dos
 * recursos ("descarte de absorventes") e a chave `kits_absorventes`, legíveis
 * por quem abrir o JS no aparelho (achado B1 da revisão de segurança).
 *
 * Saída sem termo explícito: `kits_absorventes` vira `kits`, e os recursos
 * levam só `id` e `nome`. O script falha se sobrar "absorvente" ou "menstrua".
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url));
const origem = resolve(aqui, '../../catalogo_hershield.json');
const destino = resolve(aqui, '../src/data/catalogo-publico.json');

const catalogo = JSON.parse(readFileSync(origem, 'utf8'));

const publico = {
  pontos_de_apoio: catalogo.pontos_de_apoio.map((p) => ({
    id: p.id,
    nome: p.nome,
    bairro: p.bairro,
    cidade: p.cidade,
    horario_funcionamento: p.horario_funcionamento,
    kits: p.kits_absorventes ?? null,
    possui_banheiro: p.possui_banheiro ?? null,
    recursos_banheiro: p.recursos_banheiro ?? null,
  })),
  recursos_dos_banheiros: catalogo.recursos_dos_banheiros.itens.map(({ id, nome }) => ({ id, nome })),
};

const texto = JSON.stringify(publico, null, 2) + '\n';
if (/absorvente|menstrua|"descricao"/i.test(texto)) {
  console.error('catalogo-publico.json teria termo explícito ou `descricao`. Revise os campos copiados.');
  process.exit(1);
}

mkdirSync(dirname(destino), { recursive: true });
// Só grava se mudou, para não disparar recarga do Vite à toa.
let atual = '';
try {
  atual = readFileSync(destino, 'utf8');
} catch {
  /* primeira geração */
}
if (atual !== texto) writeFileSync(destino, texto);
console.log(`catalogo-publico.json: ${publico.pontos_de_apoio.length} pontos, ${publico.recursos_dos_banheiros.length} recursos.`);
