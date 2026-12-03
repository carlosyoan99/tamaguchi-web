import { describe, expect, test } from 'vitest';
import { Brain } from '../../src/ai/brain';
import { mulberry32 } from '../../src/ai/rng';
import { simulate } from '../../src/game/engine';
import { CaredAgent, makePet } from '../helpers';

function brainWithReplay(seed = 5): Brain {
  const brain = new Brain(undefined, seed);
  const pet = makePet();
  for (let i = 0; i < 8; i++) brain.imitate(pet, 'alimentar');
  return brain;
}

describe('cadencia de entrenamiento (F-04)', () => {
  test('600 ticks producen exactamente 10 entrenamientos', () => {
    const brain = brainWithReplay();
    expect(brain.trainCount).toBe(0);
    for (let i = 0; i < 600; i++) brain.afterStep();
    expect(brain.trainCount).toBe(10);
    expect(brain.ticksDesdeEntreno).toBe(0);
  });

  test('el contador no depende de la edad fraccionaria', () => {
    const brain = brainWithReplay();
    for (let i = 0; i < 59; i++) brain.afterStep();
    expect(brain.trainCount).toBe(0);
    brain.afterStep();
    expect(brain.trainCount).toBe(1);
  });
});

describe('entrenamiento durante el catch-up (F-16)', () => {
  test('un catch-up de 24 h entrena 24 veces', () => {
    const brain = brainWithReplay();
    const pet = makePet({}, { hambre: 0, sed: 0, energia: 90, higiene: 90, felicidad: 80 });
    const res = simulate(pet, new CaredAgent(brain), 24 * 60, { rng: mulberry32(1) });

    expect(pet.viva).toBe(true);
    expect(res.entrenamientos).toBe(24);
    expect(brain.trainCount).toBe(24);
  });
});
