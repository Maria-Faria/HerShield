import { describe, expect, it } from 'vitest';
import css from '../index.css?raw';
import { cores, D1_ROXO_DESTAQUE, D2_FONTE, D3_MARGEM_PAGINA, D7_BORDA_SECUNDARIO, D8_PINO } from './tokens';

/** Lê as variáveis do bloco @theme de src/index.css. */
function variaveisDoTema(): Map<string, string> {
  const bloco = /@theme\s*\{([\s\S]*?)\n\}/.exec(css)?.[1] ?? '';
  const semComentarios = bloco.replace(/\/\*[\s\S]*?\*\//g, '');
  const mapa = new Map<string, string>();
  for (const [, nome, valor] of semComentarios.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    mapa.set(nome, valor.trim());
  }
  return mapa;
}

/** cores.marca.rosa → --color-marca-rosa; DEFAULT some do nome. */
function coresAchatadas(obj: object, prefixo = '--color'): [string, string][] {
  return Object.entries(obj).flatMap(([chave, valor]) => {
    const nome = chave === 'DEFAULT' ? prefixo : `${prefixo}-${chave}`;
    return typeof valor === 'string' ? [[nome, valor] as [string, string]] : coresAchatadas(valor, nome);
  });
}

describe('Tokens: @theme (index.css) espelha src/design/tokens.ts', () => {
  const tema = variaveisDoTema();

  it('tem todas as cores de tokens.ts com o mesmo valor', () => {
    const esperadas = coresAchatadas(cores);
    expect(esperadas.length).toBeGreaterThan(20);
    for (const [nome, valor] of esperadas) {
      expect(tema.get(nome)?.toUpperCase(), nome).toBe(valor.toUpperCase());
    }
  });

  it('aplica as decisões visuais D1, D2, D3, D7 e D8 (17/12)', () => {
    expect(tema.get('--color-destaque')?.toUpperCase()).toBe(D1_ROXO_DESTAQUE.toUpperCase());
    expect(tema.get('--font-sans')).toBe(D2_FONTE.join(', '));
    expect(tema.get('--spacing-margem-pagina')).toBe(D3_MARGEM_PAGINA);
    expect(tema.get('--color-borda-secundario')?.toUpperCase()).toBe(D7_BORDA_SECUNDARIO.toUpperCase());
    expect(tema.get('--color-pino')?.toUpperCase()).toBe(D8_PINO.toUpperCase());
    // D8: o pino usa o rosa framboesa da marca, não mais o coral.
    expect(D8_PINO).toBe(cores.marca.framboesa);
  });
});
