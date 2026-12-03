import type { Pet, PetAction } from '../types';

export const COMIDA_POR_COMER = 10;
export const AGUA_POR_BEBER = 10;
export const ENERGIA_MINIMA_PARA_JUGAR = 20;

/**
 * Aplica una acción autónoma del pet. Devuelve `true` si la acción tuvo efecto
 * real (se usará en v0.3 para la recompensa de la red).
 */
export function applyPetAction(pet: Pet, action: PetAction): boolean {
  pet.ultimaAccion = action;
  let efectiva = false;

  switch (action) {
    case 'comer':
      if (pet.comidaEnPlato >= COMIDA_POR_COMER) {
        pet.comidaEnPlato -= COMIDA_POR_COMER;
        pet.stats.hambre = Math.max(0, pet.stats.hambre - 25);
        pet.popo = Math.min(100, pet.popo + 2);
        efectiva = true;
      }
      break;
    case 'beber':
      if (pet.aguaEnPlato >= AGUA_POR_BEBER) {
        pet.aguaEnPlato -= AGUA_POR_BEBER;
        pet.stats.sed = Math.max(0, pet.stats.sed - 30);
        efectiva = true;
      }
      break;
    case 'dormir':
      pet.durmiendo = true;
      efectiva = true;
      break;
    case 'limpiarse':
      pet.stats.higiene = Math.min(100, pet.stats.higiene + 20);
      pet.popo = Math.max(0, pet.popo - 30);
      efectiva = true;
      break;
    case 'jugar':
      if (pet.stats.energia > ENERGIA_MINIMA_PARA_JUGAR) {
        pet.stats.felicidad = Math.min(100, pet.stats.felicidad + 8);
        pet.stats.energia -= 5;
        efectiva = true;
      }
      break;
    case 'deambular':
      // F-09: antes no tenía efecto.
      pet.stats.felicidad = Math.min(100, pet.stats.felicidad + 0.5);
      pet.stats.energia = Math.max(0, pet.stats.energia - 1);
      efectiva = true;
      break;
    case 'buscar_dueno':
      // F-09: activa la petición de atención (pista fuerte en v0.2).
      pet.pideAtencion = true;
      efectiva = true;
      break;
  }

  return efectiva;
}
