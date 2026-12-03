import { describe, expect, test } from 'vitest';
import { checkInstinct } from '../../src/ai/instinct';
import { mulberry32 } from '../../src/ai/rng';
import { simulate, type SimulationAgent } from '../../src/game/engine';
import { applyOwnerAction } from '../../src/actions/owner';
import { makePet } from '../helpers';

const NullAgent: SimulationAgent = {
  trainCount: 0,
  decide: () => 'deambular',
  afterStep: () => {},
};

describe('popó', () => {
  test('se acumula con el tiempo', () => {
    const pet = makePet();
    simulate(pet, NullAgent, 100, { rng: mulberry32(1) });
    expect(pet.popo).toBeGreaterThan(0);
  });

  test('limpiar deja el popó a cero', () => {
    const pet = makePet({ popo: 60 });
    applyOwnerAction(pet, 'limpiar');
    expect(pet.popo).toBe(0);
  });
});

describe('llamadas de cuidado', () => {
  test('se genera una llamada cuando el hambre es alta', () => {
    const pet = makePet({}, { hambre: 80 });
    simulate(pet, NullAgent, 1, { rng: mulberry32(2) });
    expect(pet.llamadaActiva?.tipo).toBe('hambre');
  });

  test('expira a los 15 minutos y cuenta care mistake', () => {
    const pet = makePet({}, { hambre: 80 });
    simulate(pet, NullAgent, 1, { rng: mulberry32(3) });
    expect(pet.llamadaActiva).not.toBeNull();
    const antes = pet.careMistakes;
    simulate(pet, NullAgent, 15, { rng: mulberry32(4) });
    expect(pet.llamadaActiva).toBeNull();
    expect(pet.careMistakes).toBe(antes + 1);
  });

  test('responder_llamada cierra la llamada', () => {
    const pet = makePet({}, { hambre: 80 });
    simulate(pet, NullAgent, 1, { rng: mulberry32(5) });
    const res = applyOwnerAction(pet, 'responder_llamada');
    expect(res.ok).toBe(true);
    expect(pet.llamadaActiva).toBeNull();
  });

  test('responder sin llamada activa falla', () => {
    const pet = makePet();
    const res = applyOwnerAction(pet, 'responder_llamada');
    expect(res.ok).toBe(false);
    expect(res.reason).toBe('sin_llamada');
  });
});

describe('diario', () => {
  test('las plantillas no contienen horas ni números', () => {
    const pet = makePet({}, { hambre: 80 });
    simulate(pet, NullAgent, 1, { rng: mulberry32(6) });
    applyOwnerAction(pet, 'responder_llamada');
    for (const e of pet.diario) {
      expect(e.plantilla).toMatch(/^[a-z_]+$/);
      expect(e.plantilla).not.toMatch(/\d/);
      expect(e.plantilla).not.toMatch(/hora|minuto|segundo/i);
    }
  });
});

describe('mendigar', () => {
  test('con 3 care mistakes el instinto pide atención', () => {
    const pet = makePet({ careMistakes: 3 }, { hambre: 30, sed: 20, energia: 80, higiene: 90, felicidad: 70, salud: 100 });
    expect(checkInstinct(pet)).toBe('buscar_dueno');
  });
});

describe('enfermedad', () => {
  test('baja higiene y popó alto pueden enfermar', () => {
    const pet = makePet({ popo: 80 }, { higiene: 10 });
    // forzar probabilidad con rng que siempre devuelve 0
    simulate(pet, NullAgent, 1, { rng: () => 0 });
    expect(pet.enfermo).toBe(true);
  });
});
