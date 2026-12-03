import { create } from 'zustand';
import { Brain } from './ai/brain';
import { parseBrainExport } from './ai/brain-io';
import { applyPetAction } from './actions/pet';
import { mulberry32, randomSeed } from './ai/rng';
import { simulate } from './game/engine';
import { clonePet } from './game/state';
import { advanceTime } from './game/time';
import { applyOwnerAction as applyOwnerActionToPet } from './actions/owner';
import { putSave, clearSave } from './storage/db';
import {
  createDefaultSave,
  memoryBackend,
  SaveManager,
  SaveScheduler,
  SCHEMA_VERSION,
  type SaveData,
  type StorageBackend,
} from './storage/save';
import type { DisplayMode, OwnerAction, OwnerActionResult, Pet, PetAction, InventoryItem, MemorialEntry } from './types';

const backend: StorageBackend =
  typeof localStorage !== 'undefined' ? localStorage : memoryBackend();
const manager = new SaveManager(backend);
const scheduler = new SaveScheduler(manager);
const loaded = manager.load();

let brainInstance = new Brain(loaded.save.brain, loaded.save.seed);
const deathRng = mulberry32(loaded.save.seed ^ 0x9e3779b9);

/** Cerebro activo (un solo pet hasta v0.5). Lo usan el panel y el laboratorio. */
export const getBrain = (): Brain => brainInstance;

/** Velocidades del laboratorio (multiplican la velocidad base). */
export const TIME_SCALES = [1, 10, 60] as const;

interface GameStore {
  pet: Pet;
  monedas: number;
  inventario: InventoryItem[];
  decoracion: string[];
  logros: string[];
  vacacionesHasta: number;
  memorial: MemorialEntry[];
  simMinutesTotal: number;
  lastRealTs: number;
  clockRemainder: number;
  speed: number;
  /** Multiplicador de sesión del laboratorio; no se persiste. */
  timeScale: number;
  debug: boolean;
  display: DisplayMode | null;
  aviso: string | null;
  schemaVersion: number;
  /** Cambia al importar o reiniciar el cerebro para forzar re-render. */
  brainRevision: number;

  tick: (nowMs?: number) => void;
  catchUp: (nowMs?: number) => void;
  applyOwnerAction: (a: OwnerAction) => OwnerActionResult;
  forcePetAction: (a: PetAction) => void;
  chooseDisplay: (mode: DisplayMode) => void;
  setTimeScale: (scale: number) => void;
  toggleDebug: () => void;
  dismissAviso: () => void;
  saveNow: () => void;
  resetBrain: () => void;
  importBrain: (json: string) => { ok: boolean; error?: string };
  reset: () => void;
}

function buildSave(s: GameStore): SaveData {
  return {
    schemaVersion: SCHEMA_VERSION,
    pet: s.pet,
    monedas: s.monedas,
    inventario: s.inventario,
    decoracion: s.decoracion,
    logros: s.logros,
    vacacionesHasta: s.vacacionesHasta,
    memorial: s.memorial,
    simMinutesTotal: s.simMinutesTotal,
    lastRealTs: s.lastRealTs,
    clockRemainder: s.clockRemainder,
    seed: getBrain().seed,
    settings: { speed: s.speed, debug: s.debug, display: s.display },
    brain: getBrain().serialize(),
  };
}

const persist = (state: GameStore, force = false): void => {
  scheduler.maybeSave(() => buildSave(state), Date.now(), force);
  // Espejo asíncrono en IndexedDB (Dexie). No bloquea ni rompe si no hay IDB.
  try {
    void putSave(buildSave(state)).catch(() => {});
  } catch {
    /* ignore */
  }
};

const reloadBrain = (): void => {
  brainInstance = new Brain(undefined, randomSeed());
};

export const useGame = create<GameStore>()((set, get) => ({
  pet: loaded.save.pet,
  monedas: loaded.save.monedas,
  inventario: loaded.save.inventario ?? [],
  decoracion: loaded.save.decoracion ?? [],
  logros: loaded.save.logros ?? [],
  vacacionesHasta: loaded.save.vacacionesHasta ?? 0,
  memorial: loaded.save.memorial ?? [],
  simMinutesTotal: loaded.save.simMinutesTotal,
  lastRealTs: loaded.save.lastRealTs,
  clockRemainder: loaded.save.clockRemainder,
  speed: loaded.save.settings.speed,
  timeScale: 1,
  debug: loaded.save.settings.debug,
  display: loaded.save.settings.display,
  aviso: loaded.warnings.length > 0 ? loaded.warnings.join(' ') : null,
  schemaVersion: SCHEMA_VERSION,
  brainRevision: 0,

  tick: (nowMs) => {
    const state = get();
    const now = nowMs ?? Date.now();
    const avance = advanceTime(
      { lastRealTs: state.lastRealTs, remainder: state.clockRemainder },
      now,
      state.speed * state.timeScale,
    );

    if (avance.simMinutes < 1 || !state.pet.viva) {
      set({
        lastRealTs: avance.lastRealTs,
        clockRemainder: avance.remainder,
      });
      return;
    }

    const pet = clonePet(state.pet);
    const res = simulate(pet, brainInstance, avance.simMinutes, { rng: deathRng });

    set({
      pet,
      simMinutesTotal: state.simMinutesTotal + res.minutosSimulados,
      lastRealTs: avance.lastRealTs,
      clockRemainder: avance.remainder,
      aviso: res.muerte === 'edad' ? 'Tu mascota ha fallecido de vieja.' : state.aviso,
    });
    persist(get());
  },

  catchUp: (nowMs) => {
    const state = get();
    const now = nowMs ?? Date.now();
    const avance = advanceTime(
      { lastRealTs: state.lastRealTs, remainder: state.clockRemainder },
      now,
      state.speed * state.timeScale,
    );
    if (avance.simMinutes < 1) {
      set({ lastRealTs: avance.lastRealTs, clockRemainder: avance.remainder });
      return;
    }

    const pet = clonePet(state.pet);
    let aviso = state.aviso;
    let simulados = 0;

    if (pet.viva) {
      // El motor recorta a 72 h simuladas y protege la salud (E-04).
      const res = simulate(pet, brainInstance, avance.simMinutes, {
        rng: deathRng,
        offlineProtection: true,
      });
      simulados = res.minutosSimulados;
      if (res.muerte === 'edad') {
        aviso = 'Tu mascota ha fallecido de vieja mientras no estabas.';
      } else if (pet.stats.salud < 30) {
        aviso = 'Mientras no estabas tu mascota pasó apuros. Revísala cuanto antes.';
      } else if (res.minutosSimulados >= 60) {
        const horas = Math.floor(res.minutosSimulados / 60);
        aviso = `Mientras no estabas pasaron ${horas} h en el mundo de tu mascota.`;
      }
    }

    set({
      pet,
      simMinutesTotal: state.simMinutesTotal + simulados,
      lastRealTs: now,
      clockRemainder: avance.remainder,
      aviso,
    });
    persist(get(), true);
  },

  applyOwnerAction: (action) => {
    const state = get();
    if (!state.pet.viva) {
      return { ok: false, monedas: 0, reason: 'muerto' };
    }

    const pet = clonePet(state.pet);
    const result = applyOwnerActionToPet(pet, action);
    // F-05: solo se imita una acción que realmente ocurrió.
    if (result.ok) brainInstance.imitate(pet, action);

    set({
      pet,
      monedas: Math.max(0, Math.min(99_999, state.monedas + result.monedas)),
    });
    persist(get(), true);
    return result;
  },

  /** Ejecuta una acción del pet desde el laboratorio, sin entrenar la red. */
  forcePetAction: (action) => {
    const state = get();
    if (!state.pet.viva) return;
    const pet = clonePet(state.pet);
    applyPetAction(pet, action);
    set({ pet });
    persist(get(), true);
  },

  chooseDisplay: (mode) => {
    set({ display: mode });
    persist(get(), true);
  },

  setTimeScale: (scale) => {
    const valido = TIME_SCALES.includes(scale as (typeof TIME_SCALES)[number]) ? scale : 1;
    set({ timeScale: valido });
  },

  toggleDebug: () => {
    set({ debug: !get().debug });
    persist(get(), true);
  },

  dismissAviso: () => set({ aviso: null }),

  saveNow: () => persist(get(), true),

  resetBrain: () => {
    reloadBrain();
    set({ brainRevision: get().brainRevision + 1 });
    persist(get(), true);
  },

  importBrain: (json) => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(json);
    } catch {
      return { ok: false, error: 'El archivo no contiene JSON válido.' };
    }

    const result = parseBrainExport(parsed);
    if (!result.ok) return { ok: false, error: result.error };

    try {
      brainInstance = new Brain(result.state, result.state.seed);
    } catch {
      return { ok: false, error: 'No se pudo reconstruir el cerebro importado.' };
    }

    set({ brainRevision: get().brainRevision + 1 });
    persist(get(), true);
    return { ok: true };
  },

  reset: () => {
    manager.clear();
    try {
      void clearSave().catch(() => {});
    } catch {
      /* ignore */
    }
    reloadBrain();
    const fresh = createDefaultSave();
    set({
      pet: fresh.pet,
      monedas: 0,
      inventario: [],
      decoracion: [],
      logros: [],
      vacacionesHasta: 0,
      memorial: [],
      simMinutesTotal: 0,
      lastRealTs: fresh.lastRealTs,
      clockRemainder: 0,
      display: null,
      timeScale: 1,
      aviso: null,
      brainRevision: get().brainRevision + 1,
    });
    persist(get(), true);
  },
}));
