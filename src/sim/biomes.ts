import type { LocationId } from './types';

export type BiomeId =
  | 'bosque-templado'
  | 'pradera'
  | 'montana'
  | 'humedal'
  | 'sabana'
  | 'taiga';

export interface BiomeDefinition {
  id: BiomeId;
  nombre: string;
  temperatura: [number, number];
  humedad: number;
  agua: number;
  vegetacion: number;
  regeneracion: number;
  capacidadCarga: number;
  peligro: number;
}

export const BIOMES: Record<BiomeId, BiomeDefinition> = {
  'bosque-templado': {
    id: 'bosque-templado',
    nombre: 'Bosque templado',
    temperatura: [8, 22],
    humedad: 0.7,
    agua: 0.8,
    vegetacion: 0.9,
    regeneracion: 0.6,
    capacidadCarga: 80,
    peligro: 0.2,
  },
  pradera: {
    id: 'pradera',
    nombre: 'Pradera',
    temperatura: [5, 28],
    humedad: 0.4,
    agua: 0.5,
    vegetacion: 0.7,
    regeneracion: 0.5,
    capacidadCarga: 120,
    peligro: 0.15,
  },
  montana: {
    id: 'montana',
    nombre: 'Montaña',
    temperatura: [-5, 15],
    humedad: 0.5,
    agua: 0.6,
    vegetacion: 0.3,
    regeneracion: 0.3,
    capacidadCarga: 40,
    peligro: 0.35,
  },
  humedal: {
    id: 'humedal',
    nombre: 'Humedal',
    temperatura: [10, 24],
    humedad: 0.9,
    agua: 0.95,
    vegetacion: 0.8,
    regeneracion: 0.7,
    capacidadCarga: 90,
    peligro: 0.25,
  },
  sabana: {
    id: 'sabana',
    nombre: 'Sabana',
    temperatura: [18, 35],
    humedad: 0.3,
    agua: 0.4,
    vegetacion: 0.5,
    regeneracion: 0.4,
    capacidadCarga: 70,
    peligro: 0.3,
  },
  taiga: {
    id: 'taiga',
    nombre: 'Taiga',
    temperatura: [-15, 10],
    humedad: 0.6,
    agua: 0.5,
    vegetacion: 0.4,
    regeneracion: 0.25,
    capacidadCarga: 50,
    peligro: 0.4,
  },
};

export const LOCATION_BIOME: Partial<Record<LocationId, BiomeId>> = {
  bosque: 'bosque-templado',
  bosque2: 'taiga',
  pradera: 'pradera',
  pradera2: 'pradera',
  caza: 'sabana',
  caza2: 'sabana',
  rio: 'humedal',
  rio2: 'humedal',
  cueva: 'montana',
  cueva2: 'montana',
  aldea: 'pradera',
  aldea2: 'pradera',
  clinica: 'pradera',
  escuela: 'pradera',
  mercado: 'pradera',
};

export function biomeForLocation(id: LocationId): BiomeDefinition {
  const biomeId = LOCATION_BIOME[id] ?? 'pradera';
  return BIOMES[biomeId];
}