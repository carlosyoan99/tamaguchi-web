import { describe, it, expect } from 'vitest';
import { createWorld, tickWorld } from '../../src/sim/world';

describe('benchmark (v1.5)', () => {
  for (const n of [100, 200, 500, 1000]) {
    it(`simula ${n} animales (60 min) dentro de presupuesto`, () => {
      const world = createWorld(42, n);
      const t0 = performance.now();
      tickWorld(world, 60);
      const dt = performance.now() - t0;
      expect(Number.isFinite(dt)).toBe(true);
      expect(world.animales.length).toBeGreaterThanOrEqual(Math.floor(n * 0.3));
      expect(world.animales.every((a) => Number.isFinite(a.salud.vida))).toBe(true);
      // presupuesto generoso para evitar regresiones O(n^2) graves
      expect(dt).toBeLessThan(n <= 200 ? 30_000 : n <= 500 ? 120_000 : 300_000);
      console.log(`benchmark n=${n} dt=${dt.toFixed(0)}ms`);
    }, 300_000);
  }
});
