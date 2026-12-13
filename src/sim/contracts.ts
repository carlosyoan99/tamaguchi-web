import { LOCATION_LIST } from './catalog';
import { animalPosition3D, isIndoor, isWater, locationGround, locationPosition, locomotionFor, type Locomotion, type Vec3 } from './map3d';
import type {
  Animal,
  CatastropheType,
  Health,
  LocationId,
  Needs,
  Season,
  SimActionId,
  SpeciesId,
  World,
  WorldRules,
} from './types';

export type Vec3Tuple = [number, number, number];

export interface SnapshotEntity {
  id: string;
  species: SpeciesId;
  locationId: LocationId;
  pos: Vec3Tuple;
  vel: Vec3Tuple;
  yaw: number;
  pitch: number;
  locomotion: Locomotion;
  needs: Needs;
  health: Health;
  animState: SimActionId | null;
  visible: boolean;
}

export interface SnapshotLocation {
  id: LocationId;
  type: string;
  aabb3D: { min: Vec3Tuple; max: Vec3Tuple };
  capacity: number;
  occupants: number;
  resources: { comida: number; materiales: number; medicina: number };
  water: boolean;
  indoor: boolean;
}

export interface SnapshotSound {
  type: string;
  pos3D: Vec3Tuple;
  radius: number;
  tick: number;
}

export interface Snapshot {
  tick: number;
  entities: SnapshotEntity[];
  locations: SnapshotLocation[];
  sounds: SnapshotSound[];
  visibleIds: string[];
  followId: string | null;
}

export interface Intent {
  entityId: string;
  action: SimActionId;
  targetId?: string;
  targetPos3D?: Vec3Tuple;
  locomotion?: Locomotion;
  params?: Record<string, number | string | boolean>;
}

export interface PublicAnimal {
  id: string;
  nombre: string;
  species: SpeciesId;
  stage: Animal['stage'];
  role: Animal['rol'];
  locationId: LocationId;
  pos: Vec3Tuple;
  health: Health;
  needs: Needs;
  action: SimActionId | null;
  alive: boolean;
}

export interface PublicState {
  version: 1;
  seed: number;
  day: number;
  minute: number;
  season: Season;
  weather: WorldRules['clima'];
  catastrophe: { type: CatastropheType; daysLeft: number } | null;
  speed: number;
  paused: boolean;
  selectedId: string | null;
  animals: PublicAnimal[];
  locations: SnapshotLocation[];
  stats: { alive: number; adults: number; young: number; injured: number; couples: number };
}

export type Command =
  | { type: 'pause'; paused: boolean }
  | { type: 'speed'; speed: 1 | 10 | 60 }
  | { type: 'select'; id: string | null }
  | { type: 'time'; day: number; minute: number }
  | { type: 'weather'; weather: WorldRules['clima'] }
  | { type: 'heal'; id: string }
  | { type: 'injure'; id: string }
  | { type: 'feed'; id: string }
  | { type: 'teleport'; id: string; locationId: LocationId }
  | { type: 'spawn'; species: SpeciesId; locationId?: LocationId; targetPos3D?: Vec3Tuple }
  | { type: 'remove'; id: string }
  | { type: 'catastrophe'; catastrophe: CatastropheType; days: number };

export function toTuple(vec: Vec3): Vec3Tuple {
  return [vec.x, vec.y, vec.z];
}

function locationVolume(id: LocationId): SnapshotLocation {
  const pos = locationPosition(id);
  const ground = locationGround(id);
  const location = LOCATION_LIST.find((item) => item.id === id);
  return {
    id,
    type: location?.nombre ?? id,
    aabb3D: {
      min: [pos.x - 2.2, ground - 0.4, pos.z - 2.2],
      max: [pos.x + 2.2, ground + 2.6, pos.z + 2.2],
    },
    capacity: 12,
    occupants: 0,
    resources: location?.recursos ?? { comida: 0, materiales: 0, medicina: 0 },
    water: isWater(id),
    indoor: isIndoor(id),
  };
}

export function buildSnapshot(world: World, visibleIds: string[] = [], followId: string | null = null): Snapshot {
  const counts = new Map<LocationId, number>();
  for (const animal of world.animales) {
    if (animal.viva) counts.set(animal.ubicacion, (counts.get(animal.ubicacion) ?? 0) + 1);
  }
  return {
    tick: world.dia * 1440 + world.minuto,
    entities: world.animales.map((animal) => {
      const pos = animalPosition3D(animal);
      return {
        id: animal.id,
        species: animal.especie,
        locationId: animal.ubicacion,
        pos: toTuple(pos),
        vel: [0, 0, 0],
        yaw: 0,
        pitch: 0,
        locomotion: locomotionFor(animal.especie),
        needs: animal.necesidades,
        health: animal.salud,
        animState: animal.accion,
        visible: visibleIds.includes(animal.id),
      };
    }),
    locations: LOCATION_LIST.map((location) => {
      const volume = locationVolume(location.id);
      volume.occupants = counts.get(location.id) ?? 0;
      return volume;
    }),
    sounds: [],
    visibleIds,
    followId,
  };
}

export function buildPublicState(world: World, selectedId: string | null = null): PublicState {
  return {
    version: 1,
    seed: world.seed,
    day: world.dia,
    minute: world.minuto,
    season: world.estacion,
    weather: world.reglas.clima,
    catastrophe: world.catastrofe
      ? { type: world.catastrofe.tipo, daysLeft: world.catastrofe.diasRestantes }
      : null,
    speed: world.velocidad,
    paused: world.pausado,
    selectedId,
    animals: world.animales.map((animal) => ({
      id: animal.id,
      nombre: animal.nombre,
      species: animal.especie,
      stage: animal.stage,
      role: animal.rol,
      locationId: animal.ubicacion,
      pos: toTuple(animalPosition3D(animal)),
      health: animal.salud,
      needs: animal.necesidades,
      action: animal.accion,
      alive: animal.viva,
    })),
    locations: LOCATION_LIST.map((location) => locationVolume(location.id)),
    stats: {
      alive: world.animales.filter((animal) => animal.viva).length,
      adults: world.animales.filter((animal) => animal.viva && animal.stage === 'adulto').length,
      young: world.animales.filter((animal) => animal.viva && (animal.stage === 'cria' || animal.stage === 'juvenil')).length,
      injured: world.animales.filter((animal) => animal.viva && (animal.salud.heridas > 15 || animal.salud.infeccion > 15)).length,
      couples: world.animales.filter((animal) => animal.viva && animal.parejaId).length / 2,
    },
  };
}
