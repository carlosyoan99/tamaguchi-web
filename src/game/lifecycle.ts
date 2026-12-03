import type { Pet } from '../types';

export function getStage(edadMinutos: number): Pet['stage'] {
  const dias = edadMinutos / 1440;
  if (dias < 5) return 'bebe';
  if (dias < 15) return 'joven';
  if (dias < 40) return 'adulto';
  if (dias < 55) return 'anciano';
  return 'muerto';
}

export function checkDeath(pet: Pet) {
  if (pet.stats.salud <= 0) return true;
  if (pet.edadMinutos / 1440 >= 55 && pet.stats.salud < 20) return true;
  return false;
}
