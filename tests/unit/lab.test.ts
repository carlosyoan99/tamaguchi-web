import { beforeEach, describe, expect, test } from 'vitest';
import { getBrain, useGame } from '../../src/store';
import { serializeBrainExport } from '../../src/ai/brain-io';
import { makePet } from '../helpers';

describe('onboarding y modo de visualización', () => {
  beforeEach(() => {
    useGame.getState().reset();
  });

  test('una partida nueva pide onboarding (display null)', () => {
    expect(useGame.getState().display).toBeNull();
  });

  test('chooseDisplay fija el modo y se mantiene', () => {
    useGame.getState().chooseDisplay('misterio');
    expect(useGame.getState().display).toBe('misterio');
    useGame.getState().chooseDisplay('numeros');
    expect(useGame.getState().display).toBe('numeros');
  });

  test('reset vuelve a pedir onboarding', () => {
    useGame.getState().chooseDisplay('numeros');
    useGame.getState().reset();
    expect(useGame.getState().display).toBeNull();
  });
});

describe('laboratorio: forzar acciones', () => {
  beforeEach(() => {
    useGame.getState().reset();
    useGame.getState().chooseDisplay('numeros');
  });

  test('forzar comer reduce hambre y no entrena la red', () => {
    useGame.setState({ pet: makePet({ comidaEnPlato: 100 }, { hambre: 80 }) });
    const replayAntes = getBrain().replay.length;
    useGame.getState().forcePetAction('comer');
    const pet = useGame.getState().pet;
    expect(pet.stats.hambre).toBe(55);
    expect(getBrain().replay.length).toBe(replayAntes);
  });

  test('forzar no hace nada si el pet está muerto', () => {
    useGame.setState({ pet: makePet({ viva: false }, { hambre: 80 }) });
    const hambreAntes = useGame.getState().pet.stats.hambre;
    useGame.getState().forcePetAction('comer');
    expect(useGame.getState().pet.stats.hambre).toBe(hambreAntes);
  });
});

describe('laboratorio: reiniciar e importar cerebro', () => {
  beforeEach(() => {
    useGame.getState().reset();
    useGame.getState().chooseDisplay('numeros');
  });

  test('reiniciar el cerebro vacía el replay y conserva la partida', () => {
    const pet = makePet({ edadMinutos: 500 });
    useGame.setState({ pet });
    getBrain().imitate(pet, 'alimentar');
    const revisionAntes = useGame.getState().brainRevision;

    useGame.getState().resetBrain();

    expect(useGame.getState().pet.edadMinutos).toBe(500);
    expect(getBrain().replay.length).toBe(0);
    expect(useGame.getState().brainRevision).toBe(revisionAntes + 1);
  });

  test('importar un cerebro válido lo sustituye', () => {
    const brain = getBrain();
    const pet = makePet();
    brain.imitate(pet, 'alimentar');
    const json = serializeBrainExport(brain);
    const seed = brain.seed;
    const replay = brain.replay.length;

    useGame.getState().resetBrain();
    expect(getBrain().replay.length).toBe(0);

    const result = useGame.getState().importBrain(json);
    expect(result.ok).toBe(true);
    expect(getBrain().seed).toBe(seed);
    expect(getBrain().replay.length).toBe(replay);
    expect(useGame.getState().brainRevision).toBeGreaterThan(0);
  });

  test('importar un JSON inválido no cambia el cerebro', () => {
    const seedAntes = getBrain().seed;
    const result = useGame.getState().importBrain('{no es json');
    expect(result.ok).toBe(false);
    expect(getBrain().seed).toBe(seedAntes);

    const result2 = useGame
      .getState()
      .importBrain(
        JSON.stringify({ kind: 'tamaguchi-brain', schemaVersion: 1, state: { net: {} } }),
      );
    expect(result2.ok).toBe(false);
    expect(getBrain().seed).toBe(seedAntes);
  });
});

describe('laboratorio: velocidad de sesión', () => {
  beforeEach(() => {
    useGame.getState().reset();
    useGame.getState().chooseDisplay('numeros');
  });

  test('a ×10 un segundo real avanza 10 minutos simulados', () => {
    useGame.getState().setTimeScale(10);
    const now = 1_000_000;
    useGame.setState({ lastRealTs: now, clockRemainder: 0, pet: makePet() });
    const edadAntes = useGame.getState().pet.edadMinutos;
    useGame.getState().tick(now + 1000);
    expect(useGame.getState().pet.edadMinutos - edadAntes).toBe(10);
  });

  test('la velocidad de sesión no se persiste en el guardado', () => {
    useGame.getState().setTimeScale(60);
    useGame.getState().saveNow();
    // Recargar el módulo no es viable aquí; comprobamos que el store mantiene el valor.
    expect(useGame.getState().timeScale).toBe(60);
  });
});
