import { describe, expect, test } from 'vitest';
import { Brain } from '../../src/ai/brain';
import { parseBrainExport, serializeBrainExport, toBrainExport } from '../../src/ai/brain-io';
import { makePet } from '../helpers';

describe('export/import del cerebro (laboratorio)', () => {
  function brainEntrenado() {
    const brain = new Brain(undefined, 42);
    const pet = makePet({ edadMinutos: 8 * 60 }, { hambre: 50 });
    for (let i = 0; i < 10; i++) brain.imitate(pet, 'alimentar');
    brain.train(16);
    return brain;
  }

  test('exportar e importar preserva pesos, replay, semilla y contadores', () => {
    const brain = brainEntrenado();
    const json = serializeBrainExport(brain);
    const parsed = JSON.parse(json);

    expect(parsed.kind).toBe('tamaguchi-brain');
    expect(parsed.schemaVersion).toBe(1);
    expect(typeof parsed.createdAt).toBe('string');

    const result = parseBrainExport(parsed);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const restored = new Brain(result.state, result.state.seed);
    expect(restored.seed).toBe(brain.seed);
    expect(restored.replay.length).toBe(brain.replay.length);
    expect(restored.serialize().net.w1).toEqual(brain.serialize().net.w1);
    expect(restored.serialize().net.w3).toEqual(brain.serialize().net.w3);
    expect(restored.decisionCounts).toEqual(brain.decisionCounts);
  });

  test('acepta un cerebro serializado suelto (formato del guardado)', () => {
    const brain = new Brain(undefined, 9);
    const result = parseBrainExport(brain.serialize());
    expect(result.ok).toBe(true);
  });

  test('rechaza una topología incompatible', () => {
    const brain = new Brain(undefined, 9);
    const exportado = JSON.parse(serializeBrainExport(brain));
    exportado.state.net.inputSize = 14;
    const result = parseBrainExport(exportado);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toMatch(/Topología/i);
  });

  test('rechaza pesos con NaN', () => {
    const brain = new Brain(undefined, 9);
    const exportado = JSON.parse(serializeBrainExport(brain));
    exportado.state.net.w1[0][0] = NaN;
    const result = parseBrainExport(exportado);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toMatch(/pesos/i);
  });

  test('rechaza una experiencia con acción fuera de rango', () => {
    const brain = new Brain(undefined, 9);
    const pet = makePet();
    brain.imitate(pet, 'alimentar');
    const exportado = JSON.parse(serializeBrainExport(brain));
    exportado.state.replay[0].actionIdx = 9;
    const result = parseBrainExport(exportado);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toMatch(/acción/i);
  });

  test('rechaza un replay demasiado grande', () => {
    const brain = new Brain(undefined, 9);
    const exportado = JSON.parse(serializeBrainExport(brain));
    exportado.state.replay = new Array(501).fill(
      exportado.state.replay[0] ?? {
        state: new Array(16).fill(0),
        actionIdx: 0,
        weight: 1,
      },
    );
    const result = parseBrainExport(exportado);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toMatch(/Replay/i);
  });

  test('rechaza una versión de cerebro no soportada', () => {
    const result = parseBrainExport({ kind: 'tamaguchi-brain', schemaVersion: 2, state: {} });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toMatch(/soportada/i);
  });

  test('rechaza un archivo que no es un cerebro', () => {
    expect(parseBrainExport({ foo: 1 }).ok).toBe(false);
    expect(parseBrainExport(null).ok).toBe(false);
  });

  test('toBrainExport incluye la topología y el kind', () => {
    const brain = new Brain(undefined, 7);
    const exported = toBrainExport(brain);
    expect(exported.kind).toBe('tamaguchi-brain');
    expect(exported.state.net.inputSize).toBe(16);
  });
});
