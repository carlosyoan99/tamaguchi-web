import { mulberry32, type Rng } from './rng';
import { BRAIN_OUTPUTS, createBrain, evaluateBrain, inheritBrain, mutateBrain, trainBrain } from './neural';
import { applyNeeds } from './needs';
import { actionLocation } from './movement';
import { findRoute3D } from './navmesh';
import { perceive, countPerceived, buildPerceptionIndex } from './perception';
import type { SpatialHashGrid } from './spatial';
import { animalPosition3D } from './map3d';
import { DEFAULT_RULES, LOCATIONS, LOCATION_LIST, SPECIES, SPECIES_LIST } from './catalog';
import { biomeForLocation } from './biomes';
import type {
  Animal,
  CatastropheType,
  CreateAnimalOptions,
  DecisionRecord,
  Genes,
  LocationId,
  Memory,
  Needs,
  Personality,
  Relationship,
  Season,
  SimActionId,
  SimRole,
  SimStage,
  Skills,
  SpeciesId,
  TickSummary,
  World,
  WorldEvent,
} from './types';

export const MAX_WORLD_MINUTES_PER_TICK = 1440 * 7;
export const MAX_MEMORY = 8;
export const MAX_EVENTS = 300;

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const clamp100 = (v: number) => clamp(v, 0, 100);
const clampRel = (v: number) => clamp(v, -100, 100);
const round1 = (v: number) => Math.round(v * 10) / 10;

function pick<T>(rng: Rng, arr: T[]): T {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

export function seasonFor(dia: number): Season {
  const index = Math.floor((Math.max(1, dia) - 1) / 12) % 4;
  return (['primavera', 'verano', 'otono', 'invierno'] as Season[])[index];
}

export function stageFor(edadDias: number, species: SpeciesId): SimStage {
  const esperanza = SPECIES[species].esperanzaDias;
  if (edadDias < 5) return 'cria';
  if (edadDias < 15) return 'juvenil';
  if (edadDias < esperanza * 0.8) return 'adulto';
  return 'anciano';
}

function defaultRelationship(): Relationship {
  return { afecto: 0, confianza: 0, miedo: 0, atraccion: 0, rencor: 0, familiaridad: 0 };
}

function emptyNeeds(rng: Rng): Needs {
  return {
    hambre: 10 + rng() * 25,
    sed: 10 + rng() * 25,
    sueno: 10 + rng() * 25,
    seguridad: 10 + rng() * 20,
    social: 10 + rng() * 25,
    higiene: 5 + rng() * 20,
  };
}

function mutate(base: number, rng: Rng, amount: number): number {
  return clamp100(base + (rng() * 2 - 1) * amount);
}

function makeSkills(rng: Rng, age: number, stage: SimStage): Skills {
  const experience = stage === 'cria' ? 0.2 : stage === 'juvenil' ? 0.55 : stage === 'anciano' ? 1.15 : 1;
  const base = Math.min(1, age / 30) * experience;
  return {
    recoleccion: round1(mutate(8 + base * 50, rng, 12)),
    caza: round1(mutate(5 + base * 45, rng, 15)),
    construccion: round1(mutate(5 + base * 40, rng, 15)),
    medicina: round1(mutate(3 + base * 30, rng, 10)),
    ensenanza: round1(mutate(3 + base * 30, rng, 10)),
    combate: round1(mutate(5 + base * 45, rng, 15)),
    mediacion: round1(mutate(3 + base * 30, rng, 10)),
  };
}

function makeGenes(rng: Rng, species: SpeciesId): Genes {
  const base = SPECIES[species].genes;
  return {
    velocidad: round1(mutate(base.velocidad, rng, 10)),
    fuerza: round1(mutate(base.fuerza, rng, 10)),
    resistencia: round1(mutate(base.resistencia, rng, 10)),
    fertilidad: round1(mutate(base.fertilidad, rng, 8)),
    longevidad: round1(mutate(base.longevidad, rng, 8)),
    salud: round1(mutate(base.salud, rng, 8)),
    temperamento: round1(mutate(base.temperamento, rng, 12)),
  };
}

function makePersonality(rng: Rng, species: SpeciesId): Personality {
  const base = SPECIES[species].personalidad;
  return {
    curiosidad: round1(mutate(base.curiosidad, rng, 12)),
    sociabilidad: round1(mutate(base.sociabilidad, rng, 12)),
    agresividad: round1(mutate(base.agresividad, rng, 12)),
    empatia: round1(mutate(base.empatia, rng, 12)),
    prudencia: round1(mutate(base.prudencia, rng, 12)),
    diligencia: round1(mutate(base.diligencia, rng, 12)),
  };
}

function assignRole(animal: Animal, rng: Rng): SimRole {
  const roles = SPECIES[animal.especie].roles;
  if (animal.stage === 'cria') return 'ninguno';
  if (animal.stage === 'juvenil' && roles.includes('aprendiz')) return 'aprendiz';
  const skillBest = (
    [
      ['medico', animal.habilidades.medicina],
      ['maestro', animal.habilidades.ensenanza],
      ['constructor', animal.habilidades.construccion],
      ['recolector', animal.habilidades.recoleccion],
      ['cazador', animal.habilidades.caza],
      ['mediador', animal.habilidades.mediacion],
      ['guardian', animal.habilidades.combate],
    ] as [SimRole, number][]
  )
    .filter(([role]) => roles.includes(role))
    .sort((a, b) => b[1] - a[1]);
  if (skillBest.length && rng() < 0.85) return skillBest[0][0];
  return pick(rng, roles);
}

function animalName(world: World, species: SpeciesId, rng: Rng): string {
  const base = pick(rng, SPECIES[species].nombres).trim();
  const used = new Set(world.animales.map((a) => a.nombre));
  if (!used.has(base)) return base;
  for (let i = 2; i < 40; i++) {
    const candidate = `${base} ${i}`;
    if (!used.has(candidate)) return candidate;
  }
  return `${base} ${world.siguienteId}`;
}

function makeFenotipo(rng: Rng): import('./types').Fenotipo {
  return {
    escala: Math.max(0.85, Math.min(1.18, 0.9 + rng() * 0.2)),
    tono: (rng() * 2 - 1) * 0.06,
    saturacion: (rng() * 2 - 1) * 0.08,
    luminosidad: (rng() * 2 - 1) * 0.08,
    patron: Math.floor(rng() * 5),
  };
}

function inheritFenotipo(a: import('./types').Fenotipo | undefined, b: import('./types').Fenotipo | undefined, rng: Rng): import('./types').Fenotipo {
  const fa = a ?? makeFenotipo(rng);
  const fb = b ?? makeFenotipo(rng);
  const mix = (x: number, y: number, spread = 0.03) => (x + y) / 2 + (rng() * 2 - 1) * spread;
  return {
    escala: Math.max(0.82, Math.min(1.22, mix(fa.escala, fb.escala, 0.05))),
    tono: Math.max(-0.1, Math.min(0.1, mix(fa.tono, fb.tono, 0.02))),
    saturacion: Math.max(-0.12, Math.min(0.12, mix(fa.saturacion, fb.saturacion, 0.03))),
    luminosidad: Math.max(-0.12, Math.min(0.12, mix(fa.luminosidad, fb.luminosidad, 0.03))),
    patron: rng() < 0.45 ? fa.patron : rng() < 0.9 ? fb.patron : Math.floor(rng() * 5),
  };
}

export function createAnimal(world: World, opts: CreateAnimalOptions = {}, rng: Rng): Animal {
  const species = opts.especie ?? pick(rng, SPECIES_LIST).id;
  const sexo = opts.sexo ?? (rng() < 0.5 ? 'm' : 'f');
  const edadDias = Math.max(0, opts.edadDias ?? rng() * SPECIES[species].esperanzaDias * 0.6);
  const stage = stageFor(edadDias, species);
  const id = `animal-${world.siguienteId++}`;
  const location = opts.ubicacion ?? pick(rng, LOCATION_LIST).id;
  const animal: Animal = {
    id,
    nombre: opts.nombre ?? animalName(world, species, rng),
    especie: species,
    sexo,
    edadDias: round1(edadDias),
    stage,
    rol: opts.rol ?? 'ninguno',
    genes: makeGenes(rng, species),
    personalidad: makePersonality(rng, species),
    necesidades: (() => {
      const n = emptyNeeds(rng);
      // Arranque más estable: no empiezan al borde de morir.
      n.hambre = Math.min(n.hambre, 45 + rng() * 20);
      n.sed = Math.min(n.sed, 40 + rng() * 20);
      n.sueno = Math.min(n.sueno, 45 + rng() * 20);
      return n;
    })(),
    salud: {
      vida: 88 + rng() * 12,
      fatiga: rng() * 15,
      heridas: 0,
      infeccion: 0,
      dolor: 0,
      embarazoDias: 0,
    },
    habilidades: makeSkills(rng, edadDias, stage),
    inventario: { comida: 1 + (rng() < 0.5 ? 1 : 0), materiales: rng() < 0.25 ? 1 : 0, medicina: rng() < 0.25 ? 1 : 0 },
    relaciones: {},
    memoria: [],
    reputacion: 0,
    parejaId: null,
    padresIds: opts.padresIds ?? [],
    hijosIds: [],
    hogar: location,
    ubicacion: location,
    accion: null,
    accionRestante: 0,
    objetivoId: null,
    viva: true,
    causaMuerte: null,
    ultimaDecision: null,
    plan: null,
    memoriaTrabajo: null,
    reputacionLocal: {},
    cerebro: createBrain(rng),
    generacion: 0,
    linaje: `${species}-${Math.floor(rng() * 1000)}`,
    fenotipo: makeFenotipo(rng),
    aprendizaje: {
      pending: null,
      totalUpdates: 0,
      totalReward: 0,
      averageReward: 0,
      learningRate: 0.03,
      fitness: 0,
      fitnessComponentes: { supervivencia: 0, alimentacion: 0, salud: 0, reproduccion: 0, social: 0 },
      lambda: 0.2,
      gamma: 0.7,
      rewardWeights: { necesidades: 1, vida: 1, heridas: 1 },
      capacidadMemoria: 32,
      memoria: [],
    },
  };
  if (animal.rol === 'ninguno') animal.rol = assignRole(animal, rng);
  return animal;
}

function linkInitialRelationships(world: World, rng: Rng): void {
  // Relaciones dispersas (v1.5): misma ubicación + muestra pequeña; evita O(n^2) en memoria.
  const byLoc = new Map<string, Animal[]>();
  for (const a of world.animales) {
    const arr = byLoc.get(a.ubicacion) ?? [];
    arr.push(a);
    byLoc.set(a.ubicacion, arr);
  }
  const linkPair = (a: Animal, b: Animal) => {
    if (a.relaciones[b.id]) return;
    const mismaEspecie = a.especie === b.especie;
    const familiaridad = mismaEspecie ? 10 + rng() * 25 : rng() * 8;
    const afecto = mismaEspecie ? rng() * 12 : 0;
    a.relaciones[b.id] = { ...defaultRelationship(), familiaridad, afecto };
    b.relaciones[a.id] = { ...defaultRelationship(), familiaridad, afecto };
  };
  for (const arr of byLoc.values()) {
    for (let i = 0; i < arr.length; i++) {
      for (let j = i + 1; j < arr.length; j++) linkPair(arr[i], arr[j]);
    }
  }
  // pequeña muestra cross-ubicación para no aislar totalmente
  const all = world.animales;
  const samples = Math.min(all.length * 2, 200);
  for (let k = 0; k < samples; k++) {
    const a = all[Math.floor(rng() * all.length)];
    const b = all[Math.floor(rng() * all.length)];
    if (!a || !b || a.id === b.id) continue;
    if (a.especie === b.especie) linkPair(a, b);
  }
}

export function createWorld(seed: number, count = 100): World {
  const world: World = {
    version: 2,
    seed: seed >>> 0,
    dia: 1,
    minuto: 6 * 60,
    estacion: 'primavera',
    catastrofe: null,
    almacen: { comida: 180, materiales: 80, medicina: 40 },
    recursosUbicacion: Object.fromEntries(
      LOCATION_LIST.map((l) => [l.id, {
        comida: Math.round(l.recursos.comida * 1.8),
        materiales: Math.round(l.recursos.materiales * 1.4),
        medicina: Math.round(l.recursos.medicina * 1.4),
        agua: l.id.startsWith('rio') ? 120 : (l.id.startsWith('bosque') || l.id.startsWith('pradera') ? 45 : 25),
        vegetacion: (l.id.startsWith('pradera') || l.id.startsWith('bosque')) ? 100 : (l.id.startsWith('caza') ? 40 : 20),
        presas: (l.id.startsWith('caza') || l.id.startsWith('pradera') || l.id.startsWith('bosque')) ? 55 : (l.id.startsWith('rio') ? 25 : 15),
      }]),
    ),
    evolucionStats: [],
    animales: [],
    eventos: [],
    reglas: { ...DEFAULT_RULES },
    pausado: false,
    velocidad: 1,
    siguienteId: 1,
    refugio: 25,
  };
  const rng = mulberry32(world.seed);
  const species = SPECIES_LIST.map((s) => s.id);
  const preferred: Record<string, LocationId[]> = {
    conejo: ['pradera', 'pradera2', 'bosque'],
    ciervo: ['pradera', 'bosque', 'bosque2'],
    lobo: ['caza', 'caza2', 'bosque'],
    zorro: ['bosque', 'pradera', 'caza2'],
    castor: ['rio', 'rio2', 'bosque2'],
    buho: ['bosque', 'bosque2', 'cueva'],
    mapache: ['bosque', 'aldea', 'rio2'],
    oso: ['bosque2', 'caza', 'cueva2'],
  };
  for (let i = 0; i < Math.max(0, Math.floor(count)); i++) {
    const sp = species[i % species.length];
    const pref = preferred[sp] ?? LOCATION_LIST.map((l) => l.id);
    const ubicacion = pref[Math.floor(rng() * pref.length)] ?? LOCATION_LIST[i % LOCATION_LIST.length].id;
    const animal = createAnimal(world, { especie: sp, ubicacion }, rng);
    // Arranque viable: adultos jóvenes con algo de comida.
    if (i < species.length * 2) {
      animal.edadDias = 16 + rng() * 10;
      animal.stage = stageFor(animal.edadDias, sp);
      animal.sexo = i % 2 === 0 ? 'f' : 'm';
      animal.habilidades = makeSkills(rng, animal.edadDias, animal.stage);
      animal.rol = assignRole(animal, rng);
      animal.inventario.comida = Math.max(animal.inventario.comida, 2);
    }
    world.animales.push(animal);
  }
  linkInitialRelationships(world, rng);
  logEvent(world, 'mundo', `El mundo despierta con ${world.animales.length} animales.`);
  return world;
}

export function rel(a: Animal, b: Animal): Relationship {
  const existing = a.relaciones[b.id];
  if (existing) return existing;
  const created = defaultRelationship();
  a.relaciones[b.id] = created;
  return created;
}

function updateRel(a: Animal, b: Animal, delta: Partial<Relationship>): void {
  const ab = rel(a, b);
  const ba = rel(b, a);
  for (const key of Object.keys(delta) as (keyof Relationship)[]) {
    const value = delta[key] ?? 0;
    ab[key] = key === 'familiaridad' ? clamp100(ab[key] + value) : clampRel(ab[key] + value);
    ba[key] = key === 'familiaridad' ? clamp100(ba[key] + value) : clampRel(ba[key] + value);
  }
}

export function remember(animal: Animal, world: World, memory: Omit<Memory, 'dia'>): void {
  const pos = animalPosition3D(animal);
  const resultado = memory.resultado ?? (memory.impacto > 0 ? 'exito' : memory.impacto < 0 ? 'fallo' : 'neutral');
  const donde = memory.donde ?? memory.ubicacion ?? animal.ubicacion;
  const que = memory.que ?? memory.tipo;
  animal.memoria.push({
    dia: world.dia,
    minuto: world.minuto,
    ...memory,
    resultado,
    donde,
    que,
    ubicacion: memory.ubicacion ?? donde,
    posicion: [pos.x, pos.y, pos.z],
  });
  if (animal.memoria.length > MAX_MEMORY) {
    // Conserva recientes y algunos de alto impacto (memoria episódica relevante).
    const sorted = [...animal.memoria].sort((a,b)=> (Math.abs(b.impacto)+ (b.dia===world.dia?5:0)) - (Math.abs(a.impacto)+(a.dia===world.dia?5:0)));
    const keep = new Set(sorted.slice(0, MAX_MEMORY).map((m)=>m));
    animal.memoria = animal.memoria.filter((m)=>keep.has(m)).slice(-MAX_MEMORY);
  }
}

/** Propaga un rumor entre animales en la misma locación. */
export function spreadRumor(world: World, source: Animal, subjectId: string, impacto: number, texto: string): void {
  if (!subjectId || subjectId === source.id) return;
  for (const witness of world.animales) {
    if (!witness.viva || witness.id === source.id) continue;
    if (!perceive(source, witness).aware) continue;
    witness.reputacionLocal = witness.reputacionLocal ?? {};
    const prev = witness.reputacionLocal[subjectId] ?? 0;
    witness.reputacionLocal[subjectId] = clampRel(prev + impacto);
    if (Math.abs(impacto) >= 4) {
      remember(witness, world, {
        tipo: 'rumor',
        conId: subjectId,
        texto: `${source.nombre} dice: ${texto}`,
        impacto: impacto > 0 ? 1 : -1,
      });
    }
  }
}

export function logEvent(world: World, tipo: WorldEvent['tipo'], texto: string): void {
  world.eventos.push({ dia: world.dia, minuto: world.minuto, tipo, texto });
  if (world.eventos.length > MAX_EVENTS) {
    world.eventos.splice(0, world.eventos.length - MAX_EVENTS);
  }
}

function living(world: World): Animal[] {
  const c = (world as any)._aliveCache as { dia: number; minuto: number; arr: Animal[] } | undefined;
  if (c && c.dia === world.dia && c.minuto === world.minuto) return c.arr;
  const arr = world.animales.filter((a) => a.viva);
  (world as any)._aliveCache = { dia: world.dia, minuto: world.minuto, arr };
  return arr;
}

function invalidateAliveCache(world: World): void {
  delete (world as any)._aliveCache;
}

export function isAdult(animal: Animal): boolean {
  return animal.stage === 'adulto' || animal.stage === 'anciano';
}

export function isRelated(a: Animal, b: Animal): boolean {
  if (a.id === b.id) return true;
  if (a.padresIds.includes(b.id) || b.padresIds.includes(a.id)) return true;
  return a.padresIds.some((p) => b.padresIds.includes(p));
}

export function areRelated(a: Animal, b: Animal): boolean {
  return isRelated(a, b);
}

export type SocialState =
  | 'pareja'
  | 'familia'
  | 'enemigo'
  | 'rival'
  | 'exiliado'
  | 'aprendiz'
  | 'mentor'
  | 'mejor_amigo'
  | 'amigo'
  | 'conocido'
  | 'neutral';

/** Estado social legible a partir de los números y la memoria. */
export function relationshipState(a: Animal, b: Animal): SocialState {
  const r = rel(a, b);
  if (a.parejaId === b.id && b.parejaId === a.id) return 'pareja';
  if (isRelated(a, b)) return 'familia';
  if (r.rencor >= 60) return 'enemigo';
  if (a.reputacion <= -60 && r.afecto <= -30) return 'exiliado';
  if (r.rencor >= 25) return 'rival';
  if (a.memoria.some((m) => m.tipo === 'aprendizaje' && m.conId === b.id)) return 'aprendiz';
  if (b.memoria.some((m) => m.tipo === 'aprendizaje' && m.conId === a.id)) return 'mentor';
  if (r.afecto >= 60 && r.confianza >= 40) return 'mejor_amigo';
  if (r.afecto >= 25) return 'amigo';
  if (r.familiaridad >= 20) return 'conocido';
  return 'neutral';
}

function distanceLocation(a: LocationId, b: LocationId): number {
  const la = LOCATIONS[a];
  const lb = LOCATIONS[b];
  return Math.hypot(la.x - lb.x, la.y - lb.y);
}

function nearest(_world: World, animal: Animal, candidates: Animal[]): Animal | null {
  let best: Animal | null = null;
  let bestD = Infinity;
  for (const c of candidates) {
    const d = distanceLocation(animal.ubicacion, c.ubicacion);
    if (d < bestD || (d === bestD && best && c.id.localeCompare(best.id) < 0)) {
      best = c;
      bestD = d;
    }
  }
  return best;
}

function biomeFitness(world: World, animal: Animal): number {
  const biome = biomeForLocation(animal.ubicacion);
  const clima = climateForLocation(world, animal.ubicacion);
  const res = animal.genes.resistencia / 100;
  const vel = animal.genes.velocidad / 100;
  const salud = animal.genes.salud / 100;
  const size = animal.fenotipo?.escala ?? 1;
  let score = res * 0.35 + salud * 0.25 + vel * 0.15 + (animal.aprendizaje?.fitness ?? 0) * 0.25;
  if (biome.id === 'montana' || biome.id === 'taiga' || clima === 'frio' || clima === 'nieve') score += (res * 0.2 + Math.max(0, size - 1) * 0.1);
  if (biome.id === 'sabana' || clima === 'sequia' || clima === 'ola_calor') score += (res * 0.15 + (1 - Math.abs(size - 1)) * 0.05);
  if (biome.id === 'humedal' || biome.id === 'bosque-templado') score += (salud * 0.1 + vel * 0.05);
  return Math.max(0, Math.min(2, score));
}

function findMate(world: World, animal: Animal): Animal | null {
  if (!isAdult(animal) || animal.salud.embarazoDias > 0) return null;
  const eligible = (other: Animal) =>
    other.id !== animal.id &&
    other.sexo !== animal.sexo &&
    isAdult(other) &&
    other.salud.embarazoDias === 0 &&
    !isRelated(animal, other);
  // P5: prioriza el mismo lugar para no ordenar todo el mundo en cada decisión.
  const local = world.animales.filter((other) => other.viva && other.ubicacion === animal.ubicacion && eligible(other));
  const candidates = local.length ? local : living(world).filter(eligible);
  if (!candidates.length) return null;
  // Selección por aptitud al bioma actual + cercanía.
  const here = animal.ubicacion;
  let best: Animal | null = null;
  let bestS = -Infinity;
  for (const c of candidates) {
    const da = Math.abs((LOCATIONS[here].x ?? 0) - (LOCATIONS[c.ubicacion].x ?? 0)) + Math.abs((LOCATIONS[here].y ?? 0) - (LOCATIONS[c.ubicacion].y ?? 0));
    const s = biomeFitness(world, c) + (c.ubicacion === here ? 0.2 : 0) - da * 0.01;
    if (s > bestS) { bestS = s; best = c; }
  }
  return best;
}

function findInjured(world: World, animal: Animal): Animal | null {
  return nearest(
    world,
    animal,
    living(world).filter(
      (other) =>
        other.id !== animal.id &&
        (other.salud.heridas > 25 || other.salud.infeccion > 20 || other.salud.vida < 60),
    ),
  );
}

function findYoung(world: World, animal: Animal): Animal | null {
  return nearest(
    world,
    animal,
    living(world).filter((other) => other.id !== animal.id && other.stage === 'cria'),
  );
}

function findStudent(world: World, animal: Animal): Animal | null {
  return nearest(
    world,
    animal,
    living(world).filter(
      (other) =>
        other.id !== animal.id &&
        (other.stage === 'cria' || other.stage === 'juvenil') &&
        !isRelated(animal, other),
    ),
  );
}

function findRival(world: World, animal: Animal): Animal | null {
  const candidates = living(world).filter((other) => {
    if (other.id === animal.id) return false;
    const r = rel(animal, other);
    return r.rencor >= 30 || r.miedo >= 40;
  });
  return nearest(world, animal, candidates);
}

function findThiefTarget(world: World, animal: Animal): Animal | null {
  return nearest(
    world,
    animal,
    living(world).filter(
      (other) => other.id !== animal.id && other.inventario.comida > 0 && other.ubicacion === animal.ubicacion,
    ),
  );
}

function foodAvailable(world: World, animal: Animal): boolean {
  if (animal.inventario.comida > 0) return true;
  const loc = LOCATIONS[animal.ubicacion];
  const scarcity = world.reglas.escasez / 100;
  const res = (world.recursosUbicacion?.[animal.ubicacion] ?? loc.recursos) as any;
  const expected = (res.comida ?? 0) * (1 - scarcity);
  const presas = (res.presas ?? 0) * (1 - scarcity);
  // Herbívoros pastan fácil; omnívoros también; carnívoros dependen de presas/carroña.
  if (animal.especie === 'conejo' || animal.especie === 'ciervo' || animal.especie === 'castor') return expected > 12;
  if (SPECIES[animal.especie].dieta === 'omnivoro') return expected > 18 || presas > 20;
  return presas > 18 || expected > 35;
}

function actionDuration(action: SimActionId): number {
  switch (action) {
    case 'dormir':
      return 30;
    case 'descansar':
      return 12;
    case 'recolectar':
    case 'construir':
    case 'explorar':
      return 7;
    case 'cazar':
      return 8;
    case 'socializar':
    case 'jugar':
    case 'cuidar':
    case 'curar':
    case 'ensenar':
    case 'cortejar':
    case 'intercambiar':
    case 'esconderse':
    case 'defender':
    case 'pedir_ayuda':
    case 'mediar':
      return 5;
    case 'comer':
    case 'beber':
    case 'pelear':
    case 'robar':
      return 2;
    default:
      return 3;
  }
}

function targetFor(world: World, animal: Animal, action: SimActionId): Animal | null {
  switch (action) {
    case 'socializar':
    case 'jugar':
      return nearest(
        world,
        animal,
        living(world).filter((other) => other.id !== animal.id && other.stage !== 'cria'),
      );
    case 'cuidar':
      return findInjured(world, animal) ?? findYoung(world, animal);
    case 'curar':
      return animal.salud.heridas > 20 || animal.salud.vida < 70
        ? animal
        : findInjured(world, animal);
    case 'ensenar':
      return findStudent(world, animal);
    case 'cortejar':
      return findMate(world, animal);
    case 'pelear':
      return findRival(world, animal);
    case 'robar':
      return findThiefTarget(world, animal);
    default:
      return null;
  }
}

interface Candidate {
  action: SimActionId;
  target: Animal | null;
  score: number;
}

export function climateForLocation(world: World, location: LocationId): World['reglas']['clima'] {
  return (world.climaRegional?.[location] ?? world.reglas.clima) as World['reglas']['clima'];
}

function candidate(_animal: Animal, action: SimActionId, score: number, target: Animal | null = null): Candidate {
  return { action, target, score: Math.max(0, score) };
}

/** Puntúa todas las acciones disponibles. Exportado para el inspector y tests. */
/** Entradas de la red neuronal: necesidades, salud, personalidad y noche. */
export function brainInputsFor(
  world: World,
  animal: Animal,
  perceptionIndex?: SpatialHashGrid,
  byId?: Map<string, Animal>,
): number[] {
  const n = animal.necesidades;
  const h = animal.salud;
  const p = animal.personalidad;
  const night = world.minuto >= 20 * 60 || world.minuto < 6 * 60;
  const perceived = countPerceived(animal, world.animales, perceptionIndex, byId).visible;
  const resources = Math.min(1, (animal.inventario.comida + animal.inventario.materiales + animal.inventario.medicina) / 5);
  const risk = LOCATIONS[animal.ubicacion].riesgo;
  const recentMemory = animal.memoria.length > 0
    ? clamp01(animal.memoria[animal.memoria.length - 1].impacto / 10 + 0.5)
    : 0.5;
  const local = world.recursosUbicacion?.[animal.ubicacion];
  const localFood = Math.min(1, (local?.comida ?? 0) / 100);
  const atWater = animal.ubicacion === 'rio' || animal.ubicacion === 'rio2' ? 1 : 0;
  const localClimate = climateForLocation(world, animal.ubicacion);
  const climateStress = ['lluvia', 'sequia', 'frio', 'nieve', 'ola_calor', 'ola_frio', 'tormenta', 'niebla'].includes(localClimate) || world.catastrofe ? 1 : 0;
  const seasonStress = world.estacion === 'invierno' ? 1 : world.estacion === 'verano' ? 0.6 : 0.2;
  const ageNorm = clamp01(animal.edadDias / Math.max(1, SPECIES[animal.especie].esperanzaDias));
  const repro = animal.salud.embarazoDias > 0 ? 1 : (animal.parejaId ? 0.5 : 0);
  return [
    n.hambre / 100,
    n.sed / 100,
    n.sueno / 100,
    n.seguridad / 100,
    n.social / 100,
    h.vida / 100,
    p.curiosidad / 100,
    p.agresividad / 100,
    p.sociabilidad / 100,
    night ? 1 : 0,
    h.fatiga / 100,
    h.dolor / 100,
    h.heridas / 100,
    p.empatia / 100,
    p.prudencia / 100,
    p.diligencia / 100,
    resources,
    Math.min(1, risk * 2),
    Math.min(1, perceived / 10),
    recentMemory,
    localFood,
    atWater,
    climateStress,
    seasonStress,
    clamp01(h.infeccion / 100),
    ageNorm,
    repro,
    clamp01(world.refugio / 100),
  ];
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function summarizeLearning(world: World): {
  conAprendizaje: number;
  promedio: number;
  baseline: number | null;
  mejora: number | null;
  mejorados: number;
  empeorados: number;
} {
  const vivos = world.animales.filter((a) => a.viva && (a.aprendizaje?.totalUpdates ?? 0) > 0);
  if (vivos.length === 0) return { conAprendizaje: 0, promedio: 0, baseline: null, mejora: null, mejorados: 0, empeorados: 0 };
  const promedio = vivos.reduce((s, a) => s + (a.aprendizaje?.averageReward ?? 0), 0) / vivos.length;
  const withBase = vivos.filter((a) => a.aprendizaje?.baselineAverageReward !== undefined);
  const baseline = withBase.length
    ? withBase.reduce((s, a) => s + (a.aprendizaje?.baselineAverageReward ?? 0), 0) / withBase.length
    : null;
  let mejorados = 0;
  let empeorados = 0;
  for (const a of withBase) {
    const delta = (a.aprendizaje?.averageReward ?? 0) - (a.aprendizaje?.baselineAverageReward ?? 0);
    if (delta > 0.001) mejorados += 1;
    else if (delta < -0.001) empeorados += 1;
  }
  return {
    conAprendizaje: vivos.length,
    promedio,
    baseline,
    mejora: baseline === null ? null : promedio - baseline,
    mejorados,
    empeorados,
  };
}

export function scoreActions(
  world: World,
  animal: Animal,
  perceptionIndex?: SpatialHashGrid,
  byId?: Map<string, Animal>,
): Candidate[] {
  const n = animal.necesidades;
  const p = animal.personalidad;
  const s = animal.habilidades;
  const h = animal.salud;
  const scarcity = world.reglas.escasez / 100;
  const violence = world.reglas.agresividad / 100;
  const night = world.minuto >= 20 * 60 || world.minuto < 6 * 60;
  const list: Candidate[] = [];

  const hungerUrgency = n.hambre > 70 ? (n.hambre - 70) * 2.2 : 0;
  const thirstUrgency = n.sed > 70 ? (n.sed - 70) * 2.4 : 0;
  const lifeUrgency = h.vida < 45 ? (45 - h.vida) * 1.5 : 0;
  const hasFoodHere = foodAvailable(world, animal);
  if (hasFoodHere) {
    list.push(candidate(animal, 'comer', n.hambre * 1.9 + (animal.inventario.comida > 0 ? 24 : 14) + hungerUrgency));
  } else if (n.hambre > 35) {
    // Ir a buscar comida a otra zona (el movimiento lo lleva a una ubicación con recursos).
    list.push(candidate(animal, 'comer', n.hambre * 1.35 + hungerUrgency + (animal.inventario.comida > 0 ? 18 : 0)));
    list.push(candidate(animal, 'explorar', n.hambre * 0.5 + p.curiosidad * 0.15));
  }
  list.push(candidate(animal, 'beber', n.sed * 1.95 + (animal.ubicacion === 'rio' || animal.ubicacion === 'rio2' ? 18 : 4) + thirstUrgency));
  list.push(
    candidate(
      animal,
      'dormir',
      n.sueno * 1.1 + h.fatiga * 0.45 + (animal.ubicacion === 'cueva' || animal.ubicacion === 'cueva2' ? 14 : 0) - n.seguridad * 0.15 + (night ? 28 : 0) - hungerUrgency * 0.2 - thirstUrgency * 0.2,
    ),
  );
  list.push(candidate(animal, 'descansar', h.fatiga * 0.4 + h.heridas * 0.6 + (100 - h.vida) * 0.25 + lifeUrgency * 0.3 - hungerUrgency * 0.15));

  if (animal.especie !== 'lobo' && animal.especie !== 'buho') {
    list.push(
      candidate(
        animal,
        'recolectar',
        14 + p.diligencia * 0.2 + s.recoleccion * 0.22 + scarcity * 28 - n.hambre * 0.18,
      ),
    );
  }
  if (SPECIES[animal.especie].dieta !== 'herbivoro') {
    list.push(
      candidate(
        animal,
        'cazar',
        10 + p.agresividad * 0.2 + s.caza * 0.28 + n.hambre * 0.3 + scarcity * 20 - h.heridas * 0.3,
      ),
    );
  }
  list.push(
    candidate(
      animal,
      'construir',
      world.refugio < 85 ? 8 + p.diligencia * 0.2 + s.construccion * 0.22 : 2,
      null,
    ),
  );

  const socialTarget = targetFor(world, animal, 'socializar');
  if (socialTarget) {
    list.push(candidate(animal, 'socializar', n.social * 1.15 + p.sociabilidad * 0.28, socialTarget));
    list.push(candidate(animal, 'jugar', n.social * 0.75 + p.sociabilidad * 0.2 + (100 - h.fatiga) * 0.1, socialTarget));
  }
  const careTarget = targetFor(world, animal, 'cuidar');
  if (careTarget) {
    list.push(candidate(animal, 'cuidar', 18 + p.empatia * 0.42 + n.social * 0.12, careTarget));
  }
  const healTarget = targetFor(world, animal, 'curar');
  if (healTarget) {
    list.push(
      candidate(
        animal,
        'curar',
        (animal.inventario.medicina > 0 ? 12 : 0) + p.empatia * 0.25 + s.medicina * 0.4 + (healTarget === animal ? h.heridas * 0.5 : 12),
        healTarget,
      ),
    );
  }
  const student = targetFor(world, animal, 'ensenar');
  if (student && s.ensenanza > 20) {
    list.push(candidate(animal, 'ensenar', 8 + s.ensenanza * 0.3 + p.empatia * 0.15, student));
  }
  const mate = targetFor(world, animal, 'cortejar');
  if (mate) {
    const r = rel(animal, mate);
    // Impulso reproductivo real: la conducta de cortejo compite cuando el bienestar
    // básico está cubierto, hay vínculo y la estación favorece la cría.
    const seasonBonus =
      world.estacion === 'primavera' ? 32 :
      world.estacion === 'verano' ? 14 :
      world.estacion === 'otono' ? 4 : -14;
    const wellbeing =
      (100 - n.hambre) * 0.32 +
      (100 - n.sed) * 0.26 +
      (100 - n.sueno) * 0.12 +
      h.vida * 0.16;
    const bond = r.atraccion * 0.6 + r.afecto * 0.3 + r.familiaridad * 0.15;
    const fertility = animal.genes.fertilidad * 0.22;
    const room = world.animales.length < 160 ? 10 : 0;
    list.push(
      candidate(
        animal,
        'cortejar',
        12 + seasonBonus + wellbeing + bond + fertility + (world.reglas.natalidad / 100) * 18 + room,
        mate,
      ),
    );
  }
  const rival = targetFor(world, animal, 'pelear');
  if (rival) {
    const r = rel(animal, rival);
    list.push(candidate(animal, 'pelear', 8 + p.agresividad * 0.3 + s.combate * 0.2 + r.rencor * 0.35 + violence * 25 - p.prudencia * 0.15, rival));
  }
  const thiefTarget = targetFor(world, animal, 'robar');
  if (thiefTarget && n.hambre > 45) {
    list.push(
      candidate(
        animal,
        'robar',
        10 + n.hambre * 0.3 + (100 - p.empatia) * 0.15 + scarcity * 15 - p.prudencia * 0.2,
        thiefTarget,
      ),
    );
  }
  if (animal.inventario.comida > 1 || animal.inventario.materiales > 1 || animal.inventario.medicina > 0) {
    list.push(
      candidate(
        animal,
        'intercambiar',
        5 + p.diligencia * 0.18 + p.sociabilidad * 0.12 + (animal.ubicacion === 'mercado' ? 8 : 0),
      ),
    );
  }
  // Esconderse: útil con riesgo o miedo.
  if (LOCATIONS[animal.ubicacion].riesgo > 0.15 || n.seguridad > 55) {
    list.push(
      candidate(
        animal,
        'esconderse',
        6 + (100 - n.seguridad) * 0.35 + p.prudencia * 0.2 - p.agresividad * 0.1,
      ),
    );
  }
  // Defender: roles guardian/cazador o territorio con riesgo.
  if (animal.rol === 'guardian' || animal.rol === 'cazador' || animal.ubicacion === 'caza') {
    list.push(
      candidate(
        animal,
        'defender',
        5 + s.combate * 0.3 + p.agresividad * 0.2 + LOCATIONS[animal.ubicacion].riesgo * 20,
      ),
    );
  }
  // Pedir ayuda: si está herido o enfermo y hay alguien empático cerca.
  const helper = living(world).find(
    (other) =>
      other.id !== animal.id &&
      other.ubicacion === animal.ubicacion &&
      other.personalidad.empatia > 40 &&
      other.salud.vida > 60,
  );
  if (helper && (animal.salud.vida < 70 || animal.salud.heridas > 15 || animal.salud.infeccion > 15)) {
    list.push(candidate(animal, 'pedir_ayuda', 14 + (100 - animal.salud.vida) * 0.45, helper));
  }
  // Mediar: si hay conflicto en la misma locación.
  const rivalForMediation = living(world).find(
    (other) =>
      other.id !== animal.id &&
      other.ubicacion === animal.ubicacion &&
      (rel(animal, other).rencor > 20 || other.relaciones[animal.id]?.rencor > 20) &&
      s.mediacion > 20,
  );
  if (rivalForMediation) {
    list.push(candidate(animal, 'mediar', 7 + s.mediacion * 0.35 + p.empatia * 0.2, rivalForMediation));
  }
  const locRes = world.recursosUbicacion?.[animal.ubicacion];
  const foodPressure = 1 - clamp01((locRes?.comida ?? 0) / 80);
  const waterPressure = 1 - clamp01((locRes?.agua ?? 0) / 80);
  const dangerPressure = clamp01((n.seguridad / 100) * 0.6 + (LOCATIONS[animal.ubicacion].riesgo ?? 0) * 0.8);
  const ecoPressure = foodPressure * 0.4 + waterPressure * 0.35 + dangerPressure * 0.25;
  list.push(candidate(animal, 'explorar', 8 + p.curiosidad * 0.32 + (100 - n.seguridad) * 0.08 + ecoPressure * 28 - (night ? 18 : 0)));
  list.push(candidate(animal, 'deambular', 3 + p.curiosidad * 0.08 + ecoPressure * 6));

  // Cada animal tiene su propia red neuronal. Sus salidas sesgan la utilidad
  // sin sustituir las necesidades ni las relaciones.
  const brainOutputs = evaluateBrain(animal.cerebro, brainInputsFor(world, animal, perceptionIndex, byId));
  const minU = list.reduce((m, c) => Math.min(m, c.score), Infinity);
  const maxU = list.reduce((m, c) => Math.max(m, c.score), -Infinity);
  const rangeU = Math.max(1e-6, maxU - minU);
  const lambda = animal.aprendizaje?.lambda ?? 0.1;
  const biased = list.map((item) => {
    const index = BRAIN_OUTPUTS.indexOf(item.action as (typeof BRAIN_OUTPUTS)[number]);
    const uNorm = (item.score - minU) / rangeU;
    const q = index >= 0 ? (brainOutputs[index] ?? 0) : 0;
    // Se normaliza la utilidad antes de combinar; se reescala para conservar magnitudes.
    return { ...item, score: minU + rangeU * (uNorm + lambda * q) };
  });

  return biased.sort((a, b) => b.score - a.score || a.action.localeCompare(b.action));
}


function startAction(world: World, animal: Animal, action: SimActionId, target: Animal | null): void {
  let destination = actionLocation(world, animal, action, target);
  const nowMin = world.dia * 1440 + world.minuto;
  const avoid = animal.memoriaTrabajo?.evitarUbicacion;
  const avoidActive = avoid && (animal.memoriaTrabajo?.evitarHastaMinuto ?? 0) > nowMin;
  // Memoria de trabajo: evita volver al lugar fallido recientemente.
  if (avoidActive && destination === avoid && action !== 'dormir' && action !== 'descansar') {
    destination = actionLocation(world, animal, 'explorar', null);
    remember(animal, world, { tipo: 'plan', texto: `Evitó ${avoid} por recuerdo reciente y replanificó hacia ${destination}.`, impacto: 0, ubicacion: animal.ubicacion, resultado: 'neutral', que: 'replanificar' });
  }
  // Replanificación: si el destino crítico no tiene recurso, busca alternativa.
  if (action === 'beber') {
    const r = world.recursosUbicacion?.[destination] as any;
    if ((r?.agua ?? (destination.startsWith('rio') ? 100 : 0)) < 5) {
      const bad = destination;
      destination = actionLocation(world, animal, 'explorar', null);
      animal.memoriaTrabajo = { ...(animal.memoriaTrabajo ?? { foco: action, objetivoId: null, ubicacionObjetivo: null, amenaza: 0, recurso: 0, nota: '', hastaMinuto: nowMin + 30 }), evitarUbicacion: bad, evitarHastaMinuto: nowMin + 120, nota: `sin agua en ${bad}`.slice(0, 80) };
      remember(animal, world, { tipo: 'sin_agua', texto: `Replanificó: sin agua en destino, va a ${destination}.`, impacto: -1, ubicacion: animal.ubicacion, resultado: 'fallo', que: 'planificar' });
    }
  }
  if (action === 'comer' && !foodAvailable(world, animal)) {
    const r = world.recursosUbicacion?.[destination] as any;
    if ((r?.comida ?? 0) < 5 && animal.inventario.comida <= 0) {
      const bad = destination;
      destination = actionLocation(world, animal, 'recolectar', null);
      animal.memoriaTrabajo = { ...(animal.memoriaTrabajo ?? { foco: action, objetivoId: null, ubicacionObjetivo: null, amenaza: 0, recurso: 0, nota: '', hastaMinuto: nowMin + 30 }), evitarUbicacion: bad, evitarHastaMinuto: nowMin + 120, nota: `sin comida en ${bad}`.slice(0, 80) };
      remember(animal, world, { tipo: 'sin_comida', texto: `Replanificó: sin comida, va a recolectar en ${destination}.`, impacto: -1, ubicacion: animal.ubicacion, resultado: 'fallo', que: 'planificar' });
      const route2 = findRoute3D(animal.ubicacion, destination, animal.especie);
      animal.objetivoId = null;
      if (route2.length <= 1) { animal.accion = 'recolectar'; animal.accionRestante = actionDuration('recolectar'); animal.plan = null; }
      else { animal.plan = { accion: 'recolectar', objetivoId: null, ruta: route2.slice(1) }; animal.accion = 'deambular'; animal.accionRestante = 1; }
      return;
    }
  }
  const route = findRoute3D(animal.ubicacion, destination, animal.especie);
  animal.objetivoId = target?.id ?? null;
  if (route.length <= 1) {
    animal.accion = action;
    animal.accionRestante = actionDuration(action);
    animal.plan = null;
    if (action === 'dormir') animal.necesidades.seguridad = clamp100(animal.necesidades.seguridad - 10);
  } else {
    // Plan de varios pasos: viaja por las locaciones intermedias antes de actuar.
    animal.plan = { accion: action, objetivoId: target?.id ?? null, ruta: route.slice(1) };
    animal.accion = 'deambular';
    animal.accionRestante = 1;
  }
}

function consumeFood(animal: Animal): boolean {
  if (animal.inventario.comida <= 0) return false;
  animal.inventario.comida -= 1;
  return true;
}

function finishAction(world: World, animal: Animal, rng: Rng): void {
  const action = animal.accion;
  if (!action) return;
  const target = animal.objetivoId ? world.animales.find((a) => a.id === animal.objetivoId) : null;
  const s = animal.habilidades;

  switch (action) {
    case 'comer': {
      if (consumeFood(animal)) {
        animal.necesidades.hambre = clamp100(animal.necesidades.hambre - 65);
        animal.necesidades.higiene = clamp100(animal.necesidades.higiene + 1);
        animal.salud.vida = clamp100(animal.salud.vida + 1);
        remember(animal, world, { tipo: 'comida', texto: 'Comió de su reserva.', impacto: 1, ubicacion: animal.ubicacion });
      } else if (foodAvailable(world, animal)) {
        const r = world.recursosUbicacion?.[animal.ubicacion];
        if (r) r.comida = Math.max(0, r.comida - 1);
        animal.necesidades.hambre = clamp100(animal.necesidades.hambre - 55);
        animal.salud.vida = clamp100(animal.salud.vida + 0.5);
        remember(animal, world, { tipo: 'comida_lugar', texto: `Encontró comida en ${animal.ubicacion}.`, impacto: 2, ubicacion: animal.ubicacion });
        // Señal local simple: otros en la zona aprenden que aquí hay comida.
        for (const o of world.animales) {
          if (o.id !== animal.id && o.viva && o.ubicacion === animal.ubicacion) {
            remember(o, world, { tipo: 'comida_lugar', texto: `Vio a ${animal.nombre} encontrar comida en ${animal.ubicacion}.`, impacto: 1, ubicacion: animal.ubicacion, conId: animal.id });
          }
        }
      } else {
        animal.necesidades.hambre = clamp100(animal.necesidades.hambre + 2);
        remember(animal, world, { tipo: 'sin_comida', texto: `No encontró comida en ${animal.ubicacion}.`, impacto: -2, ubicacion: animal.ubicacion });
        // Fallback: empujar a explorar/recolectar en siguiente decisión.
        animal.accion = 'explorar';
        animal.accionRestante = 2;
      }
      break;
    }
    case 'beber': {
      const atWater = animal.ubicacion === 'rio' || animal.ubicacion === 'rio2';
      const drought = climateForLocation(world, animal.ubicacion) === 'sequia' || world.catastrofe?.tipo === 'sequia';
      const r = world.recursosUbicacion?.[animal.ubicacion] as any;
      const aguaDisponible = r ? (r.agua ?? (atWater ? 100 : 20)) : (atWater ? 100 : 20);
      if (aguaDisponible < 5) {
        remember(animal, world, { tipo: 'sin_agua', texto: `No encontró agua en ${animal.ubicacion}.`, impacto: -3, ubicacion: animal.ubicacion, resultado: 'fallo', que: 'beber' });
        animal.accion = 'explorar';
        animal.accionRestante = 2;
        break;
      }
      const amount = atWater ? (drought ? 55 : 80) : (drought ? 25 : 45);
      const consumed = Math.min(aguaDisponible, atWater ? 8 : 4);
      if (r) r.agua = Math.max(0, aguaDisponible - consumed);
      animal.necesidades.sed = clamp100(animal.necesidades.sed - amount);
      if (atWater || aguaDisponible > 20) {
        animal.salud.vida = clamp100(animal.salud.vida + 0.5);
        remember(animal, world, { tipo: 'agua_lugar', texto: `Bebió agua en ${animal.ubicacion} (queda ${Math.round((r?.agua ?? aguaDisponible)- (r?0:consumed))}).`, impacto: 2, ubicacion: animal.ubicacion, resultado: 'exito', que: 'beber' });
      } else {
        remember(animal, world, { tipo: 'agua', texto: `Bebió poca agua en ${animal.ubicacion}.`, impacto: 0, ubicacion: animal.ubicacion, resultado: 'fallo', que: 'beber' });
        if (animal.necesidades.sed > 55) { animal.accion = 'explorar'; animal.accionRestante = 1; }
      }
      break;
    }
    case 'dormir':
      animal.necesidades.sueno = clamp100(animal.necesidades.sueno - 75);
      animal.salud.fatiga = clamp100(animal.salud.fatiga - 55);
      animal.salud.vida = clamp100(animal.salud.vida + 2);
      animal.necesidades.seguridad = clamp100(animal.necesidades.seguridad - 8);
      remember(animal, world, { tipo: 'refugio', texto: `Descansó en ${animal.ubicacion}.`, impacto: 1, ubicacion: animal.ubicacion });
      break;
    case 'descansar':
      animal.salud.fatiga = clamp100(animal.salud.fatiga - 35);
      animal.salud.vida = clamp100(animal.salud.vida + 2);
      animal.salud.dolor = clamp100(animal.salud.dolor - 6);
      break;
    case 'recolectar': {
      const r = world.recursosUbicacion?.[animal.ubicacion];
      const disponible = r ? r.comida : 20;
      const cantidad = Math.min(disponible, 1 + Math.floor(s.recoleccion / 35) + (rng() < 0.25 ? 1 : 0));
      animal.inventario.comida += cantidad;
      animal.inventario.materiales += 1;
      if (r) {
        r.comida = Math.max(0, r.comida - cantidad);
        r.materiales = Math.max(0, r.materiales - 0.5);
      }
      animal.necesidades.hambre = clamp100(animal.necesidades.hambre + 5);
      animal.salud.fatiga = clamp100(animal.salud.fatiga + 6);
      s.recoleccion = clamp100(s.recoleccion + 0.4);
      remember(animal, world, { tipo: cantidad > 0 ? 'comida_lugar' : 'sin_comida', texto: cantidad > 0 ? `Recolectó ${cantidad} comida en ${animal.ubicacion}.` : `No había qué recolectar en ${animal.ubicacion}.`, impacto: cantidad > 0 ? 2 : -2, ubicacion: animal.ubicacion });
      break;
    }
    case 'cazar': {
      const r = world.recursosUbicacion?.[animal.ubicacion] as any;
      const presas = r?.presas ?? 0;
      const abundanciaPresas = Math.min(1, presas / 40);
      const exito = 0.2 + abundanciaPresas * 0.25 + s.caza / 220 + animal.genes.fuerza / 300 - LOCATIONS[animal.ubicacion].riesgo;
      if (presas >= 6 && rng() < exito) {
        const presa = 2 + (rng() < 0.3 ? 1 : 0);
        animal.inventario.comida += presa;
        if (r) {
          r.presas = Math.max(0, (r.presas ?? 0) - (6 + rng() * 6));
          r.comida = Math.max(0, r.comida - 0.5);
        }
        animal.necesidades.hambre = clamp100(animal.necesidades.hambre + 4);
        s.caza = clamp100(s.caza + 0.6);
        remember(animal, world, { tipo: 'comida_lugar', texto: `Cazó una presa en ${animal.ubicacion}.`, impacto: 3, ubicacion: animal.ubicacion, resultado: 'exito', que: 'cazar' });
      } else {
        animal.salud.heridas = clamp100(animal.salud.heridas + 10 + rng() * 16);
        animal.salud.dolor = clamp100(animal.salud.dolor + 10);
        animal.necesidades.seguridad = clamp100(animal.necesidades.seguridad + 15);
        remember(animal, world, { tipo: presas < 6 ? 'sin_comida' : 'caza_fallida', texto: presas < 6 ? `No encontró presas en ${animal.ubicacion}.` : `Falló una cacería en ${animal.ubicacion}.`, impacto: -3, ubicacion: animal.ubicacion, resultado: 'fallo', que: 'cazar' });
        for (const o of world.animales) {
          if (o.id !== animal.id && o.viva && o.ubicacion === animal.ubicacion) {
            remember(o, world, { tipo: 'peligro', texto: `Vio cacería fallida en ${animal.ubicacion}.`, impacto: -1, ubicacion: animal.ubicacion, conId: animal.id, resultado: 'peligro', que: 'señal_peligro' });
          }
        }
      }
      animal.salud.fatiga = clamp100(animal.salud.fatiga + 12);
      break;
    }
    case 'construir':
      if (animal.inventario.materiales >= 2) {
        animal.inventario.materiales -= 2;
        world.refugio = clamp100(world.refugio + 2 + Math.floor(s.construccion / 40));
        animal.salud.fatiga = clamp100(animal.salud.fatiga + 8);
        s.construccion = clamp100(s.construccion + 0.6);
        logEvent(world, 'mundo', `${animal.nombre} reforzó el refugio.`);
      }
      break;
    case 'socializar':
      if (target?.viva) {
        const afinidad = 1 + Math.floor(animal.personalidad.sociabilidad / 40);
        updateRel(animal, target, {
          afecto: afinidad,
          confianza: 1,
          familiaridad: 3 + afinidad,
          rencor: -1,
        });
        animal.necesidades.social = clamp100(animal.necesidades.social - 35);
        target.necesidades.social = clamp100(target.necesidades.social - 18);
        remember(animal, world, { tipo: 'social', conId: target.id, texto: `Conversó con ${target.nombre}.`, impacto: 2 });
      }
      break;
    case 'jugar':
      if (target?.viva) {
        updateRel(animal, target, { afecto: 3, familiaridad: 4, miedo: -1 });
        animal.necesidades.social = clamp100(animal.necesidades.social - 30);
        target.necesidades.social = clamp100(target.necesidades.social - 20);
        animal.salud.fatiga = clamp100(animal.salud.fatiga + 4);
        target.salud.fatiga = clamp100(target.salud.fatiga + 4);
        remember(animal, world, { tipo: 'juego', conId: target.id, texto: `Jugó con ${target.nombre}.`, impacto: 3 });
      }
      break;
    case 'cuidar':
      if (target?.viva) {
        target.salud.vida = clamp100(target.salud.vida + 5);
        target.salud.dolor = clamp100(target.salud.dolor - 5);
        target.necesidades.social = clamp100(target.necesidades.social - 20);
        updateRel(animal, target, { afecto: 4, confianza: 5, familiaridad: 3 });
        animal.necesidades.social = clamp100(animal.necesidades.social - 10);
        remember(target, world, { tipo: 'cuidado', conId: animal.id, texto: `${animal.nombre} me cuidó.`, impacto: 4 });
        remember(animal, world, { tipo: 'cuidado', conId: target.id, texto: `Cuidó de ${target.nombre}.`, impacto: 2 });
      }
      break;
    case 'curar': {
      const paciente = target?.viva ? target : animal;
      if (animal.inventario.medicina > 0) animal.inventario.medicina -= 1;
      paciente.salud.heridas = clamp100(paciente.salud.heridas - (20 + s.medicina * 0.3));
      paciente.salud.infeccion = clamp100(paciente.salud.infeccion - 15);
      paciente.salud.dolor = clamp100(paciente.salud.dolor - 15);
      paciente.salud.vida = clamp100(paciente.salud.vida + 8);
      if (paciente !== animal) {
        updateRel(animal, paciente, { afecto: 3, confianza: 6, familiaridad: 2 });
        remember(paciente, world, { tipo: 'curado', conId: animal.id, texto: `${animal.nombre} me curó.`, impacto: 5 });
      }
      s.medicina = clamp100(s.medicina + 0.5);
      break;
    }
    case 'ensenar':
      if (target?.viva) {
        const skill = pick(rng, ['recoleccion', 'caza', 'construccion', 'medicina', 'combate', 'mediacion'] as const);
        target.habilidades[skill] = clamp100(target.habilidades[skill] + 2);
        s.ensenanza = clamp100(s.ensenanza + 0.4);
        updateRel(animal, target, { afecto: 2, confianza: 4, familiaridad: 3 });
        remember(target, world, { tipo: 'aprendizaje', conId: animal.id, texto: `${animal.nombre} me enseñó ${skill}.`, impacto: 4 });
        logEvent(world, 'social', `${animal.nombre} enseñó ${skill} a ${target.nombre}.`);
      }
      break;
    case 'cortejar':
      if (target?.viva && isAdult(target) && target.sexo !== animal.sexo && !isRelated(animal, target)) {
        const r = rel(animal, target);
        if (r.atraccion + r.afecto > 40 || rng() < 0.45) {
          animal.parejaId = target.id;
          target.parejaId = animal.id;
          updateRel(animal, target, { atraccion: 8, afecto: 8, confianza: 5, familiaridad: 5 });
          logEvent(world, 'social', `${animal.nombre} y ${target.nombre} formaron pareja.`);
          const madre = animal.sexo === 'f' ? animal : target;
          const padre = animal.sexo === 'm' ? animal : target;
          const climaLocal = climateForLocation(world, madre.ubicacion);
          const climaHostil = climaLocal === 'sequia' || climaLocal === 'frio' || climaLocal === 'ola_calor' || world.catastrofe;
          const aptitud = (madre.genes.fertilidad + padre.genes.fertilidad + madre.genes.resistencia + madre.genes.salud) / 400;
          const chance = (0.25 + world.reglas.natalidad / 220) * aptitud * (climaHostil ? 0.75 : 1);
          if (madre.salud.embarazoDias === 0 && rng() < chance) {
            madre.salud.embarazoDias = SPECIES[madre.especie].gestacionDias;
            remember(madre, world, { tipo: 'reproduccion', texto: `Quedó preñada en ${madre.ubicacion} (clima ${climateForLocation(world, madre.ubicacion)}).`, impacto: 3, ubicacion: madre.ubicacion, resultado: 'exito', que: 'reproduccion' });
            logEvent(world, 'nacimiento', `${madre.nombre} espera una cría.`);
          } else if (climaHostil) {
            remember(madre, world, { tipo: 'reproduccion', texto: `El clima/ambiente dificultó la reproducción en ${madre.ubicacion}.`, impacto: -1, ubicacion: madre.ubicacion, resultado: 'fallo', que: 'reproduccion' });
          }
        } else {
          updateRel(animal, target, { atraccion: 2, familiaridad: 2 });
          remember(animal, world, { tipo: 'rechazo', conId: target.id, texto: `${target.nombre} no aceptó el cortejo.`, impacto: -2 });
        }
      }
      break;
    case 'pelear':
      if (target?.viva) {
        const ataque = animal.genes.fuerza + s.combate + rng() * 40;
        const defensa = target.genes.fuerza + target.habilidades.combate + rng() * 40;
        const ganador = ataque >= defensa ? animal : target;
        const perdedor = ganador === animal ? target : animal;
        perdedor.salud.heridas = clamp100(perdedor.salud.heridas + 18 + rng() * 20);
        perdedor.salud.dolor = clamp100(perdedor.salud.dolor + 15);
        ganador.salud.heridas = clamp100(ganador.salud.heridas + 5 + rng() * 8);
        updateRel(animal, target, { afecto: -10, confianza: -15, miedo: 8, rencor: 18, familiaridad: 2 });
        animal.reputacion = clampRel(animal.reputacion - 2);
        remember(perdedor, world, { tipo: 'pelea', conId: ganador.id, texto: `Perdió una pelea contra ${ganador.nombre}.`, impacto: -6, ubicacion: animal.ubicacion, resultado: 'fallo', que: 'pelea' });
        for (const o of world.animales) {
          if (!o.viva || o.id === animal.id || o.id === target.id || o.ubicacion !== animal.ubicacion) continue;
          remember(o, world, { tipo: 'peligro', conId: ganador.id, texto: `Presenció una pelea en ${animal.ubicacion}.`, impacto: -1, ubicacion: animal.ubicacion, resultado: 'peligro', que: 'señal_peligro' });
        }
        logEvent(world, 'conflicto', `${ganador.nombre} ganó una pelea contra ${perdedor.nombre}.`);
      }
      break;
    case 'robar':
      if (target?.viva && target.inventario.comida > 0) {
        const robado = Math.min(target.inventario.comida, 1 + (rng() < 0.3 ? 1 : 0));
        target.inventario.comida -= robado;
        animal.inventario.comida += robado;
        animal.necesidades.hambre = clamp100(animal.necesidades.hambre - 12);
        updateRel(animal, target, { afecto: -8, confianza: -10, rencor: 12 });
        remember(target, world, { tipo: 'robo', conId: animal.id, texto: `${animal.nombre} me robó comida.`, impacto: -6 });
        logEvent(world, 'conflicto', `${animal.nombre} robó comida a ${target.nombre}.`);
      }
      break;
    case 'intercambiar':
      // En el mercado cambia excedentes con el almacén central.
      if (animal.inventario.comida > 1 && world.almacen.medicina > 0) {
        animal.inventario.comida -= 1;
        animal.inventario.medicina += 1;
        world.almacen.comida += 1;
        world.almacen.medicina -= 1;
        animal.necesidades.social = clamp100(animal.necesidades.social - 8);
        remember(animal, world, { tipo: 'intercambio', texto: 'Cambió comida por medicina en el mercado.', impacto: 2 });
      } else if (animal.inventario.materiales > 1 && world.almacen.comida > 1) {
        animal.inventario.materiales -= 1;
        animal.inventario.comida += 2;
        world.almacen.materiales += 1;
        world.almacen.comida -= 2;
        animal.necesidades.social = clamp100(animal.necesidades.social - 8);
        remember(animal, world, { tipo: 'intercambio', texto: 'Cambió materiales por comida en el mercado.', impacto: 2 });
      }
      break;
    case 'esconderse':
      animal.necesidades.seguridad = clamp100(animal.necesidades.seguridad - 15);
      animal.salud.fatiga = clamp100(animal.salud.fatiga + 2);
      remember(animal, world, { tipo: 'refugio', texto: `Se escondió en ${animal.ubicacion}.`, impacto: 2, ubicacion: animal.ubicacion });
      break;
    case 'defender':
      animal.habilidades.combate = clamp100(animal.habilidades.combate + 1);
      animal.necesidades.seguridad = clamp100(animal.necesidades.seguridad - 8);
      animal.salud.fatiga = clamp100(animal.salud.fatiga + 4);
      remember(animal, world, { tipo: 'defensa', texto: 'Defendió su territorio.', impacto: 2 });
      break;
    case 'pedir_ayuda':
      if (target?.viva) {
        target.salud.vida = clamp100(target.salud.vida + 6);
        target.salud.heridas = clamp100(target.salud.heridas - 4);
        target.necesidades.social = clamp100(target.necesidades.social - 5);
        animal.necesidades.seguridad = clamp100(animal.necesidades.seguridad - 10);
        remember(animal, world, { tipo: 'ayuda', conId: target.id, texto: `${target.nombre} ayudó.`, impacto: 2 });
        remember(target, world, { tipo: 'ayuda', conId: animal.id, texto: `Ayudé a ${animal.nombre}.`, impacto: 2 });
        spreadRumor(world, target, target.id, 4, `${target.nombre} ayudó a ${animal.nombre}.`);
      }
      break;
    case 'mediar':
      if (target?.viva) {
        const r1 = rel(animal, target);
        const r2 = rel(target, animal);
        r1.rencor = clampRel(r1.rencor - 8);
        r2.rencor = clampRel(r2.rencor - 8);
        const otherRival = world.animales.find(
          (o) => o.viva && o.id !== animal.id && o.id !== target.id && o.ubicacion === animal.ubicacion && rel(target, o).rencor > 20,
        );
        if (otherRival) {
          const rt = rel(target, otherRival);
          const ro = rel(otherRival, target);
          rt.rencor = clampRel(rt.rencor - 8);
          ro.rencor = clampRel(ro.rencor - 8);
        }
        animal.habilidades.mediacion = clamp100(animal.habilidades.mediacion + 1);
        remember(animal, world, { tipo: 'mediacion', conId: target.id, texto: `Medié un conflicto con ${target.nombre}.`, impacto: 2 });
        spreadRumor(world, animal, animal.id, 3, `${animal.nombre} medió un conflicto.`);
      }
      break;
    case 'explorar':
      animal.necesidades.seguridad = clamp100(animal.necesidades.seguridad + 8);
      animal.salud.fatiga = clamp100(animal.salud.fatiga + 3);
      if (rng() < 0.3) {
        animal.inventario.materiales += 1;
        remember(animal, world, { tipo: 'hallazgo', texto: 'Encontró materiales explorando.', impacto: 2 });
      }
      break;
    case 'deambular':
      animal.salud.fatiga = clamp100(animal.salud.fatiga + 1);
      break;
  }

  if (target && target.id !== animal.id) {
    if (action === 'robar') spreadRumor(world, animal, animal.id, -8, `${animal.nombre} robó comida.`);
    if (action === 'curar' || action === 'cuidar') spreadRumor(world, animal, animal.id, 5, `${animal.nombre} ayudó a otro.`);
    if (action === 'ensenar') spreadRumor(world, animal, animal.id, 4, `${animal.nombre} enseñó a otro.`);
    if (action === 'pelear') spreadRumor(world, animal, animal.id, -6, `${animal.nombre} peleó.`);
  }

  // Aprendizaje individual: refuerza o debilita la decisión según el resultado.
  const learning = animal.aprendizaje;
  const pending = learning?.pending;
  if (learning && pending && pending.action === action) {
    const dn = pending.prevNeeds.hambre - animal.necesidades.hambre;
    const ds = pending.prevNeeds.sed - animal.necesidades.sed;
    const dsu = pending.prevNeeds.sueno - animal.necesidades.sueno;
    const dsec = pending.prevNeeds.seguridad - animal.necesidades.seguridad;
    const dsoc = pending.prevNeeds.social - animal.necesidades.social;
    const dvida = animal.salud.vida - pending.prevVida;
    const dheridas = pending.prevHeridas - animal.salud.heridas;
    const w = learning.rewardWeights ?? { necesidades: 1, vida: 1, heridas: 1 };
    let reward =
      ((dn + ds + dsu + dsec + dsoc) / 500) * w.necesidades + (dvida / 100) * w.vida + (dheridas / 100) * w.heridas;
    // Adaptación ambiental: sobrevivir con estabilidad en condiciones duras refuerza conducta.
    const harsh = (climateForLocation(world, animal.ubicacion) !== 'templado' ? 0.15 : 0)
      + (world.catastrofe ? 0.2 : 0)
      + (world.estacion === 'invierno' ? 0.1 : 0)
      + (world.estacion === 'verano' ? 0.05 : 0);
    const stable = (animal.necesidades.hambre < 60 && animal.necesidades.sed < 60 && animal.salud.vida > 55) ? 1 : -0.5;
    reward += harsh * 0.15 * stable;
    if (harsh > 0 && (action === 'esconderse' || action === 'dormir' || action === 'descansar') && animal.salud.vida > 50) {
      reward += 0.03;
    }
    // Atribución social (P3): si la acción vino de imitación y salió bien, refuerza.
    if (learning.pendingImitation && learning.pendingImitation === action && reward > 0) {
      reward = Math.min(1, reward + 0.05);
    }
    if (learning.pendingImitation && learning.pendingImitation === action && reward < 0) {
      reward = Math.max(-1, reward - 0.02);
    }
    learning.pendingImitation = undefined;
    if (!Number.isFinite(reward)) reward = 0;
    reward = Math.max(-1, Math.min(1, reward));
    // Estado siguiente y valor máximo para TD con descuento.
    const nextInputs = brainInputsFor(world, animal);
    const nextOutputs = evaluateBrain(animal.cerebro, nextInputs);
    const maxNext = nextOutputs.reduce((m, v) => Math.max(m, v), 0);
    const gamma = learning.gamma ?? 0.7;
    const target = reward + gamma * maxNext;
    const adaptRate = Math.min(0.08, (learning.learningRate ?? 0.03) + (harsh > 0 ? 0.01 : 0));
    if (pending.actionIndex >= 0) {
      animal.cerebro = trainBrain(animal.cerebro, pending.inputs, pending.actionIndex, target, adaptRate);
    }
    // Buffer circular de experiencias + replay (P3): reutiliza experiencias pasadas.
    if (learning.memoria) {
      learning.memoria.push({ entradas: pending.inputs, accion: pending.actionIndex, recompensa: reward, siguiente: nextInputs });
      if (learning.memoria.length > (learning.capacidadMemoria ?? 32)) learning.memoria.shift();
      const mem = learning.memoria;
      if (mem.length >= 4) {
        const replayRate = Math.max(0.005, adaptRate * 0.35);
        // muestreo determinista (sin RNG global): 2 experiencias
        const idxA = (world.dia * 1440 + world.minuto + animal.id.length) % mem.length;
        const idxB = (idxA * 7 + 3) % mem.length;
        for (const idx of [idxA, idxB]) {
          const e = mem[idx];
          if (!e || e.accion < 0) continue;
          const nextOut = evaluateBrain(animal.cerebro, e.siguiente);
          const maxN = nextOut.reduce((m, v) => Math.max(m, v), 0);
          const t = e.recompensa + gamma * maxN;
          animal.cerebro = trainBrain(animal.cerebro, e.entradas, e.accion, t, replayRate);
        }
      }
    }
    learning.totalUpdates += 1;
    learning.totalReward += reward;
    learning.averageReward = learning.totalReward / Math.max(1, learning.totalUpdates);
    if (learning.baselineAverageReward === undefined && learning.totalUpdates >= 10) {
      learning.baselineAverageReward = learning.averageReward;
    }
    learning.fitness = clamp01(learning.fitness * 0.98 + (reward + 1) * 0.01);
    learning.pending = null;
  }

  animal.accion = null;
  animal.accionRestante = 0;
  animal.objetivoId = null;
}

function survivalOverride(world: World, animal: Animal): Candidate | null {
  const n = animal.necesidades; const h = animal.salud;
  // Prioridad explícita: agua > comida > refugio/descanso > salud
  if (n.sed > 82) return { action: 'beber', score: 999, target: null };
  if (n.hambre > 85 && (animal.inventario.comida > 0 || foodAvailable(world, animal))) return { action: 'comer', score: 998, target: null };
  if (n.hambre > 88) return { action: 'recolectar', score: 997, target: null };
  if (h.vida < 25 || h.heridas > 60 || n.seguridad > 88) return { action: 'esconderse', score: 996, target: null };
  if (n.sueno > 90 || h.fatiga > 88) return { action: 'dormir', score: 995, target: null };
  return null;
}

function leaderScore(_world: World, a: Animal): number {
  const fit = a.aprendizaje?.fitness ?? 0;
  const surv = a.salud.vida / 100;
  const res = (100 - a.necesidades.hambre - a.necesidades.sed) / 200;
  const social = (a.reputacion + 100) / 200;
  const age = a.stage === 'adulto' ? 0.15 : a.stage === 'anciano' ? 0.05 : 0;
  return fit * 0.35 + surv * 0.25 + Math.max(0, res) * 0.2 + Math.max(0, social) * 0.1 + age;
}

function pickLeader(world: World, animal: Animal): Animal | null {
  let best: Animal | null = null;
  let bestScore = -Infinity;
  for (const o of living(world)) {
    if (o.id === animal.id || o.especie !== animal.especie) continue;
    const rel = animal.relaciones[o.id];
    const known = o.ubicacion === animal.ubicacion || (rel && (rel.confianza > 5 || rel.familiaridad > 10 || rel.afecto > 5));
    if (!known) continue;
    const s = leaderScore(world, o) + (o.ubicacion === animal.ubicacion ? 0.1 : 0);
    if (s > bestScore) { bestScore = s; best = o; }
  }
  return best;
}

function socialLearningTarget(world: World, animal: Animal): { location: LocationId; name: string; id: string; kind: 'comida'|'agua'; leaderId?: string; imitateAction?: SimActionId } | null {
  const hungry = animal.necesidades.hambre > 60;
  const thirsty = animal.necesidades.sed > 60;
  if (!hungry && !thirsty) return null;
  // Observación explícita: seguir líder exitoso del mismo grupo/especie.
  const leader = pickLeader(world, animal);
  if (leader) {
    for (let i = leader.memoria.length - 1; i >= Math.max(0, leader.memoria.length - 16); i--) {
      const m = leader.memoria[i];
      const ok = (thirsty ? (m.tipo === 'agua_lugar' || m.tipo === 'agua') : (m.tipo === 'comida_lugar' || m.tipo === 'comida' || m.tipo === 'caza')) && (m.impacto ?? 0) > 0 && m.ubicacion;
      if (ok && m.ubicacion) {
        const imitateAction = (m.tipo === 'caza' ? 'cazar' : thirsty ? 'beber' : 'comer') as SimActionId;
        return { location: m.ubicacion, name: leader.nombre, id: leader.id, kind: thirsty ? 'agua' : 'comida', leaderId: leader.id, imitateAction };
      }
    }
    if (leader.ubicacion === animal.ubicacion && ((hungry && leader.inventario.comida > 1) || (thirsty && leader.ubicacion.startsWith('rio')))) {
      return { location: leader.ubicacion, name: leader.nombre, id: leader.id, kind: thirsty ? 'agua' : 'comida', leaderId: leader.id, imitateAction: thirsty ? 'beber' : 'comer' };
    }
  }
  // Fallback: cualquier conocido cercano (limitado para no escanear todo el mundo).
  let checked = 0;
  for (const o of living(world)) {
    if (o.id === animal.id) continue;
    const same = o.ubicacion === animal.ubicacion;
    const related = same || (animal.relaciones[o.id]?.confianza ?? 0) > 10 || (animal.relaciones[o.id]?.familiaridad ?? 0) > 15;
    if (!related) continue;
    checked++;
    if (checked > 40) break;
    for (let i = o.memoria.length - 1; i >= Math.max(0, o.memoria.length - 12); i--) {
      const m = o.memoria[i];
      if ((thirsty ? (m.tipo === 'agua_lugar' || m.tipo === 'agua') : (m.tipo === 'comida_lugar' || m.tipo === 'comida')) && (m.impacto ?? 0) > 0 && m.ubicacion) {
        return { location: m.ubicacion, name: o.nombre, id: o.id, kind: thirsty ? 'agua' : 'comida' };
      }
    }
    if (same && ((hungry && o.inventario.comida > 1) || (thirsty && o.ubicacion.startsWith('rio')))) {
      return { location: o.ubicacion, name: o.nombre, id: o.id, kind: thirsty ? 'agua' : 'comida' };
    }
  }
  return null;
}

function beginLearningFor(
  world: World,
  animal: Animal,
  action: SimActionId,
  perceptionIndex?: SpatialHashGrid,
  byId?: Map<string, Animal>,
): void {
  const learning = animal.aprendizaje;
  if (!learning) return;
  learning.pending = {
    inputs: brainInputsFor(world, animal, perceptionIndex, byId),
    action,
    actionIndex: BRAIN_OUTPUTS.indexOf(action as (typeof BRAIN_OUTPUTS)[number]),
    prevNeeds: {
      hambre: animal.necesidades.hambre,
      sed: animal.necesidades.sed,
      sueno: animal.necesidades.sueno,
      seguridad: animal.necesidades.seguridad,
      social: animal.necesidades.social,
    },
    prevVida: animal.salud.vida,
    prevHeridas: animal.salud.heridas,
    elapsedTicks: 0,
  };
  // La atribución social se marca explícitamente después de iniciar la acción.
  learning.pendingImitation = undefined;
}

function updateWorkingMemory(world: World, animal: Animal, action: SimActionId, target: Animal | null, note: string): void {
  const biome = biomeForLocation(animal.ubicacion);
  const clima = climateForLocation(world, animal.ubicacion);
  const locRes = world.recursosUbicacion[animal.ubicacion];
  const amenaza = clamp01(
    (animal.necesidades.seguridad / 100) * 0.45 +
      (animal.salud.heridas / 100) * 0.2 +
      (world.catastrofe ? 0.2 : 0) +
      (clima === 'frio' || clima === 'tormenta' ? 0.15 : 0),
  );
  const recurso = clamp01(
    ((locRes?.comida ?? 0) / 120) * 0.35 +
      ((locRes?.agua ?? 0) / 120) * 0.35 +
      ((locRes?.vegetacion ?? 0) / 120) * 0.1 +
      (biome.regeneracion / 2) * 0.2,
  );
  const nowMin = world.dia * 1440 + world.minuto;
  const prev = animal.memoriaTrabajo;
  const avoidActive = prev?.evitarUbicacion && (prev.evitarHastaMinuto ?? 0) > nowMin;
  animal.memoriaTrabajo = {
    foco: action,
    objetivoId: target?.id ?? null,
    ubicacionObjetivo: target?.ubicacion ?? null,
    amenaza,
    recurso,
    nota: note.slice(0, 80),
    hastaMinuto: nowMin + 30,
    evitarUbicacion: avoidActive ? prev?.evitarUbicacion ?? null : null,
    evitarHastaMinuto: avoidActive ? prev?.evitarHastaMinuto ?? 0 : 0,
  };
}

function decideAndStart(
  world: World,
  animal: Animal,
  rng: Rng,
  perceptionIndex?: SpatialHashGrid,
  byId?: Map<string, Animal>,
): void {
  const forced = survivalOverride(world, animal);
  // Aprendizaje social por observación: seguir a líder/exitoso e imitar conducta.
  // Si hay emergencia, también puede seguir a líder que conozca recurso (imitación útil).
  const social = socialLearningTarget(world, animal);
  const canFollow = social && (forced ? (forced.action === 'beber' || forced.action === 'comer' || forced.action === 'recolectar') : true);
  if (canFollow && rng() < 0.6) {
    const suggested = social.imitateAction ?? (social.kind === 'agua' ? 'beber' : 'comer');
    // Política aprendida: preferir acción imitada con más éxito previo.
    const im = animal.aprendizaje?.imitacion ?? {};
    const learned = (Object.entries(im) as Array<[SimActionId, number]>).sort((a,b)=>b[1]-a[1])[0];
    const action: SimActionId = (learned && learned[1] >= 2 && (learned[0] === 'comer' || learned[0] === 'beber' || learned[0] === 'recolectar' || learned[0] === 'cazar')) ? learned[0] : suggested;
    if (animal.aprendizaje) {
      animal.aprendizaje.imitacion = { ...(animal.aprendizaje.imitacion ?? {}), [action]: ((animal.aprendizaje.imitacion ?? {})[action] ?? 0) + 1 };
    }
    if (social.id) {
      updateRel(animal, world.animales.find((x) => x.id === social.id) ?? animal, { confianza: 1, familiaridad: 1, afecto: 0.5 });
    }
    if (animal.ubicacion !== social.location) {
      remember(animal, world, { tipo: 'observacion', conId: social.id, texto: `Siguió a ${social.name} hacia ${social.location} para ${social.kind} (imitación).`, impacto: 2, ubicacion: animal.ubicacion, donde: social.location, resultado: 'exito', que: 'seguir_lider' });
      animal.ultimaDecision = { dia: world.dia, minuto: world.minuto, accion: action, motivo: `seguimiento/imitación: ${social.name}`, puntuaciones: [{ accion: action, score: 920 }] };
      updateWorkingMemory(world, animal, action, null, `seguir a ${social.name}`);
      beginLearningFor(world, animal, action, perceptionIndex, byId);
      startAction(world, animal, action, null);
      if (animal.aprendizaje) animal.aprendizaje.pendingImitation = action;
      return;
    }
    // Misma ubicación: imitar acción exitosa del líder.
    remember(animal, world, { tipo: 'observacion', conId: social.id, texto: `Imitó a ${social.name} haciendo ${action} en ${animal.ubicacion}.`, impacto: 1, ubicacion: animal.ubicacion, resultado: 'exito', que: 'imitar' });
    animal.ultimaDecision = { dia: world.dia, minuto: world.minuto, accion: action, motivo: `imitación: ${social.name}`, puntuaciones: [{ accion: action, score: 910 }] };
    updateWorkingMemory(world, animal, action, null, `imitar a ${social.name}`);
    beginLearningFor(world, animal, action, perceptionIndex, byId);
    startAction(world, animal, action, null);
    if (animal.aprendizaje) animal.aprendizaje.pendingImitation = action;
    return;
  }
  const scores = forced ? null : scoreActions(world, animal, perceptionIndex, byId);
  let decision: Candidate;
  if (forced) {
    decision = forced;
  } else {
    const jittered = (scores ?? []).map((c, i) => ({ ...c, score: c.score + rng() * 3 - i * 0.001 }));
    jittered.sort((a, b) => b.score - a.score || a.action.localeCompare(b.action));
    decision = jittered[0] ?? { action: 'deambular', target: null, score: 0 };
  }
  beginLearningFor(world, animal, decision.action, perceptionIndex, byId);
  const topScores = (scores ?? [decision])
    .slice(0, 5)
    .map((c) => ({ accion: c.action, score: Math.round(c.score * 10) / 10 }));
  const record: DecisionRecord = {
    dia: world.dia,
    minuto: world.minuto,
    accion: decision.action,
    motivo: decision.target ? `objetivo: ${decision.target.nombre}` : 'necesidad propia',
    puntuaciones: topScores,
  };
  animal.ultimaDecision = record;
  updateWorkingMemory(world, animal, decision.action, decision.target, record.motivo);
  startAction(world, animal, decision.action, decision.target);
}

function applyLocationRisk(world: World, animal: Animal, rng: Rng): void {
  const risk = LOCATIONS[animal.ubicacion].riesgo;
  if (risk <= 0) return;
  if (animal.ubicacion === 'rio' && rng() < 0.00002) {
    animal.salud.vida = clamp100(animal.salud.vida - 8);
    animal.necesidades.seguridad = clamp100(animal.necesidades.seguridad + 20);
    remember(animal, world, { tipo: 'ahogamiento', texto: 'Casi se ahoga en el río.', impacto: -5 });
    return;
  }
  if ((animal.ubicacion === 'bosque' || animal.ubicacion === 'caza') && rng() < risk * 0.00012) {
    animal.salud.heridas = clamp100(animal.salud.heridas + 10 + rng() * 18);
    animal.salud.dolor = clamp100(animal.salud.dolor + 8);
    animal.necesidades.seguridad = clamp100(animal.necesidades.seguridad + 25);
    remember(animal, world, { tipo: 'emboscada', texto: `Sufrió una emboscada en ${animal.ubicacion}.`, impacto: -5, ubicacion: animal.ubicacion, resultado: 'peligro', que: 'peligro' });
    for (const o of living(world)) {
      if (o.id !== animal.id && o.ubicacion === animal.ubicacion) {
        remember(o, world, { tipo: 'peligro', conId: animal.id, texto: `Vio una emboscada en ${animal.ubicacion}.`, impacto: -2, ubicacion: animal.ubicacion, resultado: 'peligro', que: 'señal_peligro' });
      }
    }
    return;
  }
  if (animal.ubicacion === 'cueva') {
    let crowding = 0;
    for (const a of living(world)) if (a.ubicacion === 'cueva') crowding++;
    if (crowding > 8 && rng() < 0.00004) {
      animal.salud.infeccion = clamp100(animal.salud.infeccion + 5);
      remember(animal, world, { tipo: 'infeccion', texto: 'Se infectó por el hacinamiento en la cueva.', impacto: -4 });
    }
  }
  const sameSpot = world.animales.filter((a) => a.viva && a.ubicacion === animal.ubicacion).length;
  if (sameSpot > 12) {
    animal.necesidades.higiene = clamp100(animal.necesidades.higiene + 0.02);
    animal.necesidades.seguridad = clamp100(animal.necesidades.seguridad + 0.01);
    if (rng() < 0.00003) {
      animal.salud.infeccion = clamp100(animal.salud.infeccion + 2);
      remember(animal, world, { tipo: 'hacinamiento', texto: 'Sufrió por el hacinamiento.', impacto: -2 });
    }
  }
}

function simulateAnimal(
  world: World,
  animal: Animal,
  rng: Rng,
  perceptionIndex?: SpatialHashGrid,
  byId?: Map<string, Animal>,
): void {
  if (!animal.viva) return;
  applyNeeds(world, animal);
  applyLocationRisk(world, animal, rng);
  animal.necesidades.higiene = clamp100(animal.necesidades.higiene - 0.005);

  if (animal.plan) {
    // Replanificación: si surge emergencia vital, interrumpe el plan.
    const emergency = (animal.necesidades.sed > 92) || (animal.necesidades.hambre > 94 && animal.inventario.comida <= 0) || (animal.salud.vida < 18);
    if (emergency) {
      animal.plan = null;
      animal.accion = null;
      animal.accionRestante = 0;
      remember(animal, world, { tipo: 'plan', texto: `Interrumpió su plan por emergencia en ${animal.ubicacion}.`, impacto: -1, ubicacion: animal.ubicacion, resultado: 'fallo', que: 'planificar' });
    } else if (animal.plan.ruta.length > 0) {
      animal.ubicacion = animal.plan.ruta.shift()!;
      animal.accion = 'deambular';
      animal.accionRestante = 1;
    } else {
      const planned = animal.plan.accion;
      animal.accion = planned;
      animal.objetivoId = animal.plan.objetivoId;
      animal.accionRestante = actionDuration(planned);
      animal.plan = null;
      if (planned === 'dormir') animal.necesidades.seguridad = clamp100(animal.necesidades.seguridad - 10);
    }
  }

  if (!animal.accion) {
    decideAndStart(world, animal, rng, perceptionIndex, byId);
  }

  if (animal.accion) {
    animal.accionRestante -= 1;
    if (animal.accionRestante <= 0) finishAction(world, animal, rng);
  }
}

function inheritGenes(a: Animal, b: Animal, rng: Rng): Genes {
  const mix = (x: number, y: number) => round1(clamp100((x + y) / 2 + (rng() * 2 - 1) * 6));
  return {
    velocidad: mix(a.genes.velocidad, b.genes.velocidad),
    fuerza: mix(a.genes.fuerza, b.genes.fuerza),
    resistencia: mix(a.genes.resistencia, b.genes.resistencia),
    fertilidad: mix(a.genes.fertilidad, b.genes.fertilidad),
    longevidad: mix(a.genes.longevidad, b.genes.longevidad),
    salud: mix(a.genes.salud, b.genes.salud),
    temperamento: mix(a.genes.temperamento, b.genes.temperamento),
  };
}

function inheritPersonality(a: Animal, b: Animal, rng: Rng): Personality {
  const mix = (x: number, y: number) => round1(clamp100((x + y) / 2 + (rng() * 2 - 1) * 7));
  return {
    curiosidad: mix(a.personalidad.curiosidad, b.personalidad.curiosidad),
    sociabilidad: mix(a.personalidad.sociabilidad, b.personalidad.sociabilidad),
    agresividad: mix(a.personalidad.agresividad, b.personalidad.agresividad),
    empatia: mix(a.personalidad.empatia, b.personalidad.empatia),
    prudencia: mix(a.personalidad.prudencia, b.personalidad.prudencia),
    diligencia: mix(a.personalidad.diligencia, b.personalidad.diligencia),
  };
}

function birth(world: World, mother: Animal, rng: Rng): Animal {
  const father = mother.parejaId ? world.animales.find((a) => a.id === mother.parejaId) ?? null : null;
  const child = createAnimal(
    world,
    {
      especie: mother.especie,
      edadDias: 0,
      sexo: rng() < 0.5 ? 'm' : 'f',
      ubicacion: mother.ubicacion,
      padresIds: father ? [mother.id, father.id] : [mother.id],
      nombre: undefined,
    },
    rng,
  );
  child.stage = 'cria';
  child.rol = 'ninguno';
  if (world.reglas.evolucion) {
    child.genes = father ? inheritGenes(mother, father, rng) : { ...mother.genes };
    child.personalidad = father ? inheritPersonality(mother, father, rng) : { ...mother.personalidad };
    child.cerebro = father ? inheritBrain(mother.cerebro, father.cerebro, rng) : mutateBrain(mother.cerebro, rng);
    child.fenotipo = inheritFenotipo(mother.fenotipo, father?.fenotipo, rng);
  } else {
    child.genes = { ...mother.genes };
    child.personalidad = { ...mother.personalidad };
    child.cerebro = JSON.parse(JSON.stringify(mother.cerebro));
    child.fenotipo = mother.fenotipo ? { ...mother.fenotipo } : makeFenotipo(rng);
  }
  child.generacion = Math.max(mother.generacion ?? 0, father?.generacion ?? 0) + 1;
  const baseLinaje = mother.linaje ?? father?.linaje ?? `${mother.especie}-0`;
  child.linaje = rng() < 0.1 ? `${mother.especie}-${Math.floor(rng() * 10000)}` : baseLinaje;
  child.aprendizaje = {
    pending: null,
    totalUpdates: 0,
    totalReward: 0,
    averageReward: 0,
    learningRate: 0.03,
    fitness: father ? (((mother.aprendizaje?.fitness ?? 0) + (father.aprendizaje?.fitness ?? 0)) / 2) : (mother.aprendizaje?.fitness ?? 0),
    fitnessComponentes: { supervivencia: 0, alimentacion: 0, salud: 0, reproduccion: 0, social: 0 },
    lambda: father ? ((mother.aprendizaje?.lambda ?? 0.2) + (father.aprendizaje?.lambda ?? 0.2)) / 2 : (mother.aprendizaje?.lambda ?? 0.2),
    gamma: father ? ((mother.aprendizaje?.gamma ?? 0.7) + (father.aprendizaje?.gamma ?? 0.7)) / 2 : (mother.aprendizaje?.gamma ?? 0.7),
    rewardWeights: father
      ? {
          necesidades: ((mother.aprendizaje?.rewardWeights.necesidades ?? 1) + (father.aprendizaje?.rewardWeights.necesidades ?? 1)) / 2,
          vida: ((mother.aprendizaje?.rewardWeights.vida ?? 1) + (father.aprendizaje?.rewardWeights.vida ?? 1)) / 2,
          heridas: ((mother.aprendizaje?.rewardWeights.heridas ?? 1) + (father.aprendizaje?.rewardWeights.heridas ?? 1)) / 2,
        }
      : { ...(mother.aprendizaje?.rewardWeights ?? { necesidades: 1, vida: 1, heridas: 1 }) },
    capacidadMemoria: 32,
    memoria: [],
    imitacion: {},
  };
  child.salud.vida = 100;
  child.necesidades = { hambre: 10, sed: 10, sueno: 20, seguridad: 10, social: 20, higiene: 0 };
  child.habilidades = makeSkills(rng, 0, 'cria');
  // Adaptación ambiental: clima/bioma duro penaliza crías poco resistentes.
  const climaLocal = climateForLocation(world, mother.ubicacion);
  const climaHostil = climaLocal === 'sequia' || climaLocal === 'frio' || climaLocal === 'ola_calor' || !!world.catastrofe;
  const biome = biomeForLocation(mother.ubicacion);
  const resistencia = child.genes.resistencia / 100;
  const aptitudAmbiente = resistencia * 0.6 + (child.genes.salud / 100) * 0.4;
  if (climaHostil && aptitudAmbiente < 0.45 && rng() < 0.35) {
    child.salud.vida = 70;
    child.necesidades.hambre = 35;
    child.necesidades.sed = 35;
    remember(mother, world, { tipo: 'reproduccion', texto: `Su cría nació débil por el ambiente hostil en ${mother.ubicacion}.`, impacto: -2, ubicacion: mother.ubicacion, resultado: 'fallo', que: 'nacimiento' });
  }
  if ((biome.id === 'montana' || biome.id === 'taiga') && resistencia < 0.35) child.salud.vida -= 10;
  if ((biome.id === 'sabana' || biome.id === 'pradera') && child.genes.resistencia < 35 && climateForLocation(world, mother.ubicacion) === 'sequia') child.necesidades.sed += 15;
  child.relaciones[mother.id] = { afecto: 60, confianza: 40, miedo: 0, atraccion: 0, rencor: 0, familiaridad: 100 };
  mother.relaciones[child.id] = { afecto: 60, confianza: 40, miedo: 0, atraccion: 0, rencor: 0, familiaridad: 100 };
  if (father) {
    child.relaciones[father.id] = { afecto: 45, confianza: 30, miedo: 0, atraccion: 0, rencor: 0, familiaridad: 100 };
    father.relaciones[child.id] = { afecto: 45, confianza: 30, miedo: 0, atraccion: 0, rencor: 0, familiaridad: 100 };
    father.hijosIds.push(child.id);
  }
  mother.hijosIds.push(child.id);
  mother.salud.embarazoDias = 0;
  if (mother.aprendizaje) {
    mother.aprendizaje.fitness = clamp01(mother.aprendizaje.fitness + 0.05);
    if (mother.aprendizaje.fitnessComponentes) mother.aprendizaje.fitnessComponentes.reproduccion = clamp01(mother.aprendizaje.fitnessComponentes.reproduccion + 0.1);
  }
  world.animales.push(child);
  logEvent(world, 'nacimiento', `Nació ${child.nombre}, cría de ${mother.nombre}${father ? ` y ${father.nombre}` : ''}.`);
  return child;
}

function advanceDay(world: World, rng: Rng): void {
  world.estacion = seasonFor(world.dia);
  // Regeneración dinámica por bioma + estación + clima regional/catástrofe.
  for (const loc of LOCATION_LIST) {
    const biome = biomeForLocation(loc.id);
    const base = biome.regeneracion;
    const locClimate = climateForLocation(world, loc.id);
    const seasonMul = world.estacion === 'primavera' ? 1.2 : world.estacion === 'verano' ? 0.9 : world.estacion === 'otono' ? 1.0 : 0.55;
    const climateMul = locClimate === 'lluvia' ? 1.15 : locClimate === 'sequia' || locClimate === 'ola_calor' ? 0.45 : locClimate === 'frio' || locClimate === 'nieve' ? 0.7 : 1;
    const catMul = world.catastrofe?.tipo === 'sequia' ? 0.35 : world.catastrofe?.tipo === 'incendio' ? 0.6 : world.catastrofe?.tipo === 'plaga' ? 0.75 : 1;
    const regen = base * seasonMul * climateMul * catMul;
    const r = world.recursosUbicacion[loc.id] as any;
    if (r) {
      r.comida = Math.min(120, r.comida + regen * 6);
      r.materiales = Math.min(100, r.materiales + regen * 3);
      r.medicina = Math.min(25, r.medicina + regen * 1.2);
      const rain = locClimate === 'lluvia' ? 8 : locClimate === 'nieve' ? 3 : 0;
      const drought = (locClimate === 'sequia' || locClimate === 'ola_calor' || world.catastrofe?.tipo === 'sequia') ? -8 : 0;
      const waterBase = loc.id.startsWith('rio') ? 14 : 2;
      r.agua = Math.max(0, Math.min(140, (r.agua ?? (loc.id.startsWith('rio') ? 120 : 30)) + waterBase * (0.5 + regen) + rain + drought));
      const vegBase = (loc.id.startsWith('pradera') || loc.id.startsWith('bosque')) ? 6 : 1;
      r.vegetacion = Math.max(0, Math.min(140, (r.vegetacion ?? 40) + vegBase * regen + (locClimate === 'lluvia' ? 4 : 0) + (drought ? -5 : 0)));
      // Presas (cadena alimentaria): regeneran y colapsan con sequía/plaga.
      const preyBase = (loc.id.startsWith('caza') || loc.id.startsWith('pradera') || loc.id.startsWith('bosque')) ? 5 : (loc.id.startsWith('rio') ? 2 : 0.8);
      const preyPenalty = drought < 0 ? 3 : world.catastrofe?.tipo === 'plaga' ? 4 : 0;
      r.presas = Math.max(0, Math.min(120, (r.presas ?? 20) + preyBase * regen - preyPenalty));
    }
  }
  // Presión de consumo por población (fuerza migración cuando se agota).
  const vivosAhora = world.animales.filter((a) => a.viva);
  for (const a of vivosAhora) {
    const r = world.recursosUbicacion[a.ubicacion] as any;
    if (!r) continue;
    r.comida = Math.max(0, r.comida - 0.15);
    r.agua = Math.max(0, (r.agua ?? 0) - 0.08);
    if (a.especie === 'conejo' || a.especie === 'ciervo' || a.especie === 'castor') r.vegetacion = Math.max(0, (r.vegetacion ?? 0) - 0.2);
    if (a.accion === 'recolectar' || a.accion === 'comer') r.comida = Math.max(0, r.comida - 0.1);
    if (a.accion === 'beber') r.agua = Math.max(0, (r.agua ?? 0) - 1.2);
    // Cadena alimentaria: carnívoros/omnívoros presionan presas locales.
    if (SPECIES[a.especie].dieta !== 'herbivoro') {
      const pressure = a.accion === 'cazar' ? 0.9 : 0.15;
      r.presas = Math.max(0, (r.presas ?? 0) - pressure);
    }
  }
  if (world.catastrofe) {
    world.catastrofe.diasRestantes -= 1;
    if (world.catastrofe.diasRestantes <= 0) {
      logEvent(world, 'mundo', `La ${world.catastrofe.tipo} terminó.`);
      world.catastrofe = null;
    }
  }
  const births: Animal[] = [];
  for (const animal of [...world.animales]) {
    if (!animal.viva) continue;
    animal.edadDias = round1(animal.edadDias + 1);
    animal.stage = stageFor(animal.edadDias, animal.especie);
    if (animal.stage === 'muerto') {
      animal.viva = false;
      animal.causaMuerte = 'edad';
      logEvent(world, 'muerte', `${animal.nombre} murió de vejez.`);
      continue;
    }
    if (animal.salud.embarazoDias > 0) {
      animal.salud.embarazoDias -= 1;
      if (animal.salud.embarazoDias <= 0) births.push(animal);
    }
    if (animal.rol === 'ninguno' && animal.stage !== 'cria' && rng() < 0.35) {
      animal.rol = assignRole(animal, rng);
    }
    if (animal.aprendizaje) {
      const comp = animal.aprendizaje.fitnessComponentes ?? { supervivencia: 0, alimentacion: 0, salud: 0, reproduccion: 0, social: 0 };
      const supervivencia = animal.viva ? 1 : 0;
      const alimentacion = clamp01(1 - animal.necesidades.hambre / 100);
      const salud = clamp01(animal.salud.vida / 100 - animal.salud.heridas / 200);
      const social = clamp01(1 - animal.necesidades.social / 100);
      // Media temporal normalizada de componentes separados.
      comp.supervivencia = comp.supervivencia * 0.95 + supervivencia * 0.05;
      comp.alimentacion = comp.alimentacion * 0.95 + alimentacion * 0.05;
      comp.salud = comp.salud * 0.95 + salud * 0.05;
      comp.social = comp.social * 0.95 + social * 0.05;
      animal.aprendizaje.fitnessComponentes = comp;
      const fitness = (comp.supervivencia + comp.alimentacion + comp.salud + comp.reproduccion + comp.social) / 5;
      animal.aprendizaje.fitness = clamp01(fitness);
    }
    const esperanza = SPECIES[animal.especie].esperanzaDias;
    if (animal.edadDias > esperanza * 0.8) {
      const riesgo = (animal.edadDias - esperanza * 0.8) / (esperanza * 0.2) * 0.08;
      if (rng() < riesgo) {
        animal.viva = false;
        animal.stage = 'muerto';
        animal.causaMuerte = 'edad';
        logEvent(world, 'muerte', `${animal.nombre} murió de vejez.`);
      }
    }
  }
  const capacity = LOCATION_LIST.reduce((s, l) => s + (biomeForLocation(l.id).capacidadCarga), 0);
  const canBirth = world.animales.filter((a) => a.viva).length < capacity;
  for (const mother of births) {
    if (mother.viva && canBirth) birth(world, mother, rng);
  }
  world.refugio = clamp100(world.refugio - 0.5);
  // Analítica evolutiva + especiación (Fase 7).
  const vivos = world.animales.filter((a) => a.viva);
  if (vivos.length > 0 && world.dia % 5 === 0) {
    const avg = (key: keyof Genes) => vivos.reduce((s, a) => s + a.genes[key], 0) / vivos.length;
    const gen = Math.max(...vivos.map((a) => a.generacion ?? 0));
    const genesPromedio: Genes = {
      velocidad: avg('velocidad'),
      fuerza: avg('fuerza'),
      resistencia: avg('resistencia'),
      fertilidad: avg('fertilidad'),
      longevidad: avg('longevidad'),
      salud: avg('salud'),
      temperamento: avg('temperamento'),
    };
    world.evolucionStats = world.evolucionStats ?? [];
    world.evolucionStats.push({ generacion: gen, genesPromedio });
    if (world.evolucionStats.length > 50) world.evolucionStats.shift();
    // Especiación: si algún grupo por ubicación diverge mucho, registrar.
    const globalFuerza = genesPromedio.fuerza;
    for (const loc of LOCATION_LIST) {
      const grupo = vivos.filter((a) => a.ubicacion === loc.id);
      if (grupo.length < 5) continue;
      const avgFuerza = grupo.reduce((s, a) => s + a.genes.fuerza, 0) / grupo.length;
      if (Math.abs(avgFuerza - globalFuerza) > 25) {
        logEvent(world, 'mundo', `Divergencia morfológica incipiente en ${loc.id}: fuerza media ${avgFuerza.toFixed(1)} (no implica especiación biológica).`);
        break;
      }
    }
  }
}

export function tickWorld(world: World, minutes: number, _foco?: LocationId): TickSummary {
  const total = Math.min(MAX_WORLD_MINUTES_PER_TICK, Math.max(0, Math.floor(minutes)));
  const summary: TickSummary = { minutos: 0, nacimientos: 0, muertes: 0, acciones: {} };
  if (world.pausado) return summary;
  world.estacion = seasonFor(world.dia);
  // Nota: la simulación no depende del foco de cámara/selección (bug crítico auditado).

  for (let i = 0; i < total; i++) {
    world.minuto += 1;
    if (world.minuto >= 1440) {
      world.minuto = 0;
      world.dia += 1;
      const dayRng = mulberry32((world.seed ^ Math.imul(world.dia, 0x85ebca6b)) >>> 0);
      const before = world.animales.length;
      advanceDay(world, dayRng);
      const birthsDay = Math.max(0, world.animales.length - before);
      summary.nacimientos += birthsDay;
      // Snapshot de evolución (ligero) para métricas UI.
      const vivos = world.animales.filter((a) => a.viva);
      if (vivos.length > 0) {
        const avg = (fn: (a: Animal) => number) => vivos.reduce((s,a)=>s+fn(a),0)/vivos.length;
        const avgGenes = {
          velocidad: avg((a)=>a.genes.velocidad),
          fuerza: avg((a)=>a.genes.fuerza),
          resistencia: avg((a)=>a.genes.resistencia),
          fertilidad: avg((a)=>a.genes.fertilidad),
          longevidad: avg((a)=>a.genes.longevidad),
          salud: avg((a)=>a.genes.salud),
          temperamento: avg((a)=>a.genes.temperamento),
        } as Genes;
        const gen = Math.round(avg((a)=>a.generacion ?? 0));
        const causas: Record<string, number> = {};
        for (const a of world.animales) {
          if (!a.viva && a.causaMuerte) causas[a.causaMuerte] = (causas[a.causaMuerte] ?? 0) + 1;
        }
        const deathsTotal = Object.values(causas).reduce((s,n)=>s+n,0);
        const porBiomaVivos: Record<string, number> = {};
        const porBiomaTotal: Record<string, number> = {};
        const porBiomaMuertes: Record<string, number> = {};
        const linajeCuenta: Record<string, number> = {};
        for (const a of world.animales) {
          const b = biomeForLocation(a.ubicacion).id;
          porBiomaTotal[b] = (porBiomaTotal[b] ?? 0) + 1;
          if (a.viva) porBiomaVivos[b] = (porBiomaVivos[b] ?? 0) + 1;
          else porBiomaMuertes[b] = (porBiomaMuertes[b] ?? 0) + 1;
        }
        for (const a of vivos) {
          const lin = a.linaje ?? a.especie;
          linajeCuenta[lin] = (linajeCuenta[lin] ?? 0) + 1;
        }
        // Tasa de supervivencia por bioma (% vivos/total). Métrica descriptiva, no causalidad.
        const porBioma: Record<string, number> = {};
        const biomas: Record<string, { vivos: number; total: number; nacimientos: number; muertes: number; supervivenciaPct: number }> = {};
        for (const b of Object.keys(porBiomaTotal)) {
          const total = porBiomaTotal[b] ?? 0;
          const alive = porBiomaVivos[b] ?? 0;
          const muertesB = porBiomaMuertes[b] ?? 0;
          const pct = total > 0 ? Math.round((alive / total) * 100) : 0;
          porBioma[b] = pct;
          biomas[b] = { vivos: alive, total, nacimientos: 0, muertes: muertesB, supervivenciaPct: pct };
        }
        // Nacimientos por bioma (aprox: crías vivas de generación > 0 nacidas en ubicación actual).
        for (const a of vivos) {
          if ((a.generacion ?? 0) > 0 && a.edadDias <= 1) {
            const b = biomeForLocation(a.ubicacion).id;
            if (biomas[b]) biomas[b].nacimientos += 1;
          }
        }
        const linajesTop = Object.entries(linajeCuenta).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([linaje, vivosLin]) => ({ linaje, vivos: vivosLin }));
        const linajeTop = linajesTop[0]?.linaje;
        const withLearning = vivos.filter((a) => (a.aprendizaje?.totalUpdates ?? 0) > 0);
        const avgReward = withLearning.length > 0 ? withLearning.reduce((s,a)=>s+(a.aprendizaje?.averageReward ?? 0),0)/withLearning.length : 0;
        const withBaseline = vivos.filter((a) => a.aprendizaje?.baselineAverageReward !== undefined);
        const baselineAvg = withBaseline.length > 0
          ? withBaseline.reduce((s,a)=>s+(a.aprendizaje?.baselineAverageReward ?? 0),0)/withBaseline.length
          : undefined;
        const mejora = baselineAvg !== undefined ? avgReward - baselineAvg : undefined;
        world.evolucionStats = [...(world.evolucionStats ?? []).slice(-59), {
          dia: world.dia,
          generacion: gen,
          genesPromedio: avgGenes,
          nacimientos: birthsDay,
          muertes: deathsTotal,
          vivos: vivos.length,
          tamanoPromedio: avg((a)=>a.fenotipo?.escala ?? 1),
          causas,
          porBioma,
          linajeTop,
          aprendizajePromedio: Math.round(avgReward * 1000) / 1000,
          conAprendizaje: withLearning.length,
          aprendizajeBaseline: baselineAvg !== undefined ? Math.round(baselineAvg * 1000) / 1000 : undefined,
          mejoraAprendizaje: mejora !== undefined ? Math.round(mejora * 1000) / 1000 : undefined,
          biomas,
          linajesTop,
        }];
      }
    }
    const absoluteMinute = world.dia * 1440 + world.minuto;
    const rng = mulberry32((world.seed ^ Math.imul(absoluteMinute, 0x9e3779b1)) >>> 0);
    const aliveArr = world.animales.filter((a) => a.viva);
    (world as any)._aliveCache = { dia: world.dia, minuto: world.minuto, arr: aliveArr };
    const byId = new Map(aliveArr.map((a) => [a.id, a]));
    const perceptionIndex = aliveArr.length > 20 ? buildPerceptionIndex(aliveArr) : undefined;
    for (const animal of world.animales) {
      if (!animal.viva) continue;
      if (animal.salud.vida <= 0) {
        animal.viva = false;
        animal.stage = 'muerto';
        const causa = animal.salud.infeccion > 30 ? 'infeccion'
          : animal.salud.heridas > 40 ? 'heridas'
          : animal.necesidades.sed > 92 ? 'sed'
          : animal.necesidades.hambre > 92 ? 'hambre'
          : 'agotamiento';
        animal.causaMuerte = causa;
        summary.muertes += 1;
        invalidateAliveCache(world);
        logEvent(world, 'muerte', `${animal.nombre} murió (${causa}).`);
        continue;
      }

      simulateAnimal(world, animal, rng, perceptionIndex, byId);
    }
    // Limpieza de muertos recientes.
    for (const animal of world.animales) {
      if (!animal.viva) continue;
      if (animal.salud.vida <= 0) {
        animal.viva = false;
        animal.stage = 'muerto';
        animal.causaMuerte = animal.salud.infeccion > 30 ? 'infeccion' : animal.salud.heridas > 40 ? 'heridas' : 'hambre';
        summary.muertes += 1;
        invalidateAliveCache(world);
        logEvent(world, 'muerte', `${animal.nombre} murió (${animal.causaMuerte}).`);
      }
    }
    summary.minutos += 1;
  }
  for (const animal of world.animales) {
    if (animal.viva && animal.ultimaDecision) {
      const action = animal.ultimaDecision.accion;
      summary.acciones[action] = (summary.acciones[action] ?? 0) + 1;
    }
  }
  return summary;
}

export function worldStats(world: World) {
  const vivos = world.animales.filter((a) => a.viva);
  return {
    vivos: vivos.length,
    adultos: vivos.filter((a) => isAdult(a)).length,
    crias: vivos.filter((a) => a.stage === 'cria').length,
    heridos: vivos.filter((a) => a.salud.heridas > 20 || a.salud.infeccion > 20).length,
    parejas: vivos.filter((a) => a.parejaId).length / 2,
  };
}

/* Acciones exclusivas del administrador. */

export function adminCreateAnimal(world: World, opts: CreateAnimalOptions): Animal {
  const rng = mulberry32((world.seed ^ Math.imul(world.siguienteId, 0x27d4eb2d)) >>> 0);
  const animal = createAnimal(world, { ...opts, ubicacion: opts.ubicacion ?? 'aldea' }, rng);
  world.animales.push(animal);
  if (animal.rol === 'ninguno' && animal.stage !== 'cria') animal.rol = assignRole(animal, rng);
  logEvent(world, 'mundo', `${animal.nombre} apareció en el mundo.`);
  return animal;
}

export function adminRemoveAnimal(world: World, id: string): boolean {
  const index = world.animales.findIndex((a) => a.id === id);
  if (index < 0) return false;
  const [removed] = world.animales.splice(index, 1);
  for (const animal of world.animales) {
    delete animal.relaciones[id];
    if (animal.parejaId === id) animal.parejaId = null;
    animal.hijosIds = animal.hijosIds.filter((child) => child !== id);
  }
  logEvent(world, 'mundo', `${removed.nombre} fue retirado del mundo.`);
  return true;
}

export function adminHealAnimal(world: World, id: string): boolean {
  const animal = world.animales.find((a) => a.id === id);
  if (!animal) return false;
  animal.salud = { ...animal.salud, vida: 100, heridas: 0, infeccion: 0, dolor: 0, fatiga: 0 };
  return true;
}

export function adminInjureAnimal(world: World, id: string): boolean {
  const animal = world.animales.find((a) => a.id === id);
  if (!animal) return false;
  animal.salud.heridas = clamp100(animal.salud.heridas + 35);
  animal.salud.dolor = clamp100(animal.salud.dolor + 25);
  animal.salud.vida = clamp100(animal.salud.vida - 20);
  return true;
}

export function adminTeleport(world: World, id: string, location: LocationId): boolean {
  const animal = world.animales.find((a) => a.id === id);
  if (!animal) return false;
  animal.ubicacion = location;
  animal.accion = null;
  animal.accionRestante = 0;
  animal.objetivoId = null;
  animal.plan = null;
  return true;
}

export function adminGiveResources(world: World, id: string, food = 10, materials = 5, medicine = 2): boolean {
  const animal = world.animales.find((a) => a.id === id);
  if (!animal) return false;
  animal.inventario.comida += food;
  animal.inventario.materiales += materials;
  animal.inventario.medicina += medicine;
  return true;
}

export function adminGiveWorldResources(world: World, food = 20, materials = 20, medicine = 5): void {
  world.almacen.comida += food;
  world.almacen.materiales += materials;
  world.almacen.medicina += medicine;
  logEvent(world, 'mundo', 'El administrador repuso el almacén del mercado.');
}

export function adminSetRules(world: World, rules: Partial<World['reglas']>): void {
  world.reglas = { ...world.reglas, ...rules };
  logEvent(world, 'mundo', 'El administrador ajustó las reglas del mundo.');
}

export function adminSetRole(world: World, id: string, rol: SimRole): boolean {
  const animal = world.animales.find((a) => a.id === id);
  if (!animal) return false;
  animal.rol = rol;
  logEvent(world, 'mundo', `${animal.nombre} ahora es ${rol}.`);
  return true;
}

export function adminSetPregnancy(world: World, id: string, dias: number): boolean {
  const animal = world.animales.find((a) => a.id === id);
  if (!animal || animal.sexo !== 'f' || !isAdult(animal)) return false;
  animal.salud.embarazoDias = Math.max(0, Math.floor(dias));
  logEvent(world, 'nacimiento', `${animal.nombre} fue marcada como gestante por el administrador.`);
  return true;
}

export function adminForcePair(world: World, aId: string, bId: string): boolean {
  const a = world.animales.find((x) => x.id === aId);
  const b = world.animales.find((x) => x.id === bId);
  if (!a || !b || a.id === b.id || !isAdult(a) || !isAdult(b) || a.sexo === b.sexo) return false;
  if (isRelated(a, b)) return false;
  a.parejaId = b.id;
  b.parejaId = a.id;
  const ra = rel(a, b);
  const rb = rel(b, a);
  ra.afecto = 80;
  ra.confianza = 70;
  ra.atraccion = 80;
  ra.familiaridad = Math.max(ra.familiaridad, 60);
  rb.afecto = 80;
  rb.confianza = 70;
  rb.atraccion = 80;
  rb.familiaridad = Math.max(rb.familiaridad, 60);
  logEvent(world, 'social', `${a.nombre} y ${b.nombre} fueron emparejados por el administrador.`);
  return true;
}

export function adminAdjustReputation(world: World, id: string, delta: number): boolean {
  const animal = world.animales.find((a) => a.id === id);
  if (!animal) return false;
  animal.reputacion = clampRel(animal.reputacion + delta);
  return true;
}

export function adminMutateAnimal(world: World, id: string): boolean {
  const animal = world.animales.find((a) => a.id === id);
  if (!animal) return false;
  const rng = mulberry32((world.seed ^ Math.imul(animal.id.charCodeAt(0) || 1, 0x9e3779b1)) >>> 0);
  for (const key of Object.keys(animal.genes) as Array<keyof Animal['genes']>) {
    animal.genes[key] = clamp100(animal.genes[key] + (rng() - 0.5) * 20);
  }
  for (const key of Object.keys(animal.personalidad) as Array<keyof Animal['personalidad']>) {
    animal.personalidad[key] = clamp100(animal.personalidad[key] + (rng() - 0.5) * 20);
  }
  animal.reputacion = clampRel(animal.reputacion + (rng() - 0.5) * 10);
  animal.cerebro = mutateBrain(animal.cerebro, rng, 0.25);
  remember(animal, world, { tipo: 'mutacion', texto: 'El administrador alteró su genética y su red neuronal.', impacto: 0 });
  return true;
}

export function adminSetTime(world: World, dia: number, minuto: number): void {
  world.dia = Math.max(1, Math.floor(dia));
  world.minuto = Math.max(0, Math.min(1439, Math.floor(minuto)));
  world.estacion = seasonFor(world.dia);
  logEvent(world, 'mundo', `El administrador movió el reloj al día ${world.dia}, ${Math.floor(world.minuto / 60)}:${String(world.minuto % 60).padStart(2, '0')}.`);
}

export function adminResetWorld(seed: number, count = 24): World {
  return createWorld(seed, count);
}

export function adminTriggerCatastrophe(world: World, tipo: CatastropheType, dias = 3): void {
  world.catastrofe = { tipo, diasRestantes: Math.max(1, Math.floor(dias)) };
  logEvent(world, 'mundo', `El administrador desató una ${tipo}.`);
  if (tipo === 'incendio') {
    for (const animal of world.animales) {
      if (animal.viva && animal.ubicacion === 'bosque') {
        animal.salud.heridas = clamp100(animal.salud.heridas + 12);
        animal.necesidades.seguridad = clamp100(animal.necesidades.seguridad + 35);
      }
    }
  }
  if (tipo === 'plaga') {
    for (const animal of world.animales) {
      if (animal.viva) animal.salud.infeccion = clamp100(animal.salud.infeccion + 8);
    }
  }
}

export function adminPopulate(world: World, count = 10): number {
  const rng = mulberry32((world.seed ^ Math.imul(world.siguienteId, 0x165667b1)) >>> 0);
  let created = 0;
  for (let i = 0; i < Math.max(0, Math.floor(count)); i++) {
    const animal = createAnimal(world, {}, rng);
    for (const other of world.animales) {
      const familiaridad = other.especie === animal.especie ? rng() * 20 : rng() * 5;
      animal.relaciones[other.id] = { ...defaultRelationship(), familiaridad };
      other.relaciones[animal.id] = { ...defaultRelationship(), familiaridad };
    }
    world.animales.push(animal);
    created += 1;
  }
  logEvent(world, 'mundo', `El administrador añadió ${created} animales.`);
  return created;
}
