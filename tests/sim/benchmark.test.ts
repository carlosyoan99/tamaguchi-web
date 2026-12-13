import { describe, it, expect } from 'vitest';
import { createWorld, tickWorld } from '../../src/sim/world';

describe('benchmark (Fase 8)', () => {
  for (const n of [50, 100, 200]) {
    it(`simula ${n} animales sin romper el estado`, () => {
      const world = createWorld(42, n);
      const t0 = performance.now();
      tickWorld(world, 60);
      const dt = performance.now() - t0;
      expect(Number.isFinite(dt)).toBe(true);
      expect(world.animales.length).toBe(n);
      expect(world.animales.every((a) => Number.isFinite(a.salud.vida))).toBe(true);
    });
  }
});