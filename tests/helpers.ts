import { checkInstinct } from '../src/ai/instinct';
import type { SimulationAgent } from '../src/game/engine';
import { createPet } from '../src/game/state';
import type { Pet, PetAction } from '../src/types';

export function makePet(overrides: Partial<Pet> = {}, stats: Partial<Pet['stats']> = {}): Pet {
  const base = createPet();
  return { ...base, ...overrides, stats: { ...base.stats, ...stats } };
}

/** Agente que solo obedece al instinto; sirve para aislar la seguridad del pet. */
export class InstinctAgent implements SimulationAgent {
  trainCount = 0;
  decide(pet: Pet): PetAction {
    return checkInstinct(pet) ?? 'deambular';
  }
  afterStep(): void {}
}

/** Envuelve un agente reponiendo comida y agua: simula un dueño que abastece. */
export class CaredAgent implements SimulationAgent {
  private inner: SimulationAgent;

  constructor(inner: SimulationAgent) {
    this.inner = inner;
  }

  get trainCount(): number {
    return this.inner.trainCount;
  }

  decide(pet: Pet): PetAction {
    pet.comidaEnPlato = 100;
    pet.aguaEnPlato = 100;
    return this.inner.decide(pet);
  }

  reward(prev: Pet, action: PetAction, effective: boolean): void {
    this.inner.reward?.(prev, action, effective);
  }

  afterStep(): void {
    this.inner.afterStep();
  }
}
