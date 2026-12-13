import { mulberry32, randomSeed } from './rng';
import { createBrain, isValidBrain, isBrainV1, migrateBrainV1ToV2 } from './neural';
import { clearWorldIdb, loadWorldFromIdb, saveWorldToIdb } from './idb';
import { createWorld } from './world';
import { LOCATIONS } from './catalog';
import type { World } from './types';

export const WORLD_SAVE_KEY = 'tamaguchi-world-1.2';

let memorySave: string | null = null;

function hasLocalStorage(): boolean {
  try {
    return typeof localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function serializeWorld(world: World): string {
  return JSON.stringify(world);
}

export function deserializeWorld(raw: string): World | null {
  try {
    // Copia de seguridad conceptual del guardado original antes de migrar.
    if (hasLocalStorage()) {
      try {
        localStorage.setItem('tamaguchi-world-backup', raw);
      } catch {
        /* ignore */
      }
    }
    const parsed = JSON.parse(raw) as Partial<World>;
    if (!parsed || (parsed.version !== 1 && parsed.version !== 2) || !Array.isArray(parsed.animales)) return null;
    const world: World = {
      version: 2,
      seed: Number(parsed.seed) >>> 0,
      dia: Math.max(1, Math.floor(Number(parsed.dia) || 1)),
      minuto: Math.max(0, Math.min(1439, Math.floor(Number(parsed.minuto) || 0))),
      estacion: ['primavera', 'verano', 'otono', 'invierno'].includes(String(parsed.estacion))
        ? parsed.estacion!
        : 'primavera',
      catastrofe:
        parsed.catastrofe && typeof parsed.catastrofe.tipo === 'string'
          ? {
              tipo: parsed.catastrofe.tipo,
              diasRestantes: Math.max(0, Math.floor(Number(parsed.catastrofe.diasRestantes) || 0)),
            }
          : null,
      almacen: {
        comida: Math.max(0, Number(parsed.almacen?.comida) || 40),
        materiales: Math.max(0, Number(parsed.almacen?.materiales) || 30),
        medicina: Math.max(0, Number(parsed.almacen?.medicina) || 10),
      },
      recursosUbicacion: parsed.recursosUbicacion && typeof parsed.recursosUbicacion === 'object'
        ? parsed.recursosUbicacion as World['recursosUbicacion']
        : Object.fromEntries(Object.values(LOCATIONS).map((l) => [l.id, { ...l.recursos }])),
      animales: parsed.animales,
      eventos: Array.isArray(parsed.eventos) ? parsed.eventos.slice(-300) : [],
      reglas: {
        agresividad: 50,
        escasez: 30,
        natalidad: 50,
        clima: 'templado',
        evolucion: true,
        ...(parsed.reglas ?? {}),
      },
      pausado: parsed.pausado === true,
      velocidad: [1, 10, 60].includes(Number(parsed.velocidad)) ? Number(parsed.velocidad) : 1,
      siguienteId: Math.max(1, Math.floor(Number(parsed.siguienteId) || 1)),
      refugio: Math.max(0, Math.min(100, Number(parsed.refugio) || 0)),
    };
    // Sanea números corruptos para que un save viejo no rompa el tick.
    for (const animal of world.animales) {
      if (!animal || typeof animal.id !== 'string') return null;
      animal.necesidades = {
        hambre: safe(animal.necesidades?.hambre),
        sed: safe(animal.necesidades?.sed),
        sueno: safe(animal.necesidades?.sueno),
        seguridad: safe(animal.necesidades?.seguridad),
        social: safe(animal.necesidades?.social),
        higiene: safe(animal.necesidades?.higiene),
      };
      animal.salud = {
        vida: safe(animal.salud?.vida, 100),
        fatiga: safe(animal.salud?.fatiga),
        heridas: safe(animal.salud?.heridas),
        infeccion: safe(animal.salud?.infeccion),
        dolor: safe(animal.salud?.dolor),
        embarazoDias: Math.max(0, Math.floor(Number(animal.salud?.embarazoDias) || 0)),
      };
      animal.relaciones = animal.relaciones ?? {};
      if (typeof animal.generacion !== 'number') animal.generacion = 0;
      animal.memoria = Array.isArray(animal.memoria) ? animal.memoria : [];
      animal.hijosIds = Array.isArray(animal.hijosIds) ? animal.hijosIds : [];
      animal.padresIds = Array.isArray(animal.padresIds) ? animal.padresIds : [];
      animal.inventario = {
        comida: Math.max(0, Number(animal.inventario?.comida) || 0),
        materiales: Math.max(0, Number(animal.inventario?.materiales) || 0),
        medicina: Math.max(0, Number(animal.inventario?.medicina) || 0),
      };
      animal.accion = animal.accion ?? null;
      animal.accionRestante = Math.max(0, Number(animal.accionRestante) || 0);
      animal.objetivoId = animal.objetivoId ?? null;
      animal.plan =
        animal.plan && Array.isArray(animal.plan.ruta)
          ? {
              accion: animal.plan.accion,
              objetivoId: animal.plan.objetivoId ?? null,
              ruta: animal.plan.ruta.filter((id) => Object.prototype.hasOwnProperty.call(LOCATIONS, id)),
            }
          : null;
      animal.reputacionLocal =
        animal.reputacionLocal && typeof animal.reputacionLocal === 'object' ? animal.reputacionLocal : {};
      if (isBrainV1(animal.cerebro)) {
        animal.cerebro = migrateBrainV1ToV2(animal.cerebro);
      } else if (!isValidBrain(animal.cerebro)) {
        let hash = 2166136261;
        for (let i = 0; i < animal.id.length; i++) {
          hash ^= animal.id.charCodeAt(i);
          hash = Math.imul(hash, 16777619);
        }
        animal.cerebro = createBrain(mulberry32(hash >>> 0));
      }
      if (!animal.aprendizaje) {
        animal.aprendizaje = {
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
        };
      } else {
        animal.aprendizaje.lambda ??= 0.1;
        animal.aprendizaje.gamma ??= 0.7;
        animal.aprendizaje.rewardWeights ??= { necesidades: 1, vida: 1, heridas: 1 };
        animal.aprendizaje.capacidadMemoria ??= 32;
        animal.aprendizaje.memoria ??= [];
      }
    }
    return world;
  } catch {
    return null;
  }
}

function safe(value: unknown, fallback = 0): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(100, n));
}

export function saveWorld(world: World): void {
  const raw = serializeWorld(world);
  memorySave = raw;
  void saveWorldToIdb(raw);
  if (!hasLocalStorage()) return;
  try {
    localStorage.setItem(WORLD_SAVE_KEY, raw);
  } catch {
    /* sin espacio o modo privado: se conserva la copia en memoria */
  }
}

export function hasLocalWorld(): boolean {
  if (!hasLocalStorage()) return false;
  try {
    return localStorage.getItem(WORLD_SAVE_KEY) !== null;
  } catch {
    return false;
  }
}

export async function loadWorldAsync(): Promise<World | null> {
  const local = loadWorld();
  if (local) return local;
  const raw = await loadWorldFromIdb();
  return raw ? deserializeWorld(raw) : null;
}

export function loadWorld(): World | null {
  let raw = memorySave;
  if (hasLocalStorage()) {
    try {
      raw = localStorage.getItem(WORLD_SAVE_KEY) ?? raw;
    } catch {
      /* ignore */
    }
  }
  if (!raw) return null;
  return deserializeWorld(raw);
}

export function clearWorld(): void {
  memorySave = null;
  void clearWorldIdb();
  if (!hasLocalStorage()) return;
  try {
    localStorage.removeItem(WORLD_SAVE_KEY);
  } catch {
    /* ignore */
  }
}

export function loadOrCreateWorld(count = 24): World {
  return loadWorld() ?? createWorld(randomSeed(), count);
}

/** Solo para tests: restablece la copia en memoria. */
export function resetMemoryStorage(): void {
  memorySave = null;
}
