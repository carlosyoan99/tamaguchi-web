import type { Pet } from '../types';

export const MIN_BOND = -100;
export const MAX_BOND = 100;

export function clampBond(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(MIN_BOND, Math.min(MAX_BOND, Math.round(value)));
}

/** Interacción positiva: jugar juntas. */
export function playTogether(a: Pet, b: Pet, delta = 3): number {
  const nuevo = clampBond((a.vinculo + b.vinculo) / 2 + delta);
  a.vinculo = nuevo;
  b.vinculo = nuevo;
  return nuevo;
}

/** Interacción negativa: pelea por escasez. */
export function fight(a: Pet, b: Pet, delta = -5): number {
  const nuevo = clampBond((a.vinculo + b.vinculo) / 2 + delta);
  a.vinculo = nuevo;
  b.vinculo = nuevo;
  return nuevo;
}

/** Cuidar a la otra mascota. */
export function careFor(a: Pet, b: Pet, delta = 2): number {
  return playTogether(a, b, delta);
}

/** ¿Cooperación? */
export function cooperates(pet: Pet): boolean {
  return pet.vinculo >= 30;
}

/** ¿Competencia? */
export function competes(pet: Pet): boolean {
  return pet.vinculo <= -30;
}

/** Actualiza cercanía (otroPetCerca) para el vector de entrada. */
export function updateProximity(pets: Pet[]): void {
  if (pets.length < 2) {
    for (const p of pets) p.otroPetCerca = false;
    return;
  }
  for (const p of pets) p.otroPetCerca = true;
}
