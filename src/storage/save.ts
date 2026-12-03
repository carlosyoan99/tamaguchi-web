import { Brain, type BrainState } from '../ai/brain';
import { INPUT_SIZE } from '../ai/brain';
import { randomSeed } from '../ai/rng';
import { getStage } from '../game/lifecycle';
import { createPet } from '../game/state';
import type { CareCallType, DisplayMode, Pet, Stats, InventoryItem, MemorialEntry } from '../types';

export const SCHEMA_VERSION = 6;
export const SAVE_KEY = 'tamaguchi-save';
export const SAVE_INTERVAL_MS = 10_000;
export const MONEDAS_MAXIMAS = 99_999;

export interface Settings {
  /** Minutos simulados por segundo real. */
  speed: number;
  debug: boolean;
  /** `null` = onboarding pendiente. */
  display: DisplayMode | null;
  /** Porcentaje de herencia (v0.6.0). */
  herencia?: number;
}


export interface SaveData {
  schemaVersion: 6;
  /** Mascota activa (compat v0.4). */
  pet: Pet;
  /** Colección de mascotas activas (v0.5). */
  pets?: Pet[];
  /** Alias en español. */
  mascotas?: Pet[];
  monedas: number;
  simMinutesTotal: number;
  lastRealTs: number;
  clockRemainder: number;
  seed: number;
  settings: Settings;
  brain: BrainState;
  /** Cerebro de la mascota activa (compat v0.4). */
  brains?: BrainState[];
  /** Alias en español. */
  cerebros?: BrainState[];
  /** Índice de la mascota activa (v0.5). */
  activePet?: number;
  /** Alias en español. */
  mascotaActiva?: number;
  /** Vínculo entre mascotas activas, -100…+100 (v0.5). */
  vinculo?: number;
  /** Inventario de la tienda (v0.4.0). */
  inventario?: InventoryItem[];
  /** Decoraciones colocadas (ids) (v0.4.0). */
  decoracion?: string[];
  /** Logros desbloqueados (ids) (v0.4.0). */
  logros?: string[];
  /** Marca de tiempo (ms) hasta la que dura el modo vacaciones (v0.4.0). */
  vacacionesHasta?: number;
  /** Memorial de mascotas fallecidas (v0.4.0). */
  memorial?: MemorialEntry[];
}

/** Alias corto usado por el store. */
export type Save = SaveData;

export interface LoadResult {
  save: SaveData;
  warnings: string[];
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const num = (v: unknown, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? v : fallback;

const clamp = (v: number): number => Math.max(0, Math.min(100, v));

function sanitizeDisplay(raw: unknown): DisplayMode | null {
  return raw === 'numeros' || raw === 'misterio' ? raw : null;
}

function sanitizeSettings(raw: unknown): Settings {
  const fuente = isRecord(raw) ? raw : {};
  return {
    speed: Math.max(0.01, Math.min(100, num(fuente.speed, 1))),
    debug: fuente.debug === true,
    display: sanitizeDisplay(fuente.display),
    herencia: Math.max(0, Math.min(100, num(fuente.herencia, 50))),
  };
}

function sanitizeStats(raw: unknown): Stats {
  const base = createPet().stats;
  if (!isRecord(raw)) return base;
  return {
    hambre: clamp(num(raw.hambre, base.hambre)),
    sed: clamp(num(raw.sed, base.sed)),
    energia: clamp(num(raw.energia, base.energia)),
    higiene: clamp(num(raw.higiene, base.higiene)),
    felicidad: clamp(num(raw.felicidad, base.felicidad)),
    salud: clamp(num(raw.salud, base.salud)),
  };
}

/** Rellena campos nuevos y descarta valores imposibles de saves antiguos. */
export function sanitizePet(raw: unknown): Pet {
  const base = createPet();
  if (!isRecord(raw)) return base;
  const edadMinutos = Math.max(0, num(raw.edadMinutos, 0));
  return {
    nombre: typeof raw.nombre === 'string' && raw.nombre ? raw.nombre : base.nombre,
    stats: sanitizeStats(raw.stats),
    edadMinutos,
    stage: getStage(edadMinutos),
    viva: raw.viva !== false,
    comidaEnPlato: clamp(num(raw.comidaEnPlato, base.comidaEnPlato)),
    aguaEnPlato: clamp(num(raw.aguaEnPlato, base.aguaEnPlato)),
    jugueteDisponible: raw.jugueteDisponible !== false,
    ultimaAccion: (raw.ultimaAccion as Pet['ultimaAccion']) ?? 'none',
    durmiendo: raw.durmiendo === true,
    pideAtencion: raw.pideAtencion === true,
    minSaludCritica: Math.max(0, num(raw.minSaludCritica, 0)),
    muerte: raw.muerte === 'edad' || raw.muerte === 'negligencia' ? raw.muerte : null,
    epsilon: num(raw.epsilon, 0.3),
    luzEncendida: raw.luzEncendida !== false,
    popo: clamp(num(raw.popo, 0)),
    peso: Math.max(0, Math.min(100, num(raw.peso, 50))),
    enfermo: raw.enfermo === true,
    llamadaActiva: isRecord(raw.llamadaActiva)
      ? {
          tipo: ['hambre', 'sed', 'popo', 'sueno', 'enfermedad'].includes(
            String(raw.llamadaActiva.tipo),
          )
            ? (raw.llamadaActiva.tipo as CareCallType)
            : 'hambre',
          expiraMinutos: Math.max(0, num(raw.llamadaActiva.expiraMinutos, 0)),
        }
      : null,
    careMistakes: Math.max(0, Math.floor(num(raw.careMistakes, 0))),
    disciplina: Math.max(0, Math.min(100, num(raw.disciplina, 50))),
    snacksHoy: Math.max(0, Math.floor(num(raw.snacksHoy, 0))),
    ultimoCuidadoMinutos: Math.max(0, num(raw.ultimoCuidadoMinutos, 0)),
    diario: Array.isArray(raw.diario)
      ? (raw.diario as unknown[])
          .filter(isRecord)
          .map((e) => ({
            plantilla: typeof e.plantilla === 'string' ? e.plantilla : '',
            edadMinutos: Math.max(0, num(e.edadMinutos, 0)),
          }))
          .slice(-20)
      : [],
    estadoAnimo: (['idle', 'feliz', 'triste', 'durmiendo', 'enfermo', 'muerto'].includes(
      String(raw.estadoAnimo),
    )
      ? (raw.estadoAnimo as Pet['estadoAnimo'])
      : 'idle'),
    minijuegosHoy: Math.max(0, Math.floor(num(raw.minijuegosHoy, 0))),
    ultimoMinijuegoDia: Math.max(0, Math.floor(num(raw.ultimoMinijuegoDia, 0))),
    ubicacion: typeof raw.ubicacion === 'string' && raw.ubicacion ? raw.ubicacion : 'casa',
    posicion: isRecord(raw.posicion)
      ? { x: Math.max(0, Math.floor(num(raw.posicion.x, 0))), y: Math.max(0, Math.floor(num(raw.posicion.y, 0))) }
      : { x: 0, y: 0 },
    tipo: raw.tipo === 'gato' || raw.especie === 'gato' || raw.tipo === 'cat' || raw.especie === 'cat' ? 'gato' : 'perro',
    especie: raw.tipo === 'gato' || raw.especie === 'gato' || raw.tipo === 'cat' || raw.especie === 'cat' ? 'gato' : 'perro',
    vinculo: Math.max(-100, Math.min(100, num(raw.vinculo, 0))),
    otroPetCerca: raw.otroPetCerca === true,
    padres: Array.isArray(raw.padres) ? (raw.padres as string[]) : Array.isArray(raw.progenitores) ? (raw.progenitores as string[]) : [],
    rasgos: Array.isArray(raw.rasgos) ? (raw.rasgos as string[]) : [],
    herencia: Math.max(0, Math.min(100, num(raw.herencia, 50))),
    progenitores: Array.isArray(raw.padres) ? (raw.padres as string[]) : Array.isArray(raw.progenitores) ? (raw.progenitores as string[]) : [],
  };
}

function isBrainState(raw: unknown): raw is BrainState {
  if (!isRecord(raw) || !isRecord(raw.net)) return false;
  const net = raw.net;
  return net.inputSize === INPUT_SIZE && Array.isArray(net.w1) && Array.isArray(raw.replay);
}

function freshSave(now: number, seed = randomSeed()): SaveData {
  const pet = createPet();
  const brain = new Brain(undefined, seed).serialize();
  return {
    schemaVersion: SCHEMA_VERSION,
    pet,
    pets: [pet],
    mascotas: [pet],
    monedas: 0,
    simMinutesTotal: 0,
    lastRealTs: now,
    clockRemainder: 0,
    seed,
    settings: { speed: 1, debug: false, display: null },
    brain,
    brains: [brain],
    cerebros: [brain],
    activePet: 0,
    mascotaActiva: 0,
    vinculo: 0,
    inventario: [],
    decoracion: [],
    logros: [],
    vacacionesHasta: 0,
    memorial: [],
  };
}

export function createDefaultSave(now = Date.now()): SaveData {
  return freshSave(now);
}

/**
 * Migración en cadena.
 * - v0.1: sin `schemaVersion` (zustand `persist`) y red de 14 entradas.
 * - v0.1.1: `schemaVersion: 1`, sin modo de visualización.
 * - v0.1.1 final: `schemaVersion: 2`, con `settings.display`.
 */
export function migrate(raw: unknown, now = Date.now()): LoadResult {
  if (!isRecord(raw)) {
    return { save: freshSave(now), warnings: ['Guardado ilegible: se creó una partida nueva.'] };
  }

  // v0.1 usaba zustand/persist, que envuelve el estado en `{ state, version }`.
  const data = isRecord(raw.state) ? raw.state : raw;
  const version = typeof data.schemaVersion === 'number' ? data.schemaVersion : undefined;

  if (version === SCHEMA_VERSION) {
    return { save: sanitizeSave(data, now), warnings: [] };
  }

  // v0.4: esquema 4 → 5. Se conservan pet y cerebro; se añade colección y vínculo.
  if (version === 4) {
    return { save: normalizeSave(sanitizeSave(data, now), now), warnings: [] };
  }

  // v0.5: esquema 5 → 6. Se conservan mascotas y cerebros; se añaden padres/rasgos.
  if (version === 5) {
    return { save: normalizeSave(sanitizeSave(data, now), now), warnings: [] };
  }

  // v0.3: esquema 3 → 4. Se conservan pet y cerebro; se añaden campos de tienda/logros/memorial.
  if (version === 3) {
    const seed = num(data.seed, randomSeed());
    const save: SaveData = {
      schemaVersion: SCHEMA_VERSION,
      pet: sanitizePet(data.pet),
      monedas: Math.max(0, Math.min(MONEDAS_MAXIMAS, num(data.monedas, 0))),
      simMinutesTotal: Math.max(0, num(data.simMinutesTotal, 0)),
      lastRealTs: num(data.lastRealTs, now),
      clockRemainder: Math.max(0, num(data.clockRemainder, 0)),
      seed,
      settings: sanitizeSettings(data.settings),
      brain: isBrainState(data.brain)
        ? { ...data.brain, seed: num(data.brain.seed, seed) }
        : new Brain(undefined, seed).serialize(),
      inventario: Array.isArray(data.inventario) ? (data.inventario as InventoryItem[]) : [],
      decoracion: Array.isArray(data.decoracion) ? (data.decoracion as string[]) : [],
      logros: Array.isArray(data.logros) ? (data.logros as string[]) : [],
      vacacionesHasta: Math.max(0, num(data.vacacionesHasta, 0)),
      memorial: Array.isArray(data.memorial) ? (data.memorial as MemorialEntry[]) : [],
    };
    return { save: normalizeSave(save, now), warnings: [] };
  }

  // v0.1.1 con esquema 1: se conserva todo y se añade el modo de visualización.
  if (version === 1) {
    const seed = num(data.seed, randomSeed());
    const save: SaveData = {
      schemaVersion: SCHEMA_VERSION,
      pet: sanitizePet(data.pet),
      monedas: Math.max(0, Math.min(MONEDAS_MAXIMAS, num(data.monedas, 0))),
      simMinutesTotal: Math.max(0, num(data.simMinutesTotal, 0)),
      lastRealTs: num(data.lastRealTs, now),
      clockRemainder: Math.max(0, num(data.clockRemainder, 0)),
      seed,
              settings: {
        speed: Math.max(
          0.01,
          Math.min(100, num((data.settings as Record<string, unknown>)?.speed, 1)),
        ),
        debug: (data.settings as Record<string, unknown>)?.debug === true,
        display: 'numeros',
      },
      brain: isBrainState(data.brain)
        ? { ...data.brain, seed: num(data.brain.seed, seed) }
        : new Brain(undefined, seed).serialize(),
      inventario: [],
      decoracion: [],
      logros: [],
      vacacionesHasta: 0,
      memorial: [],
    };
    return { save: normalizeSave(save, now), warnings: [] };
  }

  // v0.2: esquema 2 → 4. Se conservan pet y cerebro; se añaden campos v0.4.
  if (version === 2) {
    const seed = num(data.seed, randomSeed());
    const save: SaveData = {
      schemaVersion: SCHEMA_VERSION,
      pet: sanitizePet(data.pet),
      monedas: Math.max(0, Math.min(MONEDAS_MAXIMAS, num(data.monedas, 0))),
      simMinutesTotal: Math.max(0, num(data.simMinutesTotal, 0)),
      lastRealTs: num(data.lastRealTs, now),
      clockRemainder: Math.max(0, num(data.clockRemainder, 0)),
      seed,
      settings: sanitizeSettings(data.settings),
      brain: isBrainState(data.brain)
        ? { ...data.brain, seed: num(data.brain.seed, seed) }
        : new Brain(undefined, seed).serialize(),
      inventario: [],
      decoracion: [],
      logros: [],
      vacacionesHasta: 0,
      memorial: [],
    };
    return { save: normalizeSave(save, now), warnings: [] };
  }

  // v0.1: sin versión, cerebro serializado plano (14 entradas).
  if (version === undefined && isRecord(data.pet) && isRecord(data.brain)) {
    const seed = randomSeed();
    const petV01 = sanitizePet(data.pet);
    const brainV01 = new Brain(undefined, seed).serialize();
    return {
      save: normalizeSave({
        schemaVersion: SCHEMA_VERSION,
        pet: petV01,
        pets: [petV01],
        mascotas: [petV01],
        monedas: Math.max(0, Math.min(MONEDAS_MAXIMAS, num(data.monedas, 0))),
        simMinutesTotal: Math.max(0, num(data.simMinutesTotal, 0)),
        lastRealTs: num(data.lastRealTs, now),
        clockRemainder: 0,
        seed,
        settings: { speed: 1, debug: false, display: 'numeros' },
        brain: brainV01,
        brains: [brainV01],
        cerebros: [brainV01],
        activePet: 0,
        mascotaActiva: 0,
        vinculo: 0,
        inventario: [],
        decoracion: [],
        logros: [],
        vacacionesHasta: 0,
        memorial: [],
      } as SaveData, now),
      warnings: [
        'Partida de v0.1 migrada: los pesos de la red (14 entradas) se descartaron por cambio de topología.',
      ],
    };
  }

  return {
    save: freshSave(now),
    warnings: ['Versión de guardado desconocida: se creó una partida nueva.'],
  };
}

function sanitizeSave(data: Record<string, unknown>, now: number): SaveData {
  const seed = num(data.seed, randomSeed());
  const pet = sanitizePet(data.pet);
  const brain = isBrainState(data.brain)
    ? { ...data.brain, seed: num(data.brain.seed, seed) }
    : new Brain(undefined, seed).serialize();
  const petsRaw = Array.isArray(data.pets) || Array.isArray(data.mascotas)
    ? ((data.pets ?? data.mascotas) as unknown[])
    : null;
  const pets = petsRaw ? petsRaw.map(sanitizePet) : [pet];
  const brainsRaw = Array.isArray(data.brains) || Array.isArray(data.cerebros)
    ? ((data.brains ?? data.cerebros) as unknown[])
    : null;
  const brains = brainsRaw
    ? brainsRaw.filter(isBrainState).map((b) => ({ ...b, seed: num(b.seed, seed) }))
    : [brain];
  if (brains.length === 0) brains.push(brain);
  if (pets.length === 0) pets.push(pet);
  const activePet = Math.max(0, Math.min(pets.length - 1, num(data.activePet ?? data.mascotaActiva, 0)));
  const vinculo = Math.max(-100, Math.min(100, num(data.vinculo, 0)));
  return {
    schemaVersion: SCHEMA_VERSION,
    pet: pets[activePet] ?? pet,
    pets,
    mascotas: pets,
    monedas: Math.max(0, Math.min(MONEDAS_MAXIMAS, num(data.monedas, 0))),
    simMinutesTotal: Math.max(0, num(data.simMinutesTotal, 0)),
    lastRealTs: num(data.lastRealTs, now),
    clockRemainder: Math.max(0, num(data.clockRemainder, 0)),
    seed,
    settings: sanitizeSettings(data.settings),
    brain: brains[activePet] ?? brain,
    brains,
    cerebros: brains,
    activePet,
    mascotaActiva: activePet,
    vinculo,
    inventario: Array.isArray(data.inventario) ? (data.inventario as InventoryItem[]) : [],
    decoracion: Array.isArray(data.decoracion) ? (data.decoracion as string[]) : [],
    logros: Array.isArray(data.logros) ? (data.logros as string[]) : [],
    vacacionesHasta: Math.max(0, num(data.vacacionesHasta, 0)),
    memorial: Array.isArray(data.memorial) ? (data.memorial as MemorialEntry[]) : [],
  };
}

function normalizeSave(save: SaveData, now = Date.now()): SaveData {
  void now;
  const seed = save.seed ?? randomSeed();
  const pet = save.pet ?? createPet();
  const brain = save.brain ?? new Brain(undefined, seed).serialize();
  const petsSource = save.pets ?? save.mascotas;
  const pets = Array.isArray(petsSource) && petsSource.length > 0 ? petsSource.map(sanitizePet) : [sanitizePet(pet)];
  const brainsSource = save.brains ?? save.cerebros;
  const brainsCandidate = Array.isArray(brainsSource) && brainsSource.length > 0
    ? brainsSource.filter(isBrainState).map((b) => ({ ...b, seed: num(b.seed, seed) }))
    : [];
  const brains = brainsCandidate.length > 0 ? brainsCandidate : [brain];
  if (brains.length < pets.length) {
    while (brains.length < pets.length) brains.push(new Brain(undefined, randomSeed()).serialize());
  }
  const activePet = Math.max(0, Math.min(pets.length - 1, num(save.activePet ?? save.mascotaActiva, 0)));
  const vinculo = Math.max(-100, Math.min(100, num(save.vinculo, 0)));
  return {
    ...save,
    schemaVersion: SCHEMA_VERSION,
    pet: pets[activePet] ?? pet,
    pets,
    mascotas: pets,
    brain: brains[activePet] ?? brain,
    brains,
    cerebros: brains,
    activePet,
    mascotaActiva: activePet,
    vinculo,
    seed,
  };
}

export function parseSave(raw: string | null, now = Date.now()): LoadResult {
  if (!raw) return { save: freshSave(now), warnings: [] };
  try {
    return migrate(JSON.parse(raw), now);
  } catch {
    return {
      save: freshSave(now),
      warnings: ['Guardado corrupto (JSON inválido): partida nueva.'],
    };
  }
}

export interface StorageBackend {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function memoryBackend(): StorageBackend {
  const data = new Map<string, string>();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

export class SaveManager {
  private backend: StorageBackend;
  private key: string;

  constructor(backend: StorageBackend, key = SAVE_KEY) {
    this.backend = backend;
    this.key = key;
  }

  load(now = Date.now()): LoadResult {
    return parseSave(this.backend.getItem(this.key), now);
  }

  save(save: SaveData): void {
    this.backend.setItem(this.key, JSON.stringify(save));
  }

  clear(): void {
    this.backend.removeItem(this.key);
  }
}

/**
 * Escribe como mucho una vez cada `intervalMs` (F-11). El llamador puede forzar
 * la escritura tras una acción del dueño, al ocultar la pestaña o al cerrar.
 */
export class SaveScheduler {
  private manager: SaveManager;
  private intervalMs: number;
  private lastSaveMs: number | null = null;

  constructor(manager: SaveManager, intervalMs = SAVE_INTERVAL_MS) {
    this.manager = manager;
    this.intervalMs = intervalMs;
  }

  maybeSave(build: () => SaveData, nowMs: number, force = false): boolean {
    if (!force && this.lastSaveMs !== null && nowMs - this.lastSaveMs < this.intervalMs) {
      return false;
    }
    this.manager.save(build());
    this.lastSaveMs = nowMs;
    return true;
  }
}
