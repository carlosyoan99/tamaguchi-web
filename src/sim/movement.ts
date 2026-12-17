import { LOCATION_LIST, LOCATIONS, SPECIES } from './catalog';
import { LOCATION_GRAPH } from './navmesh';
import type { Animal, LocationId, SimActionId, World } from './types';

function dist(a: LocationId, b: LocationId): number {
  if (a === b) return 0;
  const seen = new Set<LocationId>([a]);
  const q: Array<{ id: LocationId; d: number }> = [{ id: a, d: 0 }];
  while (q.length) {
    const cur = q.shift()!;
    for (const n of LOCATION_GRAPH[cur.id] ?? []) {
      if (seen.has(n)) continue;
      if (n === b) return cur.d + 1;
      seen.add(n);
      q.push({ id: n, d: cur.d + 1 });
    }
  }
  return 999;
}

function locationCrowd(world: World): Map<LocationId, number> {
  const counts = new Map<LocationId, number>();
  for (const loc of LOCATION_LIST) counts.set(loc.id, 0);
  for (const a of world.animales) if (a.viva) counts.set(a.ubicacion, (counts.get(a.ubicacion) ?? 0) + 1);
  return counts;
}

function bestLocation(
  world: World,
  animal: Animal,
  candidates: LocationId[],
  score: (id: LocationId) => number,
): LocationId {
  const crowd = locationCrowd(world);
  let best = candidates[0] ?? animal.ubicacion;
  let bestScore = -Infinity;
  for (const id of candidates) {
    const d = dist(animal.ubicacion, id);
    const c = crowd.get(id) ?? 0;
    const s = score(id) - d * 6 - Math.max(0, c - 8) * 2;
    if (s > bestScore) { bestScore = s; best = id; }
  }
  return best;
}

export function actionLocation(world: World, animal: Animal, action: SimActionId, target: Animal | null): LocationId {
  const natural = actionLocationCore(world, animal, action, target);
  // No desviar acciones críticas de supervivencia por hacinamiento.
  const critical = action === 'comer' || action === 'beber' || action === 'dormir' || action === 'curar' || action === 'descansar';
  if (critical) return natural;
  const counts = locationCrowd(world);
  if ((counts.get(natural) ?? 0) > 14) {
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

function memoryBonus(animal: Animal, action: 'comer' | 'beber' | 'dormir' | 'esconderse', id: LocationId): number {
  let bonus = 0;
  for (const m of animal.memoria.slice(-30)) {
    if (m.ubicacion !== id) continue;
    if (action === 'comer' && (m.tipo === 'comida' || m.tipo === 'comida_lugar')) bonus += m.impacto > 0 ? 10 : -12;
    if (action === 'beber' && (m.tipo === 'agua' || m.tipo === 'agua_lugar')) bonus += m.impacto > 0 ? 12 : -12;
    if (m.tipo === 'sin_comida' && action === 'comer') bonus -= 16;
    if (m.tipo === 'sin_agua' && action === 'beber') bonus -= 18;
    if ((action === 'dormir' || action === 'esconderse') && (m.tipo === 'refugio' || m.tipo === 'escondite')) bonus += m.impacto > 0 ? 10 : -8;
    if ((action === 'dormir' || action === 'esconderse' || action === 'comer' || action === 'beber') && (m.tipo === 'peligro' || m.tipo === 'emboscada' || m.tipo === 'caza_fallida')) bonus -= 10;
    // Señales sociales aprendidas (episodios de otros)
    if (m.conId && m.impacto > 0 && action === 'comer' && (m.tipo === 'comida_lugar')) bonus += 3;
    if (m.conId && m.impacto < 0 && (m.tipo === 'peligro')) bonus -= 3;
  }
  return Math.max(-50, Math.min(50, bonus));
}

function actionLocationCore(world: World, animal: Animal, action: SimActionId, target: Animal | null): LocationId {
  const res = (id: LocationId) => world.recursosUbicacion?.[id] ?? LOCATIONS[id].recursos;
  const diet = SPECIES[animal.especie].dieta;

  switch (action) {
    case 'comer':
      return bestLocation(world, animal, LOCATION_LIST.map((l) => l.id), (id) => {
        const r = res(id) as any;
        const veg = r.vegetacion ?? 0;
        const herb = diet === 'herbivoro' ? ((id === 'pradera' || id === 'pradera2' || id === 'bosque' || id === 'bosque2' ? 18 : 0) + veg * 0.35) : 0;
        const omni = diet === 'omnivoro' ? ((id === 'bosque' || id === 'aldea' || id === 'mercado' ? 10 : 0) + veg * 0.1) : 0;
        const carc = diet === 'carnivoro' ? (id === 'caza' || id === 'caza2' ? 12 : 0) : 0;
        const here = id === animal.ubicacion ? 25 : 0;
        const hasFood = (r.comida ?? 0) > 5 ? 10 : -20;
        return r.comida + herb + omni + carc + here + hasFood + memoryBonus(animal, 'comer', id);
      });
    case 'beber':
      return bestLocation(world, animal, ['rio', 'rio2', 'pradera2', 'bosque2', 'aldea', 'aldea2', 'pradera', 'bosque', 'cueva', 'cueva2', 'caza', 'caza2', 'mercado', 'clinica', 'escuela'] as LocationId[], (id) => {
        const r = res(id) as any;
        const agua = r.agua ?? (id.startsWith('rio') ? 100 : 20);
        const here = id === animal.ubicacion ? 60 : 0;
        const water = id.startsWith('rio') ? 90 : 20;
        const localClimate = world.climaRegional?.[id] ?? world.reglas.clima;
        const drought = localClimate === 'sequia' || world.catastrofe?.tipo === 'sequia';
        const enough = agua >= 5 ? 25 : -120;
        const urgent = animal.necesidades.sed > 75 ? (id === animal.ubicacion && agua >= 5 ? 80 : 0) : 0;
        return water + agua * 0.5 + here + enough + urgent + memoryBonus(animal, 'beber', id) + (drought && id.startsWith('rio') ? 20 : 0);
      });
    case 'dormir':
      return bestLocation(world, animal, ['cueva', 'cueva2', 'aldea', 'aldea2', 'bosque'] as LocationId[], (id) => {
        const shelter = id.includes('cueva') ? 60 : id.includes('aldea') ? 45 : 20;
        const safety = (1 - LOCATIONS[id].riesgo) * 30;
        const crowd = (world.animales.filter((a) => a.viva && a.ubicacion === id).length) * -1.5;
        return shelter + safety + res(id).medicina * 0.2 + crowd + memoryBonus(animal, 'dormir', id);
      });
    case 'descansar':
      if (animal.salud.vida < 45 || animal.salud.heridas > 30) return bestLocation(world, animal, ['cueva', 'cueva2', 'aldea', 'aldea2'] as LocationId[], (id) => (id.includes('cueva') ? 40 : 30) + memoryBonus(animal, 'dormir', id));
      return animal.ubicacion;
    case 'recolectar':
      return bestLocation(world, animal, LOCATION_LIST.map((l) => l.id), (id) => {
        const r = res(id);
        return r.comida * 0.8 + r.materiales * 1.2 + (id === 'bosque' || id === 'bosque2' || id === 'pradera' ? 12 : 0) + memoryBonus(animal, 'comer', id) * 0.3;
      });
    case 'cazar':
      return bestLocation(world, animal, ['caza', 'caza2', 'pradera', 'pradera2', 'bosque'] as LocationId[], (id) => {
        const r = res(id) as any;
        const presas = r.presas ?? 0;
        const prey = presas * 0.9 + (id.startsWith('caza') ? 15 : id.startsWith('pradera') ? 8 : 4);
        return prey + (1 - LOCATIONS[id].riesgo) * 10;
      });
    case 'construir':
      return bestLocation(world, animal, ['aldea', 'aldea2', 'bosque'] as LocationId[], (id) => res(id).materiales + (id.includes('aldea') ? 30 : 10));
    case 'curar':
      return bestLocation(world, animal, ['clinica', 'aldea', 'aldea2', animal.ubicacion] as LocationId[], (id) => (id === 'clinica' ? 80 : id.includes('aldea') ? 30 : 10) + res(id).medicina * 2);
    case 'cuidar':
      return target?.ubicacion ?? (animal.salud.vida < 50 ? 'clinica' : 'aldea');
    case 'socializar':
    case 'jugar':
      return target?.ubicacion ?? bestLocation(world, animal, ['aldea', 'aldea2', 'pradera', 'pradera2', 'mercado'] as LocationId[], (id) => (id.includes('aldea') ? 35 : 20));
    case 'ensenar':
      return target?.ubicacion ?? 'escuela';
    case 'intercambiar':
      return 'mercado';
    case 'esconderse':
      return bestLocation(world, animal, ['cueva', 'cueva2', 'bosque', 'bosque2'] as LocationId[], (id) => (id.includes('cueva') ? 50 : 25) + (1 - LOCATIONS[id].riesgo) * 20 + memoryBonus(animal, 'esconderse', id));
    case 'defender':
      return animal.ubicacion === 'caza' || animal.ubicacion === 'aldea' || animal.ubicacion === 'aldea2' ? animal.ubicacion : 'aldea';
    case 'pedir_ayuda':
      return bestLocation(world, animal, ['aldea', 'aldea2', 'clinica', 'escuela'] as LocationId[], (id) => (id === 'clinica' ? 50 : 35));
    case 'mediar':
      return animal.ubicacion === 'aldea' || animal.ubicacion === 'escuela' || animal.ubicacion === 'aldea2' ? animal.ubicacion : 'escuela';
    case 'cortejar':
      return target?.ubicacion ?? bestLocation(world, animal, ['pradera', 'pradera2', 'bosque', 'aldea'] as LocationId[], (id) => (id.startsWith('pradera') ? 35 : 20));
    case 'pelear':
    case 'robar':
      return target?.ubicacion ?? animal.ubicacion;
    case 'explorar': {
      const visited = new Set(
        animal.memoria
          .slice(-8)
          .map((m) => (m as unknown as { ubicacion?: LocationId }).ubicacion)
          .filter((v): v is LocationId => typeof v === 'string'),
      );
      const allyFood = new Map<LocationId, number>();
      for (const o of world.animales) {
        if (!o.viva || o.id === animal.id) continue;
        const rel = animal.relaciones[o.id];
        const trust = (rel?.confianza ?? 0) + (rel?.afecto ?? 0);
        if (trust < 5 && o.ubicacion !== animal.ubicacion) continue;
        const hasFoodMemory = o.memoria.slice(-6).some((m) => (m.tipo === 'comida_lugar' || m.tipo === 'agua_lugar') && (m.impacto ?? 0) > 0);
        if (hasFoodMemory || o.inventario.comida > 1) allyFood.set(o.ubicacion, (allyFood.get(o.ubicacion) ?? 0) + 6);
      }
      const nowMin = world.dia * 1440 + world.minuto;
      const avoid = animal.memoriaTrabajo?.evitarUbicacion;
      const avoidActive = avoid && (animal.memoriaTrabajo?.evitarHastaMinuto ?? 0) > nowMin;
      return bestLocation(world, animal, LOCATION_LIST.map((l) => l.id), (id) => {
        const r = res(id) as any;
        const novelty = visited.has(id) ? 0 : 30;
        const socialCue = allyFood.get(id) ?? 0;
        const agua = r.agua ?? (id.startsWith('rio') ? 100 : 0);
        const needWater = animal.necesidades.sed > 45 ? agua * 0.35 + (id.startsWith('rio') ? 20 : 0) : agua * 0.05;
        const needFood = animal.necesidades.hambre > 45 ? (r.comida ?? 0) * 0.45 : (r.comida ?? 0) * 0.15;
        const pressureEscape = (animal.necesidades.seguridad > 60 || animal.salud.heridas > 25) ? (1 - LOCATIONS[id].riesgo) * 25 : (1 - LOCATIONS[id].riesgo) * 10;
        const avoidPenalty = avoidActive && id === avoid ? -60 : 0;
        return novelty + needFood + needWater + (r.materiales ?? 0) * 0.1 + pressureEscape + socialCue + avoidPenalty + memoryBonus(animal, 'comer', id) * 0.2;
      });
    }
    case 'deambular':
      return animal.ubicacion;
    default:
      return animal.ubicacion;
  }
}
