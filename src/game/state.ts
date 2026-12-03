import type { Pet } from '../types';

export function createPet(nombre = 'Blob'): Pet {
  return {
    nombre,
    stats: { hambre: 30, sed: 20, energia: 80, higiene: 90, felicidad: 70, salud: 100 },
    edadMinutos: 0,
    stage: 'bebe',
    viva: true,
    comidaEnPlato: 100,
    aguaEnPlato: 100,
    jugueteDisponible: true,
    ultimaAccion: 'none',
    durmiendo: false,
    pideAtencion: false,
    minSaludCritica: 0,
    muerte: null,
    epsilon: 0.3,
  };
}

/** Copia profunda de lo mutable: el motor simula sobre una copia. */
export function clonePet(pet: Pet): Pet {
  return { ...pet, stats: { ...pet.stats } };
}
