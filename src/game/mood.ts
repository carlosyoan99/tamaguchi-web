import type { Pet } from '../types';

export type Mood = 'idle' | 'feliz' | 'triste' | 'durmiendo' | 'enfermo' | 'muerto';

export function getMood(pet: Pet): Mood {
  if (!pet.viva) return 'muerto';
  // F-15: dormir es un estado explícito, no un umbral de energía.
  if (pet.durmiendo) return 'durmiendo';
  if (pet.enfermo) return 'enfermo';
  const s = pet.stats;
  if (s.salud < 30) return 'enfermo';
  if (s.hambre > 70 || s.sed > 70 || s.higiene < 30 || s.felicidad < 25) return 'triste';
  if (s.felicidad > 65) return 'feliz';
  return 'idle';
}
