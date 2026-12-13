import { describe, expect, it } from 'vitest';
import { createWorld, tickWorld } from '../../src/sim/world';
import { serializeWorld } from '../../src/sim/storage';

describe('determinismo y población', () => {
  it('la misma semilla produce el mismo estado tras simular', () => {
    const w1 = createWorld(42, 8);
    const w2 = createWorld(42, 8);
    tickWorld(w1, 120, 'aldea');
    tickWorld(w2, 120, 'aldea');
    expect(serializeWorld(w1)).toBe(serializeWorld(w2));
  });

  it('simula 200 animales sin romper el estado', () => {
    const world = createWorld(7, 200);
    const before = world.animales.length;
    tickWorld(world, 60, 'aldea');
    expect(world.animales.length).toBe(before);
    expect(world.animales.every((a) => Number.isFinite(a.salud.vida))).toBe(true);
  });
});