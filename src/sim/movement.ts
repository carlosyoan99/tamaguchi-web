import { LOCATION_LIST } from './catalog';
import type { Animal, LocationId, SimActionId, World } from './types';

export function actionLocation(world: World, animal: Animal, action: SimActionId, target: Animal | null): LocationId {
  const natural = actionLocationCore(world, animal, action, target);
  const counts = new Map<LocationId, number>();
  for (const loc of LOCATION_LIST) counts.set(loc.id, 0);
  for (const a of world.animales) if (a.viva) counts.set(a.ubicacion, (counts.get(a.ubicacion) ?? 0) + 1);
  if ((counts.get(natural) ?? 0) > 12) {
    let best = natural;
    let bestCount = Infinity;
    for (const loc of LOCATION_LIST) {
      const c = counts.get(loc.id) ?? 0;
      if (c < bestCount) { bestCount = c; best = loc.id; }
    }
    return best;
  }
  return natural;
}

function actionLocationCore(world: World, animal: Animal, action: SimActionId, target: Animal | null): LocationId {
  switch (action) {
    case 'beber': return 'rio';
    case 'dormir': return 'cueva';
    case 'recolectar': return animal.especie === 'castor' ? 'rio' : 'bosque';
    case 'cazar': return 'caza';
    case 'construir': return 'aldea';
    case 'socializar':
    case 'jugar': return target?.ubicacion ?? 'aldea';
    case 'ensenar': return target?.ubicacion ?? 'escuela';
    case 'cuidar': return target?.ubicacion ?? 'clinica';
    case 'curar': return target?.ubicacion ?? 'clinica';
    case 'intercambiar': return 'mercado';
    case 'esconderse':
      return animal.ubicacion === 'bosque' || animal.ubicacion === 'cueva' || animal.ubicacion === 'caza'
        ? animal.ubicacion : 'cueva';
    case 'defender':
      return animal.ubicacion === 'caza' || animal.ubicacion === 'aldea' ? animal.ubicacion : 'caza';
    case 'pedir_ayuda': return animal.ubicacion;
    case 'mediar':
      return animal.ubicacion === 'aldea' || animal.ubicacion === 'escuela' ? animal.ubicacion : 'escuela';
    case 'cortejar': return 'pradera';
    case 'pelear':
    case 'robar': return target?.ubicacion ?? animal.ubicacion;
    case 'explorar':
      return LOCATION_LIST[Math.floor((world.dia + animal.edadDias) % LOCATION_LIST.length)].id;
    default: {
      const here = world.animales.filter((a) => a.viva && a.ubicacion === animal.ubicacion).length;
      if (here <= 8) return animal.ubicacion;
      const counts = new Map<LocationId, number>();
      for (const loc of LOCATION_LIST) counts.set(loc.id, 0);
      for (const a of world.animales) if (a.viva) counts.set(a.ubicacion, (counts.get(a.ubicacion) ?? 0) + 1);
      let best = animal.ubicacion;
      let bestCount = Infinity;
      for (const loc of LOCATION_LIST) {
        const c = counts.get(loc.id) ?? 0;
        if (c < bestCount) { bestCount = c; best = loc.id; }
      }
      return best;
    }
  }
}

