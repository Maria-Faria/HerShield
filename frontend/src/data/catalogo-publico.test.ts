import { describe, expect, it } from 'vitest';
import publico from './catalogo-publico.json';

// B1: o JSON público vai inteiro para o bundle. Nada de descrição nem de
// termo explícito, nem em chave nem em valor.
describe('catalogo-publico.json', () => {
  const texto = JSON.stringify(publico);

  it('não tem `descricao`', () => {
    expect(texto).not.toMatch(/"descricao"/);
  });

  it('não tem "absorvente" nem "menstrua"', () => {
    expect(texto).not.toMatch(/absorvente/i);
    expect(texto).not.toMatch(/menstrua/i);
  });

  it('pontos levam só os campos usados', () => {
    expect(publico.pontos_de_apoio).toHaveLength(10);
    for (const p of publico.pontos_de_apoio) {
      expect(Object.keys(p).sort()).toEqual(
        ['bairro', 'cidade', 'horario_funcionamento', 'id', 'kits', 'nome', 'numero', 'possui_banheiro', 'recursos_banheiro', 'rua'].sort(),
      );
    }
  });

  it('recursos levam só id e nome', () => {
    expect(publico.recursos_dos_banheiros).toHaveLength(7);
    for (const r of publico.recursos_dos_banheiros) expect(Object.keys(r).sort()).toEqual(['id', 'nome']);
  });
});
