import { describe, expect, test } from 'vitest';
import { Brain } from '../../src/ai/brain';
import { makePet } from '../helpers';

describe('métricas del cerebro', () => {
  test('sin replay la pérdida y el acierto son null', () => {
    const brain = new Brain(undefined, 1);
    const m = brain.metrics();
    expect(m.loss).toBeNull();
    expect(m.top1).toBeNull();
    expect(m.entropy).toBeNull();
    expect(m.replaySize).toBe(0);
    expect(m.finite).toBe(true);
  });

  test('con replay se obtienen métricas finitas', () => {
    const brain = new Brain(undefined, 1);
    const pet = makePet({ edadMinutos: 8 * 60 }, { hambre: 60 });
    for (let i = 0; i < 12; i++) brain.imitate(pet, 'alimentar');
    const m = brain.metrics();
    expect(m.loss).not.toBeNull();
    expect(m.loss!).toBeGreaterThan(0);
    expect(m.top1).toBeGreaterThanOrEqual(0);
    expect(m.entropy!).toBeGreaterThanOrEqual(0);
    expect(m.entropy!).toBeLessThanOrEqual(1);
    expect(m.replaySize).toBe(12);
    expect(m.latencyLastMs).toBeNull();
  });

  test('el acierto imitando sube tras entrenar', () => {
    const brain = new Brain(undefined, 1);
    const pet = makePet({ edadMinutos: 8 * 60 }, { hambre: 60 });
    for (let i = 0; i < 16; i++) brain.imitate(pet, 'alimentar');
    const antes = brain.metrics().top1!;
    for (let i = 0; i < 40; i++) brain.train(32);
    const despues = brain.metrics().top1!;
    expect(despues).toBeGreaterThanOrEqual(antes);
    expect(despues).toBeGreaterThanOrEqual(0.9);
    expect(brain.metrics().loss!).toBeLessThan(2);
  });

  test('el historial de pérdida se recorta a 100', () => {
    const brain = new Brain(undefined, 1);
    const pet = makePet({ edadMinutos: 8 * 60 }, { hambre: 60 });
    for (let i = 0; i < 16; i++) brain.imitate(pet, 'alimentar');
    for (let i = 0; i < 150; i++) brain.train(32);
    expect(brain.lossHistory.length).toBe(100);
    expect(brain.trainCount).toBe(150);
  });

  test('decide cuenta fuentes y mide latencia cuando usa la red', () => {
    const brain = new Brain(undefined, 1);
    const pet = makePet({ edadMinutos: 8 * 60, epsilon: 0 }, { hambre: 30 });
    // Fuerza una decisión de red (sin instinto por hambre baja).
    brain.decide(pet);
    brain.decide(pet);
    const m = brain.metrics();
    expect(m.counts.red).toBe(2);
    expect(m.counts.instinto).toBe(0);
    expect(m.latencyLastMs).not.toBeNull();
    expect(m.latencyAvgMs).not.toBeNull();
  });

  test('decide cuenta instinto cuando hay emergencia', () => {
    const brain = new Brain(undefined, 1);
    const pet = makePet({ edadMinutos: 8 * 60, epsilon: 0 }, { hambre: 95 });
    brain.decide(pet);
    const m = brain.metrics();
    expect(m.counts.instinto).toBe(1);
    expect(m.counts.red).toBe(0);
  });

  test('serialize persiste los nuevos campos', () => {
    const brain = new Brain(undefined, 1);
    const pet = makePet({ edadMinutos: 8 * 60, epsilon: 0 }, { hambre: 30 });
    brain.decide(pet);
    const restored = new Brain(JSON.parse(JSON.stringify(brain.serialize())));
    expect(restored.decisionCounts).toEqual(brain.decisionCounts);
    expect(restored.lossHistory).toEqual(brain.lossHistory);
  });
});
