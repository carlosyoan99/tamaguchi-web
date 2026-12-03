import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { Brain } from '../../src/ai/brain';
import {
  createDefaultSave,
  migrate,
  parseSave,
  SaveManager,
  SaveScheduler,
  SCHEMA_VERSION,
  type StorageBackend,
} from '../../src/storage/save';
import { makePet } from '../helpers';

function countingBackend() {
  const data = new Map<string, string>();
  const counter = { writes: 0 };
  const backend: StorageBackend = {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      counter.writes += 1;
      data.set(k, v);
    },
    removeItem: (k) => void data.delete(k),
  };
  return { backend, counter };
}

describe('frecuencia de guardado (F-11)', () => {
  test('en reposo se escribe como mucho 7 veces por minuto', () => {
    const { backend, counter } = countingBackend();
    const manager = new SaveManager(backend);
    const scheduler = new SaveScheduler(manager, 10_000);
    const save = createDefaultSave(0);

    for (let segundo = 1; segundo <= 60; segundo++) {
      scheduler.maybeSave(() => save, segundo * 1000);
    }

    expect(counter.writes).toBeLessThanOrEqual(7);
    expect(counter.writes).toBe(6);
  });

  test('una acción del dueño fuerza el guardado', () => {
    const { backend, counter } = countingBackend();
    const scheduler = new SaveScheduler(new SaveManager(backend), 10_000);
    const save = createDefaultSave(0);

    scheduler.maybeSave(() => save, 1000);
    scheduler.maybeSave(() => save, 2000);
    expect(counter.writes).toBe(1);

    scheduler.maybeSave(() => save, 2000, true);
    expect(counter.writes).toBe(2);
  });
});

describe('replay persistido (F-12)', () => {
  test('el replay y los pesos sobreviven a una recarga', () => {
    const brain = new Brain(undefined, 77);
    const pet = makePet();
    brain.imitate(pet, 'alimentar');
    brain.imitate(pet, 'jugar_con');
    brain.imitate(pet, 'limpiar');

    const restored = new Brain(JSON.parse(JSON.stringify(brain.serialize())), 1);

    expect(restored.replay).toHaveLength(3);
    expect(restored.replay[0].actionIdx).toBe(brain.replay[0].actionIdx);
    expect(restored.serialize().net.w2).toEqual(brain.serialize().net.w2);
    expect(restored.seed).toBe(77);
  });

  test('el replay se recorta a 500 experiencias', () => {
    const brain = new Brain(undefined, 5);
    const pet = makePet();
    for (let i = 0; i < 620; i++) brain.imitate(pet, 'alimentar');
    expect(brain.replay.length).toBe(500);
  });
});

describe('migración de guardados (F-13)', () => {
  test('un save real de v0.1 carga sin excepción y conserva la partida', () => {
    const raw = readFileSync(new URL('../fixtures/save-v0.1.json', import.meta.url), 'utf8');
    const { save, warnings } = parseSave(raw, 1_800_000_000_000);

    expect(save.schemaVersion).toBe(SCHEMA_VERSION);
    expect(save.pet.nombre).toBe('Blob');
    expect(save.pet.stats.hambre).toBe(64);
    expect(save.pet.comidaEnPlato).toBe(35);
    expect(save.monedas).toBe(12);
    expect(save.brain.net.inputSize).toBe(16);
    expect(warnings.length).toBeGreaterThan(0);
  });

  test('un v0.1 con envoltorio de zustand se desempaqueta', () => {
    const { save } = migrate({ version: 0, state: { pet: makePet(), brain: {} } });
    expect(save.pet.nombre).toBe('Blob');
  });

  test('un JSON corrupto no lanza y crea una partida nueva', () => {
    const { save, warnings } = parseSave('{no es json', 1000);
    expect(save.schemaVersion).toBe(SCHEMA_VERSION);
    expect(save.pet.viva).toBe(true);
    expect(warnings[0]).toMatch(/corrupto/i);
  });

  test('una versión futura desconocida no rompe la carga', () => {
    const { save, warnings } = parseSave(JSON.stringify({ schemaVersion: 99 }), 1000);
    expect(save.schemaVersion).toBe(SCHEMA_VERSION);
    expect(warnings.length).toBe(1);
  });

  test('los stats imposibles se recortan a [0, 100]', () => {
    const { save } = migrate({
      schemaVersion: 1,
      pet: { stats: { hambre: 900, sed: -4, energia: 50, higiene: 50, felicidad: 50, salud: 50 } },
    });
    expect(save.pet.stats.hambre).toBe(100);
    expect(save.pet.stats.sed).toBe(0);
  });

  test('un save v0.1.1 (schemaVersion 1) migra a v2 y conserva el cerebro', () => {
    const base = createDefaultSave(123);
    const v1 = {
      ...base,
      schemaVersion: 1,
      settings: { speed: base.settings.speed, debug: base.settings.debug },
    };
    const { save } = migrate(v1);
    expect(save.schemaVersion).toBe(SCHEMA_VERSION);
    expect(save.settings.display).toBe('numeros');
    expect(save.brain.net.w1).toEqual(base.brain.net.w1);
  });

  test('una partida nueva pide onboarding (display null)', () => {
    expect(createDefaultSave(0).settings.display).toBeNull();
  });
});
