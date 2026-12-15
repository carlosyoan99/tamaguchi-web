import { describe, expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { createWorld, tickWorld } from '../../src/sim/world';

describe('audit fixes', () => {
  test('fitness heredado promedia madre y padre (bug precedencia ??)', () => {
    const src = readFileSync('src/sim/world.ts', 'utf8');
    expect(src).toContain('(((mother.aprendizaje?.fitness ?? 0) + (father.aprendizaje?.fitness ?? 0)) / 2)');
    expect(src).not.toContain("fitness: father ? (mother.aprendizaje?.fitness ?? 0 + (father.aprendizaje?.fitness ?? 0)) / 2");
  });

  test('simulación no depende de foco (selección no cambia resultado)', () => {
    const run = (foco: any) => {
      const w = createWorld(12345, 100);
      tickWorld(w, 120, foco);
      return { vivos: w.animales.filter(a=>a.viva).length, dia: w.dia, minuto: w.minuto, events: w.eventos.length };
    };
    const a = run('pradera');
    const b = run('cueva');
    const c = run(undefined);
    expect(a).toEqual(b);
    expect(b).toEqual(c);
  });

  test('taiga asignada a alguna ubicación', () => {
    const src = readFileSync('src/sim/biomes.ts', 'utf8');
    expect(src).toMatch(/bosque2:\s*'taiga'/);
  });
});
