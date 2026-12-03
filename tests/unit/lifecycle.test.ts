import { describe, expect, test } from 'vitest';
import { mulberry32 } from '../../src/ai/rng';
import { simulate, type SimulationAgent } from '../../src/game/engine';
import { checkDeath, epsilonForAge, getStage, naturalDeathRoll } from '../../src/game/lifecycle';
import { applyDecay, decayMultiplier } from '../../src/game/stats';
import { makePet } from '../helpers';

const NullAgent: SimulationAgent = {
  trainCount: 0,
  decide: () => 'deambular',
  afterStep: () => {},
};

describe('etapas', () => {
  test('los límites de etapa son los del diseño', () => {
    expect(getStage(0)).toBe('bebe');
    expect(getStage(5 * 1440)).toBe('joven');
    expect(getStage(15 * 1440)).toBe('adulto');
    expect(getStage(40 * 1440)).toBe('anciano');
    expect(getStage(59 * 1440)).toBe('anciano');
  });
});

describe('muerte por negligencia (F-07)', () => {
  test('719 minutos con salud crítica sigue vivo; 720 muere', () => {
    const pet = makePet({}, { salud: 9, higiene: 0, hambre: 100 });
    const rng = mulberry32(3);

    simulate(pet, NullAgent, 719, { rng });
    expect(pet.viva).toBe(true);
    expect(pet.minSaludCritica).toBe(719);

    simulate(pet, NullAgent, 1, { rng });
    expect(pet.viva).toBe(false);
    expect(pet.muerte).toBe('negligencia');
  });

  test('recuperar la salud reinicia el contador', () => {
    const pet = makePet({ minSaludCritica: 719 }, { salud: 90 });
    expect(checkDeath(pet)).toBeNull();
  });

  test('la protección offline no mata por negligencia', () => {
    const pet = makePet({}, { salud: 9, higiene: 0, hambre: 100 });
    simulate(pet, NullAgent, 1440, { rng: mulberry32(4), offlineProtection: true });
    expect(pet.viva).toBe(true);
    expect(pet.stats.salud).toBeGreaterThanOrEqual(12);
    expect(pet.minSaludCritica).toBeLessThan(720);
  });
});

describe('muerte natural', () => {
  test('a los 60 días es segura y antes de los 55 no existe', () => {
    expect(naturalDeathRoll(54, () => 0)).toBe(false);
    expect(naturalDeathRoll(60, () => 0.999)).toBe(true);
  });

  test('el riesgo crece día a día', () => {
    // Día 55: 1/6 de riesgo; día 59: 5/6. Con el mismo dado, 0.5.
    expect(naturalDeathRoll(55, () => 0.5)).toBe(false);
    expect(naturalDeathRoll(59, () => 0.5)).toBe(true);
  });

  test('a los 60 días muere por edad en la simulación', () => {
    const pet = makePet({ edadMinutos: 60 * 1440 - 1 });
    simulate(pet, NullAgent, 1, { rng: mulberry32(9) });
    expect(pet.viva).toBe(false);
    expect(pet.muerte).toBe('edad');
  });
});

describe('decaimiento por etapa (F-08)', () => {
  test('el anciano decae el doble que el adulto', () => {
    expect(decayMultiplier('anciano')).toBe(2);
    expect(decayMultiplier('adulto')).toBe(1);

    const adulto = makePet({ stage: 'adulto' }, { hambre: 30 });
    const anciano = makePet({ stage: 'anciano' }, { hambre: 30 });
    applyDecay(adulto, 60);
    applyDecay(anciano, 60);

    const deltaAdulto = adulto.stats.hambre - 30;
    const deltaAnciano = anciano.stats.hambre - 30;
    expect(deltaAnciano).toBeCloseTo(deltaAdulto * 2, 5);
  });

  test('ε baja de 0.3 a 0.05 de forma monótona', () => {
    expect(epsilonForAge(0)).toBeCloseTo(0.3, 6);
    expect(epsilonForAge(30 * 1440)).toBeCloseTo(0.05, 6);
    let anterior = epsilonForAge(0);
    for (let dia = 1; dia <= 40; dia++) {
      const actual = epsilonForAge(dia * 1440);
      expect(actual).toBeLessThanOrEqual(anterior);
      anterior = actual;
    }
    expect(anterior).toBeCloseTo(0.05, 6);
  });
});
