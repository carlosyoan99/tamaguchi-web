import { describe, it, expect } from 'vitest';
import { createWorld, tickWorld } from '../../src/sim/world';

const MINUTES = 60;
const MB = 1024 * 1024;

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * p) - 1));
  return sorted[idx];
}

describe('benchmark (v1.5)', () => {
  for (const n of [100, 200, 500, 1000]) {
    it(`simula ${n} animales (60 min) dentro de presupuesto`, () => {
      const before = process.memoryUsage();
      const world = createWorld(42, n);
      const tickMs: number[] = [];
      const t0 = performance.now();
      for (let i = 0; i < MINUTES; i++) {
        const start = performance.now();
        tickWorld(world, 1);
        tickMs.push(performance.now() - start);
      }
      const dt = performance.now() - t0;
      const after = process.memoryUsage();
      const sorted = [...tickMs].sort((a, b) => a - b);
      const avgTick = dt / MINUTES;
      const p95Tick = percentile(sorted, 0.95);
      const maxTick = sorted[sorted.length - 1];
      const heapDeltaMb = Math.max(0, (after.heapUsed - before.heapUsed) / MB);
      const rssMb = after.rss / MB;

      expect(Number.isFinite(dt)).toBe(true);
      expect(Number.isFinite(heapDeltaMb)).toBe(true);
      expect(Number.isFinite(avgTick)).toBe(true);
      expect(Number.isFinite(p95Tick)).toBe(true);
      expect(Number.isFinite(maxTick)).toBe(true);
      expect(world.animales.length).toBeGreaterThanOrEqual(Math.floor(n * 0.3));
      expect(world.animales.every((a) => Number.isFinite(a.salud.vida))).toBe(true);
      // Límites amplios: detectan regresiones O(n^2) o fugas evidentes sin ser
      // sensibles al ruido de un runner de CI compartido.
      expect(dt).toBeLessThan(n <= 200 ? 30_000 : n <= 500 ? 120_000 : 300_000);
      expect(heapDeltaMb).toBeLessThan(1024);
      console.log(
        `benchmark n=${n} dt=${dt.toFixed(0)}ms tickAvg=${avgTick.toFixed(1)}ms tickP95=${p95Tick.toFixed(
          1,
        )}ms tickMax=${maxTick.toFixed(1)}ms heapDelta=${heapDeltaMb.toFixed(1)}MB rss=${rssMb.toFixed(1)}MB`,
      );
    }, 300_000);
  }
});
