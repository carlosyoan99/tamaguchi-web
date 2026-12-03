import type { Pet, PetAction } from '../types';

/**
 * Reglas duras que se evalúan antes que la red. Mientras haya recursos en el
 * hábitat, garantizan que la mascota cubre sus necesidades críticas y no muere
 * por una decisión mala de la red (F-09, F-15 del plan).
 */
export function checkInstinct(pet: Pet): PetAction | null {
  if (!pet.viva) return null;
  const s = pet.stats;

  if (s.energia < 10) return 'dormir';
  if (s.hambre > 90) return pet.comidaEnPlato >= 10 ? 'comer' : 'buscar_dueno';
  if (s.sed > 90) return pet.aguaEnPlato >= 10 ? 'beber' : 'buscar_dueno';
  if (s.salud < 15) return 'buscar_dueno';
  // La higiene es el otro stat que degrada la salud, así que también es instinto.
  if (s.higiene < 15) return 'limpiarse';
  if (pet.popo > 80) return 'limpiarse';
  if (pet.enfermo) return 'buscar_dueno';
  if (pet.careMistakes >= 3 && !pet.durmiendo) return 'buscar_dueno';
  return null;
}
