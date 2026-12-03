import { describe, expect, test } from 'vitest';
import { Brain } from '../../src/ai/brain';
import { mulberry32 } from '../../src/ai/rng';
import { simulate } from '../../src/game/engine';
import { applyOwnerAction } from '../../src/actions/owner';
import { makePet } from '../helpers';
import type { Pet, PetAction } from '../../src/types';
import type { SimulationAgent } from '../../src/game/engine';

class DayAgent implements SimulationAgent {
  brain: Brain;
  constructor(brain: Brain) { this.brain = brain; }
  decide(pet: Pet): PetAction {
    pet.comidaEnPlato = 100;
    pet.aguaEnPlato = 100;
    return this.brain.decide(pet);
  }
  get trainCount(): number { return this.brain.trainCount; }
  afterStep(): void { this.brain.afterStep(); }
}

describe('test de hábito reproducible (C-0.3-01)', () => {
  test('≥ 80 de 100 semillas eligen comer a las 08:00 tras 10 días de rutina', () => {
    let exitos = 0;
    let vivos = 0;
    for (let seed = 0; seed < 100; seed++) {
      const pet = makePet();
      const brain = new Brain(undefined, seed);
      const agent = new DayAgent(brain);
      const rng = mulberry32(seed + 1);
      // 10 días: cada día alimentar a las 08:00.
      for (let d = 0; d < 10; d++) {
        // avanzar hasta las 08:00 (480 min) desde inicio del día
        const inicioDia = d * 1440;
        const objetivo = inicioDia + 8 * 60;
        const faltan = objetivo - pet.edadMinutos;
        if (faltan > 0) {
          simulate(pet, agent, faltan, { rng });
        }
        if (!pet.viva) break;
        const antes = { ...pet, stats: { ...pet.stats }, ultimaAccion: 'none' as Pet['ultimaAccion'] };
        applyOwnerAction(pet, 'alimentar');
        brain.imitate(antes, 'alimentar');
        // resto del día
        const resto = (d + 1) * 1440 - pet.edadMinutos;
        if (resto > 0) simulate(pet, agent, resto, { rng });
        if (!pet.viva) break;
      }
      if (!pet.viva) continue;
      vivos += 1;
      // Día 11 a las 08:00.
      pet.edadMinutos = 11 * 1440 + 8 * 60;
      pet.epsilon = 0;
      pet.stats.hambre = 60;
      pet.stats.sed = 20;
      pet.stats.energia = 80;
      pet.stats.higiene = 90;
      pet.stats.salud = 100;
      pet.stats.felicidad = 70;
      pet.ultimaAccion = 'none';
      pet.careMistakes = 0;
      pet.popo = 0;
      pet.enfermo = false;
      pet.pideAtencion = false;
      pet.llamadaActiva = null;
      const accion = brain.decide(pet);
      if (accion === 'comer') exitos += 1;
    }
    expect(exitos).toBeGreaterThanOrEqual(80);
  });
});