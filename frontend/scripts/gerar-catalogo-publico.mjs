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
import { TROCAS_DISCRETAS } from './trocas-discretas.mjs';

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
    // v1.4: endereço fictício (nomes de flores e árvores), exibido só no detalhe do ponto.
    rua: p.rua ?? null,
    numero: p.numero ?? null,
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
// Cartões de cuidados (/cuidados/:id): arquivo à parte, porque o corpo dos cartões
// fica como está no modo discreto (skill modo-discreto) e tem termos explícitos.
// Vai só para o chunk da página do artigo (import dinâmico em App.tsx).
// Copia o texto exatamente como está no catálogo; nada é reescrito aqui.
const destinoCuidados = resolve(aqui, '../src/data/cuidados-publico.json');
const cuidados = catalogo.orientacoes_sobre_cuidados.itens.map((c) => ({
  id: c.id,
  descricao: c.descricao,
  orientacoes_praticas: c.orientacoes_praticas ?? [],
  dicas_adicionais: c.dicas_adicionais ?? [],
  alertas: c.alertas ?? [],
  fontes: (c.fontes ?? []).map(({ instituicao, titulo, url }) => ({ instituicao, titulo, url })),
}));
// Versão do modo discreto (pedido da usuária, 18/12): mesma frase, só com os
// termos explícitos trocados pela tabela revisável de trocas-discretas.mjs.
// Fontes e instituições ficam como estão.
const neutro = (texto) => TROCAS_DISCRETAS.reduce((t, [de, para]) => t.split(de).join(para), texto);
for (const c of cuidados) {
  c.discreto = {
    descricao: neutro(c.descricao),
    orientacoes_praticas: c.orientacoes_praticas.map(neutro),
    dicas_adicionais: c.dicas_adicionais.map(neutro),
    alertas: c.alertas.map(neutro),
  };
  const sobra = JSON.stringify(c.discreto).match(/.{0,20}(absorvente|menstrua|fluxo|c[oó]lica|sangr).{0,20}/i);
  if (sobra) {
    console.error(`Cartão ${c.id}: termo explícito na versão discreta ("${sobra[0]}"). Inclua a troca em trocas-discretas.mjs.`);
    process.exit(1);
  }
}
const textoCuidados = JSON.stringify(cuidados, null, 2) + '\n';
let atualCuidados = '';
try {
  atualCuidados = readFileSync(destinoCuidados, 'utf8');
} catch {
  /* primeira geração */
}
if (atualCuidados !== textoCuidados) writeFileSync(destinoCuidados, textoCuidados);

// Cartões de sintomas (/saude e /saude/:id): mesmo caminho dos cuidados, com a
// versão discreta pela mesma tabela. Texto copiado como está no catálogo.
const destinoSintomas = resolve(aqui, '../src/data/sintomas-publico.json');
const CAMPOS_SINTOMA = ['o_que_e', 'possiveis_causas', 'o_que_fazer', 'quando_procurar_atendimento', 'urgencia'];
const sintomas = catalogo.sintomas.itens.map((c) => {
  const item = { id: c.id };
  for (const k of CAMPOS_SINTOMA) item[k] = c[k];
  item.fontes = (c.fontes ?? []).map(({ instituicao, titulo, url }) => ({ instituicao, titulo, url }));
  item.discreto = Object.fromEntries(
    CAMPOS_SINTOMA.map((k) => [k, Array.isArray(c[k]) ? c[k].map(neutro) : neutro(c[k])]),
  );
  const sobra = JSON.stringify(item.discreto).match(/.{0,20}(absorvente|menstrua|fluxo|c[oó]lica|sangr).{0,20}/i);
  if (sobra) {
    console.error(`Sintoma ${c.id}: termo explícito na versão discreta ("${sobra[0]}"). Inclua a troca em trocas-discretas.mjs.`);
    process.exit(1);
  }
  return item;
});
const textoSintomas = JSON.stringify(sintomas, null, 2) + '\n';
let atualSintomas = '';
try {
  atualSintomas = readFileSync(destinoSintomas, 'utf8');
} catch {
  /* primeira geração */
}
if (atualSintomas !== textoSintomas) writeFileSync(destinoSintomas, textoSintomas);

// Relato de dificuldade (/relatar): categorias (id e nome, sem a descrição) e o
// texto de confirmação do catálogo. Nome discreto pela mesma tabela de trocas.
// Os ids batem com categorias_barreira do seed (01–08 → 1–8).
const destinoRelato = resolve(aqui, '../src/data/relato-publico.json');
const relato = {
  categorias: catalogo.problemas_de_atendimento.categorias.map(({ id, nome }) => ({ id, nome, discreto: neutro(nome) })),
  confirmacao: catalogo.problemas_de_atendimento.confirmacao,
};
const sobraRelato = JSON.stringify(relato.categorias.map((c) => c.discreto).concat(relato.confirmacao)).match(/absorvente|menstrua|fluxo|c[oó]lica|sangr/i);
if (sobraRelato) {
  console.error(`relato-publico.json: termo explícito na versão discreta ("${sobraRelato[0]}").`);
  process.exit(1);
}
const textoRelato = JSON.stringify(relato, null, 2) + '\n';
let atualRelato = '';
try {
  atualRelato = readFileSync(destinoRelato, 'utf8');
} catch {
  /* primeira geração */
}
if (atualRelato !== textoRelato) writeFileSync(destinoRelato, textoRelato);
console.log(`catalogo-publico.json: ${publico.pontos_de_apoio.length} pontos, ${publico.recursos_dos_banheiros.length} recursos.`);
