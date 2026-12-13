import { locationGround, locationPosition, distance3D, isWater, locomotionFor } from './map3d';
import type { LocationId, SpeciesId } from './types';

/** Aristas del navmesh lógico entre locaciones. */
export const LOCATION_GRAPH: Record<LocationId, LocationId[]> = {
  pradera: ['bosque', 'aldea2', 'escuela'],
  pradera2: ['clinica', 'caza2'],
  bosque: ['pradera', 'escuela', 'rio', 'caza'],
  bosque2: ['aldea2', 'aldea', 'caza2', 'rio2'],
  rio: ['bosque', 'escuela', 'caza', 'aldea', 'aldea2'],
  rio2: ['bosque2', 'caza2', 'cueva2'],
  cueva: ['caza', 'mercado'],
  cueva2: ['rio2', 'caza2'],
  aldea: ['rio', 'aldea2', 'bosque2', 'caza2', 'clinica', 'mercado'],
  aldea2: ['pradera', 'rio', 'aldea', 'bosque2'],
  clinica: ['mercado', 'aldea', 'pradera2', 'caza2'],
  escuela: ['bosque', 'rio', 'caza'],
  caza: ['escuela', 'rio', 'cueva', 'mercado', 'aldea'],
  caza2: ['aldea', 'bosque2', 'clinica', 'pradera2', 'rio2', 'cueva2'],
  mercado: ['cueva', 'caza', 'aldea', 'clinica'],
};

/** Atajos de salto: solo para especies ágiles. */
const JUMP_LINKS: [LocationId, LocationId][] = [
  ['pradera', 'rio'],
  ['bosque2', 'aldea2'],
  ['caza', 'rio'],
  ['caza2', 'aldea'],
  ['escuela', 'pradera'],
];

const AGILE: ReadonlySet<SpeciesId> = new Set(['conejo', 'ciervo', 'lobo', 'zorro', 'mapache']);

function edgeCost(from: LocationId, to: LocationId, species: SpeciesId): number {
  const a = locationPosition(from);
  const b = locationPosition(to);
  const horizontal = Math.hypot(a.x - b.x, a.z - b.z);
  const slope = Math.abs(locationGround(to) - locationGround(from)) / Math.max(0.5, horizontal);
  let cost = horizontal + slope * 8;
  if (isWater(to) && locomotionFor(species) !== 'swim') cost += 4;
  return cost;
}

function neighborsOf(from: LocationId, to: LocationId, species: SpeciesId): LocationId[] {
  const base = LOCATION_GRAPH[from] ?? [];
  if (!AGILE.has(species)) return base;
  const extra = JUMP_LINKS.flatMap(([a, b]) => (a === from ? [b] : b === from ? [a] : []));
  void to;
  return [...new Set([...base, ...extra])];
}

/** Ruta 3D con coste por pendiente, agua y modo de locomoción. */
export function findRoute3D(start: LocationId, end: LocationId, species: SpeciesId): LocationId[] {
  if (start === end) return [start];
  const locomotion = locomotionFor(species);
  if (locomotion === 'fly') {
    const a = locationPosition(start);
    const b = locationPosition(end);
    if (distance3D(a, b) <= 45) return [start, end];
  }

  const distances = new Map<LocationId, number>([[start, 0]]);
  const previous = new Map<LocationId, LocationId>();
  const pending = new Set<LocationId>([start]);

  while (pending.size > 0) {
    let current: LocationId | null = null;
    let best = Infinity;
    for (const id of pending) {
      const value = distances.get(id) ?? Infinity;
      if (value < best) {
        best = value;
        current = id;
      }
    }
    if (!current) break;
    if (current === end) break;
    pending.delete(current);
    for (const next of neighborsOf(current, end, species)) {
      const nextDistance = best + edgeCost(current, next, species);
      if (nextDistance < (distances.get(next) ?? Infinity)) {
        distances.set(next, nextDistance);
        previous.set(next, current);
        pending.add(next);
      }
    }
  }

  if (!previous.has(end)) return [start, end];
  const route: LocationId[] = [end];
  let cursor: LocationId | undefined = end;
  while (cursor && cursor !== start) {
    cursor = previous.get(cursor);
    if (cursor) route.unshift(cursor);
  }
  return route;
}
