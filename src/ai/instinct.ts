import type { Pet, PetAction } from '../types';

export function checkInstinct(pet: Pet): PetAction | null {
  const s = pet.stats;
  if (s.energia < 10) return 'dormir';
  if (s.hambre > 90) return 'comer';
  if (s.sed > 90) return 'beber';
  if (s.salud < 15) return 'buscar_dueno';
  return null;
}
