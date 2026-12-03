import { describe, expect, test } from 'vitest';
import { Brain, INPUT_SIZE } from '../../src/ai/brain';
import { makePet } from '../helpers';

describe('vector de entrada (F-10)', () => {
  test('tiene 16 entradas y todas están en [0, 1]', () => {
    const brain = new Brain(undefined, 1);
    const casos = [
      makePet(),
      makePet({ edadMinutos: 60 * 1440 }, { hambre: 100, sed: 0, energia: 0, higiene: 100 }),
      makePet({ ultimaAccion: 'comer', comidaEnPlato: 0, aguaEnPlato: 0 }, { hambre: 0 }),
      makePet({ edadMinutos: 1439, jugueteDisponible: false }),
    ];

    for (const pet of casos) {
      const vector = brain.encode(pet);
      expect(vector).toHaveLength(INPUT_SIZE);
      expect(vector).toHaveLength(16);
      for (const valor of vector) {
        expect(Number.isFinite(valor)).toBe(true);
        expect(valor).toBeGreaterThanOrEqual(0);
        expect(valor).toBeLessThanOrEqual(1);
      }
    }
  });

  test('la hora se codifica con sin/cos y no con la edad', () => {
    const brain = new Brain(undefined, 1);
    const manana = brain.encode(makePet({ edadMinutos: 6 * 60 }));
    const tarde = brain.encode(makePet({ edadMinutos: 6 * 60 + 12 * 60 }));
    expect(manana[6]).not.toBeCloseTo(tarde[6], 3);
    // Misma hora del día en días distintos → misma codificación horaria.
    const otroDia = brain.encode(makePet({ edadMinutos: 6 * 60 + 1440 }));
    expect(otroDia[6]).toBeCloseTo(manana[6], 10);
    expect(otroDia[7]).toBeCloseTo(manana[7], 10);
  });

  test('la red acepta el vector y devuelve una distribución de probabilidad', () => {
    const brain = new Brain(undefined, 1);
    const { probs } = brain.net.forward(brain.encode(makePet()));
    expect(probs).toHaveLength(7);
    const suma = probs.reduce((a, b) => a + b, 0);
    expect(suma).toBeCloseTo(1, 6);
  });
});
