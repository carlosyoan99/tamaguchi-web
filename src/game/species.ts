import { createPet } from './state';
import type { Pet, PetType } from '../types';

export interface SpeciesInfo {
  tipo: PetType;
  nombreBase: string;
  statsBase: Partial<Pet['stats']>;
}

export const SPECIES: SpeciesInfo[] = [
  { tipo: 'perro', nombreBase: 'Blob', statsBase: { felicidad: 70 } },
  { tipo: 'gato', nombreBase: 'Mishi', statsBase: { felicidad: 60, energia: 90 } },
];

export function speciesInfo(tipo: PetType): SpeciesInfo {
  return SPECIES.find((s) => s.tipo === tipo) ?? SPECIES[0];
}

export function createPetByType(nombre: string | undefined, tipo: PetType): Pet {
  const info = speciesInfo(tipo);
  const pet = createPet(nombre ?? info.nombreBase, tipo);
  pet.stats = { ...pet.stats, ...info.statsBase };
  return pet;
}

export const createPetOfType = createPetByType;
