import { create } from 'zustand';
import { Brain } from './ai/brain';
import { parseBrainExport } from './ai/brain-io';
import { applyPetAction } from './actions/pet';
import { mulberry32, randomSeed } from './ai/rng';
import { simulate } from './game/engine';
import { clonePet } from './game/state';
import { createPetByType } from './game/species';
import { breedPets, canBreed } from './game/breeding';
import { playTogether } from './game/social';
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

const loadedPets = loaded.save.pets && loaded.save.pets.length ? loaded.save.pets : [loaded.save.pet];
const loadedBrainsRaw = loaded.save.brains && loaded.save.brains.length ? loaded.save.brains : [loaded.save.brain];
const loadedBrains = loadedBrainsRaw.map((b) => new Brain(b));
const loadedActiveIndex = Math.max(0, Math.min(loadedPets.length - 1, loaded.save.activePet ?? 0));
let brainInstance = loadedBrains[loadedActiveIndex] ?? loadedBrains[0] ?? new Brain(loaded.save.brain, loaded.save.seed);
const deathRng = mulberry32(loaded.save.seed ^ 0x9e3779b9);

/** Cerebro activo (un solo pet hasta v0.5). Lo usan el panel y el laboratorio. */
export const getBrain = (): Brain => brainInstance;

/** Velocidades del laboratorio (multiplican la velocidad base). */
export const TIME_SCALES = [1, 10, 60] as const;

interface GameStore {
  pets: Pet[];
  brains: Brain[];
  activePetIndex: number;
  pet: Pet;
  vinculo: number;
  herencia: number;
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
  adoptPet: (nombre?: string, tipo?: string) => boolean;
  adoptarMascota: (nombre?: string, tipo?: string) => boolean;
  setActivePet: (index: number) => void;
  switchPet: (index: number) => void;
  addPet: (nombre?: string, tipo?: string) => boolean;
  breed: () => boolean;
  setHerencia: (value: number) => void;
}

function buildSave(s: GameStore): SaveData {
  const brains = s.brains && s.brains.length ? s.brains : [getBrain()];
  const pets = s.pets && s.pets.length ? s.pets : [s.pet];
  return {
    schemaVersion: SCHEMA_VERSION,
    pet: s.pet,
    pets,
    mascotas: pets,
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
    settings: { speed: s.speed, debug: s.debug, display: s.display, herencia: s.herencia },
    brain: getBrain().serialize(),
    brains: brains.map((b) => b.serialize()),
    cerebros: brains.map((b) => b.serialize()),
    activePet: s.activePetIndex,
    mascotaActiva: s.activePetIndex,
    vinculo: s.vinculo,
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
  pets: loadedPets,
  brains: loadedBrains,
  activePetIndex: loadedActiveIndex,
  pet: loadedPets[loadedActiveIndex] ?? loaded.save.pet,
  vinculo: loaded.save.vinculo ?? 0,
  herencia: loaded.save.settings?.herencia ?? 50,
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

    if (avance.simMinutes < 1) {
      set({
        lastRealTs: avance.lastRealTs,
        clockRemainder: avance.remainder,
      });
      return;
    }

    const aliveBefore = state.pets.some((p) => p.viva);
    if (!aliveBefore) {
      set({ lastRealTs: avance.lastRealTs, clockRemainder: avance.remainder });
      return;
    }

    const pets = (state.pets.length ? state.pets : [state.pet]).map(clonePet);
    const activeIdx = Math.max(0, Math.min(pets.length - 1, state.activePetIndex ?? 0));
    if (state.pet) pets[activeIdx] = clonePet(state.pet);
    const brains = state.brains.length ? state.brains : [brainInstance];
    const memorial = [...state.memorial];
    let simulados = 0;

    for (let i = 0; i < pets.length; i++) {
      if (!pets[i].viva) continue;
      const res = simulate(pets[i], brains[i] ?? brainInstance, avance.simMinutes, { rng: deathRng });
      simulados = Math.max(simulados, res.minutosSimulados);
      // Imitación entre mascotas (peso 0.3).
      if (pets.length > 1) {
        const other = i === 0 ? 1 : 0;
        if (pets[other]?.viva && brains[i]?.lastDecision) {
          brains[other]?.imitatePet(pets[other], brains[i].lastDecision!.action, 0.3);
        }
      }
      if (res.muerte) {
        memorial.push({
          nombre: pets[i].nombre,
          edadMinutos: pets[i].edadMinutos,
          muerte: pets[i].muerte,
          monedas: state.monedas,
          fecha: Date.now(),
        });
      }
    }

    const alivePets: Pet[] = [];
    const aliveBrains: Brain[] = [];
    for (let i = 0; i < pets.length; i++) {
      if (pets[i].viva) {
        alivePets.push(pets[i]);
        aliveBrains.push(brains[i] ?? brainInstance);
      }
    }

    const finalPets = alivePets.length > 0 ? alivePets : pets;
    const finalBrains = aliveBrains.length > 0 ? aliveBrains : brains;
    const newActive = alivePets.length > 0
      ? Math.min(state.activePetIndex, alivePets.length - 1)
      : 0;
    const avisoMuerte = pets.some((p) => !p.viva && p.muerte === 'edad')
      ? 'Tu mascota ha fallecido de vieja.'
      : state.aviso;

    set({
      pets: finalPets,
      brains: finalBrains,
      activePetIndex: newActive,
      pet: finalPets[newActive] ?? finalPets[0] ?? state.pet,
      vinculo: finalPets.length >= 2 ? state.vinculo : 0,
      memorial,
      simMinutesTotal: state.simMinutesTotal + simulados,
      lastRealTs: avance.lastRealTs,
      clockRemainder: avance.remainder,
      aviso: avisoMuerte,
    });
    brainInstance = get().brains[get().activePetIndex] ?? brainInstance;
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

    const pets = (state.pets.length ? state.pets : [state.pet]).map(clonePet);
    const activeIdx = Math.max(0, Math.min(pets.length - 1, state.activePetIndex ?? 0));
    if (state.pet) pets[activeIdx] = clonePet(state.pet);
    const brains = state.brains.length ? state.brains : [brainInstance];
    const memorial = [...state.memorial];
    let simulados = 0;
    let aviso = state.aviso;

    for (let i = 0; i < pets.length; i++) {
      if (!pets[i].viva) continue;
      const res = simulate(pets[i], brains[i] ?? brainInstance, avance.simMinutes, {
        rng: deathRng,
        offlineProtection: true,
      });
      simulados = Math.max(simulados, res.minutosSimulados);
      if (res.muerte === 'edad') {
        aviso = 'Tu mascota ha fallecido de vieja mientras no estabas.';
        memorial.push({
          nombre: pets[i].nombre,
          edadMinutos: pets[i].edadMinutos,
          muerte: pets[i].muerte,
          monedas: state.monedas,
          fecha: Date.now(),
        });
      } else if (pets[i].stats.salud < 30) {
        aviso = 'Mientras no estabas tu mascota pasó apuros. Revísala cuanto antes.';
      } else if (res.minutosSimulados >= 60 && aviso === state.aviso) {
        const horas = Math.floor(res.minutosSimulados / 60);
        aviso = `Mientras no estabas pasaron ${horas} h en el mundo de tu mascota.`;
      }
    }

    const alivePets: Pet[] = [];
    const aliveBrains: Brain[] = [];
    for (let i = 0; i < pets.length; i++) {
      if (pets[i].viva) {
        alivePets.push(pets[i]);
        aliveBrains.push(brains[i] ?? brainInstance);
      }
    }
    const finalPets = alivePets.length > 0 ? alivePets : pets;
    const finalBrains = aliveBrains.length > 0 ? aliveBrains : brains;
    const newActive = alivePets.length > 0 ? Math.min(state.activePetIndex, alivePets.length - 1) : 0;

    set({
      pets: finalPets,
      brains: finalBrains,
      activePetIndex: newActive,
      pet: finalPets[newActive] ?? finalPets[0] ?? state.pet,
      vinculo: finalPets.length >= 2 ? state.vinculo : 0,
      memorial,
      simMinutesTotal: state.simMinutesTotal + simulados,
      lastRealTs: now,
      clockRemainder: avance.remainder,
      aviso,
    });
    brainInstance = get().brains[get().activePetIndex] ?? brainInstance;
    persist(get(), true);
  },

  applyOwnerAction: (action) => {
    const state = get();
    if (!state.pet.viva) {
      return { ok: false, monedas: 0, reason: 'muerto' };
    }

    const pets = (state.pets.length ? state.pets : [state.pet]).map(clonePet);
    const active = Math.max(0, Math.min(pets.length - 1, state.activePetIndex ?? 0));
    pets[active] = clonePet(state.pet);
    const pet = pets[active];
    const brains = state.brains.length ? state.brains : [brainInstance];
    const brain = brains[active] ?? brainInstance;
    const result = applyOwnerActionToPet(pet, action);
    // F-05: solo se imita una acción que realmente ocurrió.
    if (result.ok) brain.imitate(pet, action);

    // Vínculo: jugar juntos si hay segunda mascota.
    if (result.ok && pets.length > 1 && action === 'jugar_con') {
      const other = active === 0 ? 1 : 0;
      if (pets[other]) {
        playTogether(pet, pets[other], 2);
      }
    }

    pets[active] = pet;
    set({
      pets,
      pet: pets[active],
      vinculo: pets.length > 1 ? pets[0].vinculo : state.vinculo,
      monedas: Math.max(0, Math.min(99_999, state.monedas + result.monedas)),
    });
    brainInstance = get().brains[get().activePetIndex] ?? brainInstance;
    persist(get(), true);
    return result;
  },

  /** Ejecuta una acción del pet desde el laboratorio, sin entrenar la red. */
  forcePetAction: (action) => {
    const state = get();
    if (!state.pet.viva) return;
    const pets = (state.pets.length ? state.pets : [state.pet]).map(clonePet);
    const active = Math.max(0, Math.min(pets.length - 1, state.activePetIndex ?? 0));
    pets[active] = clonePet(state.pet);
    const pet = pets[active];
    applyPetAction(pet, action);
    pets[active] = pet;
    set({ pets, pet: pets[active] });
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
    const state = get();
    const active = state.activePetIndex;
    const brains = state.brains.length ? [...state.brains] : [brainInstance];
    const newBrain = new Brain(undefined, randomSeed());
    brains[active] = newBrain;
    brainInstance = newBrain;
    set({ brains, brainRevision: get().brainRevision + 1 });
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
      const newBrain = new Brain(result.state, result.state.seed);
      const state = get();
      const active = state.activePetIndex;
      const brains = state.brains.length ? [...state.brains] : [brainInstance];
      brains[active] = newBrain;
      brainInstance = newBrain;
      set({ brains, brainRevision: get().brainRevision + 1 });
    } catch {
      return { ok: false, error: 'No se pudo reconstruir el cerebro importado.' };
    }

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
    const freshBrain = new Brain(fresh.brain);
    brainInstance = freshBrain;
    set({
      pets: [fresh.pet],
      brains: [freshBrain],
      activePetIndex: 0,
      pet: fresh.pet,
      vinculo: 0,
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

  adoptPet: (nombre, tipo) => {
    const state = get();
    if (state.pets.length >= 2) return false;
    const t = tipo === 'gato' || tipo === 'cat' ? 'gato' : 'perro';
    const pet = createPetByType(nombre, t);
    const brain = new Brain(undefined, randomSeed());
    const pets = [...state.pets, pet];
    const brains = [...state.brains, brain];
    set({ pets, brains, vinculo: 0 });
    persist(get(), true);
    return true;
  },
  adoptarMascota: (nombre, tipo) => get().adoptPet(nombre, tipo),
  addPet: (nombre, tipo) => get().adoptPet(nombre, tipo),

  setActivePet: (index) => {
    const state = get();
    if (index < 0 || index >= state.pets.length) return;
    brainInstance = state.brains[index] ?? brainInstance;
    set({ activePetIndex: index, pet: state.pets[index] });
  },
  switchPet: (index) => get().setActivePet(index),

  setHerencia: (value) => {
    set({ herencia: Math.max(0, Math.min(100, Math.round(value))) });
    persist(get(), true);
  },

  breed: () => {
    const state = get();
    if (!canBreed(state.pets)) return false;
    if (state.pets.length >= 2) {
      // No room for a third active pet: replace? Instead, only allow if <2? v0.6 allows reproduction but max 2 actives.
      // We'll not add a third; instead store last offspring in memorial? For simplicity, do nothing if full.
    }
    const [a, b] = state.pets;
    const brainA = state.brains[0] ?? brainInstance;
    const brainB = state.brains[1] ?? brainInstance;
    const result = breedPets(a, b, brainA.serialize(), brainB.serialize(), state.herencia);
    // If there is room, add; otherwise replace second pet.
    let pets = [...state.pets];
    let brains = [...state.brains];
    if (pets.length < 2) {
      pets.push(result.pet);
      brains.push(new Brain(result.brain));
    } else {
      // replace second slot with offspring
      pets[1] = result.pet;
      brains[1] = new Brain(result.brain);
    }
    set({ pets, brains, pet: pets[state.activePetIndex] ?? pets[0], vinculo: 0 });
    persist(get(), true);
    return true;
  },
}));
