import type { Pet } from '../types';
export type Mood = 'idle' | 'feliz' | 'triste' | 'durmiendo' | 'enfermo' | 'muerto';

export function getMood(pet: Pet): Mood {
  if (!pet.viva) return 'muerto';
  const s = pet.stats;
  if (s.energia < 15) return 'durmiendo';
  if (s.salud < 30) return 'enfermo';
  if (s.hambre > 70 || s.sed > 70 || s.higiene < 30 || s.felicidad < 25) return 'triste';
  if (s.felicidad > 65) return 'feliz';
  return 'idle';
}
