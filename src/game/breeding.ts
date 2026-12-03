import { createPetByType } from './species';
import { inheritBrain, inheritTraits, clampHerencia } from './genetics';
import type { Pet, PetType } from '../types';
import type { BrainState } from '../ai/brain';

export interface BreedResult {
  pet: Pet;
  brain: BrainState;
  padres: string[];
}

export function breedPets(
  parentA: Pet,
  parentB: Pet,
  brainA: BrainState,
  brainB: BrainState,
  herencia: number = 50,
  seed: number = Math.floor(Math.random() * 1e9),
): BreedResult {
  const pct = clampHerencia(herencia);
  const tipo: PetType = Math.random() < 0.5 ? parentA.tipo : parentB.tipo;
  const nombre = `Cría de ${parentA.nombre} y ${parentB.nombre}`;
  const pet = createPetByType(nombre, tipo);
  pet.padres = [parentA.nombre, parentB.nombre];
  pet.rasgos = inheritTraits([parentA.rasgos ?? [], parentB.rasgos ?? []], 0.15, seed);
  pet.herencia = pct;
  const brain = inheritBrain(brainA, brainB, pct, seed);
  return { pet, brain, padres: [parentA.nombre, parentB.nombre] };
}

export function canBreed(pets: Pet[]): boolean {
  return pets.length >= 2 && pets.every((p) => p.viva);
}
