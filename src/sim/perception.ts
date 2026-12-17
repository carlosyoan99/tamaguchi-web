import { animalPosition3D, distance3D, hasLineOfSight } from './map3d';
import { SpatialHashGrid } from './spatial';
import type { Animal, SpeciesId } from './types';

export interface Senses {
  vista: number;
  oido: number;
  olfato: number;
}

const SENSES: Record<SpeciesId, Senses> = {
  conejo: { vista: 12, oido: 22, olfato: 14 },
  ciervo: { vista: 15, oido: 24, olfato: 18 },
  lobo: { vista: 18, oido: 20, olfato: 28 },
  zorro: { vista: 16, oido: 18, olfato: 22 },
  castor: { vista: 10, oido: 14, olfato: 16 },
  buho: { vista: 22, oido: 28, olfato: 10 },
  mapache: { vista: 14, oido: 16, olfato: 20 },
  oso: { vista: 14, oido: 16, olfato: 30 },
};

export interface Perception {
  distancia: number;
  visible: boolean;
  oido: boolean;
  olfato: boolean;
  aware: boolean;
  motivo: 'vista' | 'oído' | 'olfato' | 'ninguno';
}

export function sensesFor(species: SpeciesId): Senses {
  return SENSES[species];
}

export function perceive(observer: Animal, target: Animal): Perception {
  if (!observer.viva || !target.viva) {
    return { distancia: Infinity, visible: false, oido: false, olfato: false, aware: false, motivo: 'ninguno' };
  }
  const senses = SENSES[observer.especie];
  const distancia = distance3D(animalPosition3D(observer), animalPosition3D(target));
  const visible = distancia <= senses.vista && hasLineOfSight(observer, target);
  const oido = distancia <= senses.oido;
  const olfato = distancia <= senses.olfato;
  return {
    distancia,
    visible,
    oido,
    olfato,
    aware: visible || oido || olfato,
    motivo: visible ? 'vista' : oido ? 'oído' : olfato ? 'olfato' : 'ninguno',
  };
}

export function buildPerceptionIndex(animals: Animal[]): SpatialHashGrid {
  const grid = new SpatialHashGrid(6);
  for (const animal of animals) {
    if (!animal.viva) continue;
    const pos = animalPosition3D(animal);
    grid.insert({ id: animal.id, locationId: animal.ubicacion, x: pos.x, y: pos.y, z: pos.z });
  }
  return grid;
}

export function countPerceived(
  observer: Animal,
  animals: Animal[],
  index?: SpatialHashGrid,
  byId?: Map<string, Animal>,
): { visible: number; heard: number; smelled: number } {
  let visible = 0;
  let heard = 0;
  let smelled = 0;
  const senses = SENSES[observer.especie];
  const maxR = Math.max(senses.vista, senses.oido, senses.olfato);
  const pos = animalPosition3D(observer);
  const candidates = index ? index.queryRadius(pos.x, pos.y, pos.z, maxR) : null;
  if (candidates) {
    const lookup = byId ?? new Map(animals.map((a) => [a.id, a]));
    for (const item of candidates) {
      const id = item.id;
      if (id === observer.id) continue;
      const other = lookup.get(id);
      if (!other || !other.viva) continue;
      const p = perceive(observer, other);
      if (p.visible) visible += 1;
      if (p.oido) heard += 1;
      if (p.olfato) smelled += 1;
    }
    return { visible, heard, smelled };
  }
  for (const other of animals) {
    if (other.id === observer.id || !other.viva) continue;
    const p = perceive(observer, other);
    if (p.visible) visible += 1;
    if (p.oido) heard += 1;
    if (p.olfato) smelled += 1;
  }
  return { visible, heard, smelled };
}
