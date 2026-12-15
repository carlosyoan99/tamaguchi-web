import { describe, expect, test } from 'vitest';
import { resolveCollisions2D } from '../../src/sim/collision';

describe('collision 2D', () => {
  test('empuja fuera de obstaculo circular', () => {
    const p = resolveCollisions2D({ x: 0.1, z: 0 }, [{ x: 0, z: 0, r: 1 }], 0.5, { minX: -10, maxX: 10, minZ: -10, maxZ: 10 });
    expect(Math.hypot(p.x, p.z)).toBeGreaterThanOrEqual(1.49);
  });

  test('empuja fuera de caja', () => {
    const p = resolveCollisions2D({ x: 0, z: 0 }, [{ kind: 'box', x: 0, z: 0, hw: 1, hd: 1 }], 0.5, { minX: -10, maxX: 10, minZ: -10, maxZ: 10 });
    const inside = Math.abs(p.x) < 1.5 && Math.abs(p.z) < 1.5 && Math.hypot(Math.max(0, Math.abs(p.x)-1), Math.max(0, Math.abs(p.z)-1)) < 0.5;
    expect(inside).toBe(false);
  });

  test('respeta limites de valla', () => {
    const p = resolveCollisions2D({ x: 100, z: -100 }, [], 0.5, { minX: -5, maxX: 5, minZ: -3, maxZ: 3 });
    expect(p.x).toBe(5);
    expect(p.z).toBe(-3);
  });
});
