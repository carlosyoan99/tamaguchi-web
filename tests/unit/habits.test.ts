import { describe, expect, test } from 'vitest';
import { Brain } from '../../src/ai/brain';
import { makePet } from '../helpers';

describe('hábitos aprendidos (lo que he aprendido)', () => {
  test('un contexto repetido genera un hábito con hits y confianza', () => {
    const brain = new Brain(undefined, 3);
    const pet = makePet(
      { edadMinutos: 8 * 60 },
      { hambre: 20, energia: 80, higiene: 80, felicidad: 80 },
    );
    brain.imitate(pet, 'alimentar');
    brain.imitate(pet, 'alimentar');

    const habits = brain.habits();
    expect(habits).toHaveLength(1);
    expect(habits[0].accion).toBe('comer');
    expect(habits[0].hits).toBe(2);
    expect(habits[0].total).toBe(2);
    expect(habits[0].confidence).toBe(1);
    expect(habits[0].label).toContain('08–12');
    expect(habits[0].label).toContain('hambre baja');
    expect(habits[0].label).toContain('energía alta');
  });

  test('acciones distintas en el mismo contexto bajan la confianza', () => {
    const brain = new Brain(undefined, 3);
    const pet = makePet(
      { edadMinutos: 8 * 60 },
      { hambre: 20, energia: 80, higiene: 80, felicidad: 80 },
    );
    brain.imitate(pet, 'alimentar');
    brain.imitate(pet, 'alimentar');
    brain.imitate(pet, 'jugar_con');

    const habits = brain.habits();
    expect(habits).toHaveLength(1);
    expect(habits[0].accion).toBe('comer');
    expect(habits[0].hits).toBe(2);
    expect(habits[0].total).toBe(3);
    expect(habits[0].confidence).toBeCloseTo(2 / 3);
  });

  test('franjas horarias distintas son contextos separados', () => {
    const brain = new Brain(undefined, 3);
    const petManana = makePet(
      { edadMinutos: 8 * 60 },
      { hambre: 20, energia: 80, higiene: 80, felicidad: 80 },
    );
    const petNoche = makePet(
      { edadMinutos: 20 * 60 },
      { hambre: 20, energia: 80, higiene: 80, felicidad: 80 },
    );
    brain.imitate(petManana, 'alimentar');
    brain.imitate(petManana, 'alimentar');
    brain.imitate(petNoche, 'jugar_con');
    brain.imitate(petNoche, 'jugar_con');

    const habits = brain.habits();
    expect(habits).toHaveLength(2);
    expect(habits.map((h) => h.accion)).toContain('comer');
    expect(habits.map((h) => h.accion)).toContain('jugar');
  });

  test('contextos con una sola observación no se listan', () => {
    const brain = new Brain(undefined, 3);
    const pet = makePet(
      { edadMinutos: 8 * 60 },
      { hambre: 20, energia: 80, higiene: 80, felicidad: 80 },
    );
    brain.imitate(pet, 'alimentar');
    expect(brain.habits()).toHaveLength(0);
  });

  test('sin replay no hay hábitos', () => {
    const brain = new Brain(undefined, 3);
    expect(brain.habits()).toEqual([]);
  });
});
