import { describe, expect, test } from 'vitest';
import { Brain } from '../../src/ai/brain';
import { mulberry32 } from '../../src/ai/rng';
import { simulate } from '../../src/game/engine';
import { CaredAgent, InstinctAgent, makePet } from '../helpers';

const DIAS_SIN_MUERTE_NATURAL = 54;

describe('invariante del instinto', () => {
  test('100 semillas × 54 días con comida y agua nunca mueren por negligencia', () => {
    const agent = new InstinctAgent();

    for (let seed = 0; seed < 100; seed++) {
      const pet = makePet();
      const res = simulate(pet, new CaredAgent(agent), DIAS_SIN_MUERTE_NATURAL * 1440, {
        rng: mulberry32(seed),
      });

      expect(res.muerte).toBeNull();
      expect(pet.viva).toBe(true);
      expect(pet.minSaludCritica).toBe(0);
      expect(pet.stats.salud).toBeGreaterThan(0);
    }
  });
});

describe('supervivencia con la red real', () => {
  test('5 semillas × 30 días sin NaN ni stats fuera de rango', () => {
    for (let seed = 0; seed < 5; seed++) {
      const pet = makePet();
      const brain = new Brain(undefined, seed);
      const res = simulate(pet, new CaredAgent(brain), 30 * 1440, {
        rng: mulberry32(seed + 1000),
      });

      expect(res.muerte).toBeNull();
      expect(pet.viva).toBe(true);
      expect(brain.net.hasFiniteWeights()).toBe(true);
      for (const valor of Object.values(pet.stats)) {
        expect(Number.isFinite(valor)).toBe(true);
        expect(valor).toBeGreaterThanOrEqual(0);
        expect(valor).toBeLessThanOrEqual(100);
      }
    }
  });
});
