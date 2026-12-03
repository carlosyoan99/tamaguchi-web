import { describe, expect, test } from 'vitest';
import { mulberry32 } from '../../src/ai/rng';
import { simulate, type SimulationAgent } from '../../src/game/engine';
import { makePet } from '../helpers';

const NullAgent: SimulationAgent = {
  trainCount: 0,
  decide: () => 'deambular',
  afterStep: () => {},
};

describe('arnés de rendimiento', () => {
  test('tick p95 < 1 ms con 1 mascota (medición orientativa)', () => {
    const pet = makePet();
    const rng = mulberry32(7);
    const samples: number[] = [];
    for (let i = 0; i < 1000; i++) {
      const t0 = performance.now();
      simulate(pet, NullAgent, 1, { rng });
      samples.push(performance.now() - t0);
    }
    samples.sort((a, b) => a - b);
    const p95 = samples[Math.floor(samples.length * 0.95)];
    // Umbral laxo para CI: 5 ms. El objetivo de diseño es < 1 ms.
    expect(p95).toBeLessThan(5);
  });
});
