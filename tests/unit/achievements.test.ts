import { describe, expect, test } from 'vitest';
import { evaluateAchievements, ACHIEVEMENTS } from '../../src/game/achievements';
import { makePet } from '../helpers';

describe('logros: positivo y negativo', () => {
  test('desbloquea logro de monedas cuando se alcanza umbral', () => {
    const pet = makePet();
    const nuevos = evaluateAchievements({ pet, monedas: 10, inventario: [], decoracion: [] }, []);
    expect(nuevos).toContain('monedas_10');
  });

  test('no desbloquea si ya estaba desbloqueado', () => {
    const pet = makePet();
    const nuevos = evaluateAchievements({ pet, monedas: 10, inventario: [], decoracion: [] }, ['monedas_10']);
    expect(nuevos).not.toContain('monedas_10');
  });

  test('no desbloquea con monedas insuficientes', () => {
    const pet = makePet();
    const nuevos = evaluateAchievements({ pet, monedas: 5, inventario: [], decoracion: [] }, []);
    expect(nuevos).not.toContain('monedas_10');
  });

  test('desbloquea primer día tras 1440 min', () => {
    const pet = makePet({ edadMinutos: 1440 });
    const nuevos = evaluateAchievements({ pet, monedas: 0, inventario: [], decoracion: [] }, []);
    expect(nuevos).toContain('edad_1');
  });

  test('hay al menos 12 logros declarados', () => {
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(12);
  });

  test('logro de compra requiere inventario no vacío', () => {
    const pet = makePet();
    const sinCompra = evaluateAchievements({ pet, monedas: 0, inventario: [], decoracion: [] }, []);
    expect(sinCompra).not.toContain('primera_compra');
    const conCompra = evaluateAchievements({ pet, monedas: 0, inventario: [{ id: 'snack', durabilidad: 1 }], decoracion: [] }, []);
    expect(conCompra).toContain('primera_compra');
  });
});
