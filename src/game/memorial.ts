import type { Pet, MemorialEntry } from '../types';

export function createMemorialEntry(pet: Pet, monedas: number, now: number = Date.now()): MemorialEntry {
  return {
    nombre: pet.nombre,
    edadMinutos: pet.edadMinutos,
    muerte: pet.muerte,
    monedas,
    fecha: now,
  };
}

export function appendMemorial(memorial: MemorialEntry[] | undefined, entry: MemorialEntry): MemorialEntry[] {
  return [...(memorial ?? []), entry].slice(-20);
}

export const crearEntradaMemorial = createMemorialEntry;
export const anexarMemorial = appendMemorial;
