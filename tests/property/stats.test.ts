import fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { NeuralNet } from '../../src/ai/neural-net';
import { mulberry32 } from '../../src/ai/rng';
import { applyPetAction } from '../../src/actions/pet';
import { applyDecay } from '../../src/game/stats';
import { PET_ACTIONS } from '../../src/types';
import { makePet } from '../helpers';

describe('invariantes de los stats', () => {
  test('tras 10 000 pasos aleatorios todo sigue en [0, 100] y sin NaN', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2 ** 31 }), (seed) => {
        const rng = mulberry32(seed);
        const pet = makePet();

        for (let i = 0; i < 10_000; i++) {
          applyDecay(pet, 1 + rng() * 10, {
            sleeping: rng() < 0.2,
            offlineProtection: rng() < 0.05,
          });
          const accion = PET_ACTIONS[Math.floor(rng() * PET_ACTIONS.length)];
          applyPetAction(pet, accion);
          if (rng() < 0.02) pet.stats.salud = 100;
        }

        for (const valor of Object.values(pet.stats)) {
          if (!Number.isFinite(valor) || valor < 0 || valor > 100) return false;
        }
        return true;
      }),
      { numRuns: 20 },
    );
  });
});

describe('invariantes de la red', () => {
  test('no hay NaN ni infinitos tras pasos con entradas al azar', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2 ** 31 }), (seed) => {
        const rng = mulberry32(seed);
        const net = new NeuralNet(16, 16, 12, 7, rng);
        for (let i = 0; i < 200; i++) {
          const entrada = Array.from({ length: 16 }, () => rng());
          net.trainStep(entrada, Math.floor(rng() * 7), 1, 0.02);
        }
        return net.hasFiniteWeights();
      }),
      { numRuns: 25 },
    );
  });
});

describe('determinismo', () => {
  test('misma semilla, misma red y mismos pesos', () => {
    const a = new NeuralNet(16, 16, 12, 7, mulberry32(123));
    const b = new NeuralNet(16, 16, 12, 7, mulberry32(123));
    expect(a.serialize()).toEqual(b.serialize());
  });
});
