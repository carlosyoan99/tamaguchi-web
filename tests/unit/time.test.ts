import { describe, expect, test } from 'vitest';
import { advanceTime, type Clock } from '../../src/game/time';

describe('advanceTime (F-01)', () => {
  test('10 min reales sin ticks producen 10 min × velocidad simulados', () => {
    const clock: Clock = { lastRealTs: 1_000_000, remainder: 0 };
    const avance = advanceTime(clock, clock.lastRealTs + 10 * 60 * 1000, 1);
    expect(avance.simMinutes).toBe(600);

    const rapido = advanceTime(clock, clock.lastRealTs + 10 * 60 * 1000, 3);
    expect(rapido.simMinutes).toBe(1800);
  });

  test('el resto fraccionario se acumula sin perder tiempo', () => {
    let clock: Clock = { lastRealTs: 0, remainder: 0 };
    let total = 0;
    for (let i = 0; i < 4; i++) {
      const avance = advanceTime(clock, clock.lastRealTs + 1500, 1);
      total += avance.simMinutes;
      clock = { lastRealTs: avance.lastRealTs, remainder: avance.remainder };
    }
    // 4 × 1,5 s = 6 s reales = 6 minutos simulados.
    expect(total).toBe(6);
  });

  test('un reloj que retrocede no produce tiempo negativo', () => {
    const avance = advanceTime({ lastRealTs: 10_000, remainder: 0 }, 5_000, 1);
    expect(avance.simMinutes).toBe(0);
    expect(avance.remainder).toBe(0);
  });
});
