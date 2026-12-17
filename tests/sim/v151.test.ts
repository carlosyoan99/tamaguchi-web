import { describe, expect, test } from 'vitest';
import { createWorld, summarizeLearning, tickWorld } from '../../src/sim/world';

describe('v1.5.1', () => {
  test('replay: buffer de experiencias se llena y entrena', () => {
    const world = createWorld(55, 30);
    tickWorld(world, 240);
    const withMem = world.animales.filter(a => (a.aprendizaje?.memoria?.length ?? 0) > 0);
    expect(withMem.length).toBeGreaterThan(0);
  });

  test('cerebro/learning presentes en animales', () => {
    const world = createWorld(77, 30);
    const vivos = world.animales.filter(a=>a.viva);
    expect(vivos.length).toBeGreaterThan(1);
    for (const a of vivos.slice(0,5)) {
      expect(a.cerebro).toBeTruthy();
      expect(a.aprendizaje).toBeTruthy();
    }
  });

  test('evaluación aprendida-vs-baseline resume el estado real', () => {
    const world = createWorld(88, 30);
    tickWorld(world, 480);
    const summary = summarizeLearning(world);
    expect(summary.conAprendizaje).toBeGreaterThan(0);
    expect(Number.isFinite(summary.promedio)).toBe(true);
    expect(summary.baseline === null || Number.isFinite(summary.baseline)).toBe(true);
    expect(summary.mejorados + summary.empeorados).toBeLessThanOrEqual(summary.conAprendizaje);
  });
});
