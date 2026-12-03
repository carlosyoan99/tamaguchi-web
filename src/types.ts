export const PET_ACTIONS = [
  'comer',
  'beber',
  'dormir',
  'limpiarse',
  'jugar',
  'deambular',
  'buscar_dueno',
] as const;
export type PetAction = (typeof PET_ACTIONS)[number];

export const OWNER_ACTIONS = [
  'alimentar',
  'dar_agua',
  'jugar_con',
  'limpiar',
  'acariciar',
  'dormir_pet',
] as const;
export type OwnerAction = (typeof OWNER_ACTIONS)[number];

export type LifeStage = 'bebe' | 'joven' | 'adulto' | 'anciano' | 'muerto';

export interface Stats {
  hambre: number; // 0-100, sube = peor
  sed: number;
  energia: number; // 0-100, baja = peor
  higiene: number;
  felicidad: number;
  salud: number;
}

export interface Pet {
  nombre: string;
  stats: Stats;
  edadMinutos: number;
  stage: LifeStage;
  viva: boolean;
  comidaEnPlato: number; // 0-100
  aguaEnPlato: number;
  ultimaAccion: PetAction | 'none';
  // neuro
  epsilon: number;
}

export interface Decision {
  source: 'instinto' | 'red' | 'exploracion';
  action: PetAction;
  probs: number[];
  state: number[];
  timestamp: number;
}
