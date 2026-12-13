import { LOCATIONS } from './catalog';
import type { Animal, LocationId, SpeciesId } from './types';

/** El mapa lógico usa 0..100; la escena 3D usa unas 33 unidades. */
export const MAP_SCALE = 3.0;

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface TerrainConfig {
  ax: number;
  az: number;
  am: number;
  px: number;
  pz: number;
  pm: number;
  amplitude: number;
}

const DEFAULT_TERRAIN: TerrainConfig = {
  ax: 0.18,
  az: 0.22,
  am: 0.1,
  px: 0,
  pz: 0,
  pm: 0,
  amplitude: 1,
};

let terrainConfig: TerrainConfig = { ...DEFAULT_TERRAIN };

/** PRNG determinista para terreno/decorado. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fija la semilla del terreno. Mismo seed → mismo relieve. */
export function configureTerrain(seed: number): void {
  const rand = seededRandom(seed);
  const tau = Math.PI * 2;
  terrainConfig = {
    ax: 0.12 + rand() * 0.08,
    az: 0.14 + rand() * 0.09,
    am: 0.06 + rand() * 0.05,
    px: rand() * tau,
    pz: rand() * tau,
    pm: rand() * tau,
    amplitude: 0.9 + rand() * 0.45,
  };
}

export function resetTerrainConfig(): void {
  terrainConfig = { ...DEFAULT_TERRAIN };
}

export function terrainHeight(x: number, z: number): number {
  const c = terrainConfig;
  return (
    (Math.sin(x * c.ax + c.px) * 0.6 +
      Math.cos(z * c.az + c.pz) * 0.5 +
      Math.sin((x + z) * c.am + c.pm) * 0.3) *
    c.amplitude
  );
}

export function locationPosition(id: LocationId): Vec3 {
  const loc = LOCATIONS[id];
  return { x: (loc.x - 50) / MAP_SCALE, y: 0, z: (loc.y - 50) / MAP_SCALE };
}

export function locationGround(id: LocationId): number {
  const pos = locationPosition(id);
  return terrainHeight(pos.x, pos.z);
}

export function distance3D(a: Vec3, b: Vec3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

export function animalOffset(id: string): Vec3 {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const angle = ((hash >>> 0) / 4294967296) * Math.PI * 2;
  const radius = 1.4 + (((hash >>> 8) & 255) / 255) * 2.2;
  return { x: Math.cos(angle) * radius, y: 0, z: Math.sin(angle) * radius };
}

export function animalPosition3D(animal: Animal): Vec3 {
  const base = locationPosition(animal.ubicacion);
  const offset = animalOffset(animal.id);
  const x = base.x + offset.x;
  const z = base.z + offset.z;
  return { x, y: terrainHeight(x, z) + 0.32, z };
}

const WATER: ReadonlySet<LocationId> = new Set(['rio', 'rio2']);
const INDOOR: ReadonlySet<LocationId> = new Set(['cueva', 'cueva2']);

export function isWater(id: LocationId): boolean {
  return WATER.has(id);
}

export function isIndoor(id: LocationId): boolean {
  return INDOOR.has(id);
}

export type Locomotion = 'ground' | 'swim' | 'fly';

export function locomotionFor(species: SpeciesId): Locomotion {
  if (species === 'buho') return 'fly';
  if (species === 'castor') return 'swim';
  return 'ground';
}

/** Línea de visión simple: el terreno o una cueva pueden bloquearla. */
export function hasLineOfSight(observer: Animal, target: Animal): boolean {
  if (observer.ubicacion === target.ubicacion) return true;
  if (isIndoor(observer.ubicacion) !== isIndoor(target.ubicacion)) return false;
  const a = animalPosition3D(observer);
  const b = animalPosition3D(target);
  for (let i = 1; i < 6; i++) {
    const t = i / 6;
    const x = a.x + (b.x - a.x) * t;
    const z = a.z + (b.z - a.z) * t;
    const lineY = a.y + (b.y - a.y) * t;
    if (terrainHeight(x, z) > lineY + 0.55) return false;
  }
  return true;
}
