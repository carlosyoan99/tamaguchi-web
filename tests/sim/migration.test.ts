import { describe, expect, it } from 'vitest';
import { createWorld, type World } from '../../src/sim/world';
import { deserializeWorld, serializeWorld } from '../../src/sim/storage';
import { BRAIN_INPUTS, BRAIN_HIDDEN, BRAIN_OUTPUTS, isBrainV1, migrateBrainV1ToV2, isValidBrain } from '../../src/sim/neural';
import { mulberry32 } from '../../src/sim/rng';

describe('migración v1 -> v2', () => {
  it('migra un mundo v1 y sus cerebros a la arquitectura nueva', () => {
    const world = createWorld(7, 6);
    // Fuerza versión 1 y cerebro antiguo.
    (world as unknown as { version: number }).version = 1;
    const rng = mulberry32(123);
    const oldBrain = {
      w1: Array.from({ length: 8 }, () => Array.from({ length: 10 }, () => rng() * 2 - 1)),
      b1: Array.from({ length: 8 }, () => rng() * 0.2 - 0.1),
      w2: Array.from({ length: 8 }, () => Array.from({ length: 8 }, () => rng() * 2 - 1)),
      b2: Array.from({ length: 8 }, () => rng() * 0.2 - 0.1),
    };
    for (const animal of world.animales) {
      (animal as unknown as { cerebro: unknown }).cerebro = oldBrain;
    }
    const raw = serializeWorld(world as World);
    const parsed = JSON.parse(raw);
    parsed.version = 1;
    const migrated = deserializeWorld(JSON.stringify(parsed));
    expect(migrated).not.toBeNull();
    expect(migrated!.version).toBe(2);
    for (const animal of migrated!.animales) {
      expect(isValidBrain(animal.cerebro)).toBe(true);
      expect(animal.cerebro.w1).toHaveLength(BRAIN_HIDDEN);
      expect(animal.cerebro.w1[0]).toHaveLength(BRAIN_INPUTS);
      expect(animal.cerebro.w2).toHaveLength(BRAIN_OUTPUTS.length);
      expect(animal.aprendizaje).toBeDefined();
    }
  });

  it('migrateBrainV1ToV2 preserva dimensiones válidas', () => {
    const rng = mulberry32(99);
    const oldBrain = {
      w1: Array.from({ length: 8 }, () => Array.from({ length: 10 }, () => rng() * 2 - 1)),
      b1: Array.from({ length: 8 }, () => rng() * 0.2 - 0.1),
      w2: Array.from({ length: 8 }, () => Array.from({ length: 8 }, () => rng() * 2 - 1)),
      b2: Array.from({ length: 8 }, () => rng() * 0.2 - 0.1),
    };
    const migrated = migrateBrainV1ToV2(oldBrain, rng);
    expect(isValidBrain(migrated)).toBe(true);
  });
});