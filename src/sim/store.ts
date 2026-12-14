import { create } from 'zustand';
import { SimulationClock } from './clock';
import { randomSeed } from './rng';
import { createWorld, isRelated, tickWorld } from './world';
import {
  adminAdjustReputation,
  adminCreateAnimal,
  adminGiveResources,
  adminGiveWorldResources,
  adminHealAnimal,
  adminMutateAnimal,
  adminInjureAnimal,
  adminRemoveAnimal,
  adminForcePair,
  adminSetPregnancy,
  adminSetRole,
  adminSetRules,
  adminSetTime,
  adminTeleport,
} from './world';
import {
  clearWorld,
  deserializeWorld,
  hasLocalWorld,
  loadOrCreateWorld,
  loadWorldAsync,
  saveWorld,
  serializeWorld,
} from './storage';
import { adminPopulate, adminTriggerCatastrophe } from './world';
import type { CatastropheType, CreateAnimalOptions, LocationId, SimRole, World, WorldRules } from './types';

const SAVE_EVERY_MS = 10_000;

let tickWorker: Worker | null = null;
let workerUnavailable = false;
let workerBusy = false;
let requestSeq = 0;
let pendingRequest: { requestId: number; revision: number } | null = null;
let simClock: SimulationClock | null = null;
let simClockSpeed = 0;

function ensureWorker(): Worker | null {
  if (workerUnavailable) return null;
  if (tickWorker) return tickWorker;
  if (typeof Worker === 'undefined') {
    workerUnavailable = true;
    return null;
  }
  try {
    tickWorker = new Worker(new URL('./tick.worker.ts', import.meta.url), { type: 'module' });
    tickWorker.onmessage = (event: MessageEvent) => {
      workerBusy = false;
      const pending = pendingRequest;
      if (!pending || event.data?.type !== 'tick-result' || event.data.requestId !== pending.requestId) return;
      pendingRequest = null;
      const state = useWorld.getState();
      if (state.worldRevision !== pending.revision) return;
      const nextWorld = event.data.world as World;
      const summary = event.data.summary as { muertes: number; nacimientos: number };
      useWorld.setState({
        world: nextWorld,
        lastRealTs: Date.now(),
        remainderMs: 0,
        selectedId: selectedStillExists(nextWorld, state.selectedId),
        worldRevision: pending.revision + 1,
      });
      if (summary.muertes > 0 || summary.nacimientos > 0 || Date.now() - state.lastSaveTs > SAVE_EVERY_MS) {
        saveWorld(nextWorld);
        useWorld.setState({ lastSaveTs: Date.now() });
      }
    };
    tickWorker.onerror = () => {
      workerUnavailable = true;
      workerBusy = false;
      pendingRequest = null;
      tickWorker?.terminate();
      tickWorker = null;
    };
    return tickWorker;
  } catch {
    workerUnavailable = true;
    return null;
  }
}

interface WorldStore {
  world: World;
  selectedId: string | null;
  lastRealTs: number;
  remainderMs: number;
  lastSaveTs: number;
  /** Cambia con cada mutación para descartar ticks de Worker obsoletos. */
  worldRevision: number;

  tick: (nowMs?: number) => void;
  select: (id: string | null) => void;
  setPaused: (paused: boolean) => void;
  setSpeed: (speed: number) => void;
  createAnimal: (opts: CreateAnimalOptions) => string | null;
  removeAnimal: (id: string) => void;
  healAnimal: (id: string) => void;
  injureAnimal: (id: string) => void;
  teleportAnimal: (id: string, location: LocationId) => void;
  giveResources: (id: string) => void;
  giveWorldResources: () => void;
  mutateAnimal: (id: string) => void;
  setRules: (rules: Partial<WorldRules>) => void;
  triggerCatastrophe: (tipo: CatastropheType, dias?: number) => void;
  populate: (count?: number) => void;
  setRole: (id: string, rol: SimRole) => void;
  setPregnancy: (id: string, dias: number) => void;
  forcePair: (id: string, otherId?: string) => boolean;
  adjustReputation: (id: string, delta: number) => void;
  setTime: (dia: number, minuto: number) => void;
  saveNow: () => void;
  resetWorld: () => void;
  exportWorld: () => string;
  importWorld: (json: string) => { ok: boolean; error?: string };
}

const initialWorld = loadOrCreateWorld();
const initialSelected =
  initialWorld.animales.find((a) => a.viva)?.id ?? initialWorld.animales[0]?.id ?? null;

function selectedStillExists(world: World, selectedId: string | null): string | null {
  if (selectedId && world.animales.some((a) => a.id === selectedId)) return selectedId;
  return world.animales.find((a) => a.viva)?.id ?? world.animales[0]?.id ?? null;
}

export const useWorld = create<WorldStore>()((set, get) => ({
  world: initialWorld,
  selectedId: initialSelected,
  lastRealTs: Date.now(),
  remainderMs: 0,
  lastSaveTs: 0,
  worldRevision: 0,

  tick: (nowMs) => {
    const state = get();
    const now = nowMs ?? Date.now();
    const world = state.world;
    if (world.pausado) {
      set({ lastRealTs: now, remainderMs: 0 });
      return;
    }
    const speed = Math.max(1, world.velocidad);
    const msPerMinute = 1000 / speed;
    const elapsed = Math.max(0, now - state.lastRealTs) + state.remainderMs;
    if (simClockSpeed !== speed || !simClock) {
      simClock = new SimulationClock({ fixedDtMs: msPerMinute, maxCatchUpSteps: 1440 });
      simClockSpeed = speed;
    }
    const steps = simClock.consume(elapsed);
    if (steps < 1) {
      set({ lastRealTs: now, remainderMs: simClock.accumulator });
      return;
    }
    // Evita simular horas de golpe si la pestaña estuvo bloqueada.
    const toSim = Math.min(1440, steps);
    const selected = world.animales.find((a) => a.id === state.selectedId);
    const worker = ensureWorker();
    if (worker) {
      if (workerBusy) return;
      const requestId = ++requestSeq;
      workerBusy = true;
      pendingRequest = { requestId, revision: state.worldRevision };
      worker.postMessage({
        type: 'tick',
        requestId,
        world,
        minutes: toSim,
        foco: selected?.ubicacion,
      });
      return;
    }

    // Respaldo sin Worker (también se usa en entornos sin Web Worker).
    const summary = tickWorld(world, toSim, selected?.ubicacion);
    const nextWorld = { ...world };
    set({
      world: nextWorld,
      lastRealTs: now,
              remainderMs: simClock?.accumulator ?? 0,
      selectedId: selectedStillExists(nextWorld, state.selectedId),
      worldRevision: state.worldRevision + 1,
    });
    if (summary.muertes > 0 || summary.nacimientos > 0 || now - state.lastSaveTs > SAVE_EVERY_MS) {
      saveWorld(nextWorld);
      set({ lastSaveTs: now });
    }
  },

  select: (id) => set({ selectedId: id }),

  setPaused: (paused) => {
    const world = { ...get().world, pausado: paused };
    set({ world, lastRealTs: Date.now(), remainderMs: 0, worldRevision: get().worldRevision + 1 });
    saveWorld(world);
  },

  setSpeed: (speed) => {
    const valid = [1, 10, 60].includes(speed) ? speed : 1;
    const world = { ...get().world, velocidad: valid };
    set({
      world,
      lastRealTs: Date.now(),
      remainderMs: 0,
      worldRevision: get().worldRevision + 1,
    });
    saveWorld(world);
  },

  createAnimal: (opts) => {
    const world = get().world;
    const animal = adminCreateAnimal(world, opts);
    const next = { ...world };
    set({ world: next, selectedId: animal.id, worldRevision: get().worldRevision + 1 });
    saveWorld(next);
    return animal.id;
  },

  removeAnimal: (id) => {
    const world = get().world;
    if (!adminRemoveAnimal(world, id)) return;
    const next = { ...world };
    set({ world: next, selectedId: selectedStillExists(next, get().selectedId), worldRevision: get().worldRevision + 1 });
    saveWorld(next);
  },

  healAnimal: (id) => {
    const world = get().world;
    if (adminHealAnimal(world, id)) {
      const next = { ...world };
      set({ world: next, worldRevision: get().worldRevision + 1 });
      saveWorld(next);
    }
  },

  injureAnimal: (id) => {
    const world = get().world;
    if (adminInjureAnimal(world, id)) {
      const next = { ...world };
      set({ world: next, worldRevision: get().worldRevision + 1 });
      saveWorld(next);
    }
  },

  teleportAnimal: (id, location) => {
    const world = get().world;
    if (adminTeleport(world, id, location)) {
      const next = { ...world };
      set({ world: next, worldRevision: get().worldRevision + 1 });
      saveWorld(next);
    }
  },

  giveResources: (id) => {
    const world = get().world;
    if (adminGiveResources(world, id)) {
      const next = { ...world };
      set({ world: next, worldRevision: get().worldRevision + 1 });
      saveWorld(next);
    }
  },

  giveWorldResources: () => {
    const world = get().world;
    adminGiveWorldResources(world);
    const next = { ...world };
    set({ world: next, worldRevision: get().worldRevision + 1 });
    saveWorld(next);
  },

  mutateAnimal: (id) => {
    const world = get().world;
    if (adminMutateAnimal(world, id)) {
      const next = { ...world };
      set({ world: next, worldRevision: get().worldRevision + 1 });
      saveWorld(next);
    }
  },

  setRules: (rules) => {
    const world = get().world;
    adminSetRules(world, rules);
    const next = { ...world };
    set({ world: next, worldRevision: get().worldRevision + 1 });
    saveWorld(next);
  },

  triggerCatastrophe: (tipo, dias = 3) => {
    const world = get().world;
    adminTriggerCatastrophe(world, tipo, dias);
    const next = { ...world };
    set({ world: next, worldRevision: get().worldRevision + 1 });
    saveWorld(next);
  },

  populate: (count = 10) => {
    const world = get().world;
    adminPopulate(world, count);
    const next = { ...world };
    set({ world: next, worldRevision: get().worldRevision + 1 });
    saveWorld(next);
  },

  setRole: (id, rol) => {
    const world = get().world;
    if (!adminSetRole(world, id, rol)) return;
    const next = { ...world };
    set({ world: next, worldRevision: get().worldRevision + 1 });
    saveWorld(next);
  },

  setPregnancy: (id, dias) => {
    const world = get().world;
    if (!adminSetPregnancy(world, id, dias)) return;
    const next = { ...world };
    set({ world: next, worldRevision: get().worldRevision + 1 });
    saveWorld(next);
  },

  forcePair: (id, otherId) => {
    const world = get().world;
    const a = world.animales.find((x) => x.id === id);
    if (!a) return false;
    let bId = otherId;
    if (!bId) {
      const candidate = world.animales.find(
        (x) =>
          x.id !== id &&
          x.viva &&
          (x.stage === 'adulto' || x.stage === 'anciano') &&
          x.sexo !== a.sexo &&
          !isRelated(a, x),
      );
      bId = candidate?.id;
    }
    if (!bId) return false;
    if (!adminForcePair(world, id, bId)) return false;
    const next = { ...world };
    set({ world: next, worldRevision: get().worldRevision + 1 });
    saveWorld(next);
    return true;
  },

  adjustReputation: (id, delta) => {
    const world = get().world;
    if (!adminAdjustReputation(world, id, delta)) return;
    const next = { ...world };
    set({ world: next, worldRevision: get().worldRevision + 1 });
    saveWorld(next);
  },

  setTime: (dia, minuto) => {
    const world = get().world;
    adminSetTime(world, dia, minuto);
    const next = { ...world };
    set({ world: next, lastRealTs: Date.now(), remainderMs: 0, worldRevision: get().worldRevision + 1 });
    saveWorld(next);
  },

  saveNow: () => {
    saveWorld(get().world);
    set({ lastSaveTs: Date.now() });
  },

  resetWorld: () => {
    clearWorld();
    simClock = null;
    simClockSpeed = 0;
    pendingRequest = null;
    workerBusy = false;
    const world = createWorld(randomSeed(), 100);
    set({
      world,
      selectedId: world.animales.find((a) => a.viva)?.id ?? null,
      lastRealTs: Date.now(),
      remainderMs: 0,
      lastSaveTs: 0,
      worldRevision: get().worldRevision + 1,
    });
    saveWorld(world);
  },

  exportWorld: () => serializeWorld(get().world),

  importWorld: (json) => {
    const world = deserializeWorld(json);
    if (!world) return { ok: false, error: 'El archivo no contiene un mundo válido.' };
    simClock = null;
    simClockSpeed = 0;
    pendingRequest = null;
    workerBusy = false;
    set({
      world,
      selectedId: world.animales.find((a) => a.viva)?.id ?? null,
      lastRealTs: Date.now(),
      remainderMs: 0,
      worldRevision: get().worldRevision + 1,
    });
    saveWorld(world);
    return { ok: true };
  },
}));

// Si no hay guardado en localStorage, intenta recuperar la copia de IndexedDB.
if (typeof window !== 'undefined' && !hasLocalWorld()) {
  void loadWorldAsync().then((world) => {
    if (!world || hasLocalWorld()) return;
    useWorld.setState({
      world,
      selectedId: world.animales.find((a) => a.viva)?.id ?? null,
      lastRealTs: Date.now(),
      remainderMs: 0,
      worldRevision: useWorld.getState().worldRevision + 1,
    });
    saveWorld(world);
  });
}
