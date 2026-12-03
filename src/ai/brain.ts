import { NeuralNet, type SerializedNet } from './neural-net';
import { checkInstinct } from './instinct';
import { PET_ACTIONS, type Decision, type OwnerAction, type Pet, type PetAction } from '../types';
import { mulberry32, randomSeed, type Rng } from './rng';

export const INPUT_SIZE = 16;
export const HIDDEN_1 = 16;
export const HIDDEN_2 = 12;
export const OUTPUT_SIZE = PET_ACTIONS.length;
/** Un entrenamiento cada 60 ticks (1 hora simulada). */
export const TICKS_PER_TRAIN = 60;
export const REPLAY_CAPACITY = 500;
export const LOSS_HISTORY_CAPACITY = 100;
const LEARNING_RATE = 0.05;
const METRICS_SAMPLE = 64;

export interface Experience {
  state: number[];
  actionIdx: number;
  weight: number;
}

export interface DecisionCounts {
  instinto: number;
  red: number;
  exploracion: number;
}

export interface BrainState {
  net: SerializedNet;
  replay: Experience[];
  seed: number;
  ticksDesdeEntreno: number;
  trainCount: number;
  /** Contadores de sesión, persistidos para el panel de métricas. */
  decisionCounts?: DecisionCounts;
  /** Media de pérdida de los últimos entrenamientos (máx. 100). */
  lossHistory?: number[];
  /** Checkpoint anti-NaN: mejores pesos conocidos. */
  checkpoint?: SerializedNet | null;
}

export interface BrainMetrics {
  replaySize: number;
  loss: number | null;
  top1: number | null;
  /** Entropía normalizada de la política, 0 (segura) a 1 (uniforme). */
  entropy: number | null;
  finite: boolean;
  trainCount: number;
  counts: DecisionCounts;
  latencyLastMs: number | null;
  latencyAvgMs: number | null;
}

export interface Habit {
  /** Clave interna del contexto. */
  key: string;
  /** Etiqueta legible: franja horaria, hambre y energía. */
  label: string;
  accion: PetAction;
  hits: number;
  total: number;
  confidence: number;
}

const emptyCounts = (): DecisionCounts => ({ instinto: 0, red: 0, exploracion: 0 });

const nowMs = (): number =>
  typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();

/** Hora del día (0-24) a partir de las entradas sin/cos del vector de estado. */
function hourFromState(state: number[]): number {
  const sin = state[6] * 2 - 1;
  const cos = state[7] * 2 - 1;
  let angle = Math.atan2(sin, cos);
  if (angle < 0) angle += Math.PI * 2;
  return (angle / (Math.PI * 2)) * 24;
}

function hourLabel(hour: number): string {
  const start = Math.floor(hour / 4) * 4;
  const end = start + 4;
  return `${String(start).padStart(2, '0')}–${String(end).padStart(2, '0')} h`;
}

function band(value: number, low: number, high: number, labels: [string, string, string]): string {
  if (value < low) return labels[0];
  if (value < high) return labels[1];
  return labels[2];
}

export class Brain {
  net: NeuralNet;
  replay: Experience[];
  seed: number;
  ticksDesdeEntreno: number;
  trainCount: number;
  decisionCounts: DecisionCounts;
  lossHistory: number[];
  checkpoint: SerializedNet | null;
  bestLoss: number | null;
  lastDecision: Decision | null = null;
  lastLatencyMs: number | null = null;
  latencyAvgMs: number | null = null;

  private rng: Rng;
  private lr = LEARNING_RATE;

  constructor(state?: BrainState, seed: number = randomSeed()) {
    this.seed = state?.seed ?? seed;
    this.rng = mulberry32(this.seed);
    this.net = state
      ? NeuralNet.deserialize(state.net, this.rng)
      : new NeuralNet(INPUT_SIZE, HIDDEN_1, HIDDEN_2, OUTPUT_SIZE, this.rng);
    this.replay = state?.replay ? state.replay.slice(-REPLAY_CAPACITY) : [];
    this.ticksDesdeEntreno = state?.ticksDesdeEntreno ?? 0;
    this.trainCount = state?.trainCount ?? 0;
    this.decisionCounts = state?.decisionCounts ?? emptyCounts();
    this.lossHistory = state?.lossHistory?.slice(-LOSS_HISTORY_CAPACITY) ?? [];
    this.checkpoint = state?.checkpoint ?? null;
    this.bestLoss = null;
  }

  /**
   * Vector de entrada (16). Todo queda en [0, 1] para que la red no dependa de
   * la escala de los stats (F-10).
   */
  encode(pet: Pet): number[] {
    const s = pet.stats;
    const minutoDelDia = ((pet.edadMinutos % 1440) + 1440) % 1440;
    const angulo = (minutoDelDia / 1440) * Math.PI * 2;
    return [
      s.hambre / 100,
      s.sed / 100,
      s.energia / 100,
      s.higiene / 100,
      s.felicidad / 100,
      s.salud / 100,
      (Math.sin(angulo) + 1) / 2,
      (Math.cos(angulo) + 1) / 2,
      Math.min(1, pet.edadMinutos / (55 * 1440)),
      pet.ultimaAccion === 'comer' ? 1 : 0,
      pet.ultimaAccion === 'jugar' ? 1 : 0,
      pet.ultimaAccion === 'dormir' ? 1 : 0,
      pet.otroPetCerca ? 1 : 0, // otro pet presente (v0.5)
      pet.comidaEnPlato / 100,
      pet.aguaEnPlato / 100,
      pet.jugueteDisponible ? 1 : 0,
    ];
  }

  decide(pet: Pet): PetAction {
    const state = this.encode(pet);
    const instinct = checkInstinct(pet);
    if (instinct) {
      this.decisionCounts.instinto += 1;
      this.lastDecision = {
        source: 'instinto',
        action: instinct,
        probs: new Array(OUTPUT_SIZE).fill(0),
        state,
        timestamp: Date.now(),
      };
      return instinct;
    }

    if (this.rng() < pet.epsilon) {
      this.decisionCounts.exploracion += 1;
      const i = Math.floor(this.rng() * OUTPUT_SIZE);
      this.lastDecision = {
        source: 'exploracion',
        action: PET_ACTIONS[i],
        probs: new Array(OUTPUT_SIZE).fill(1 / OUTPUT_SIZE),
        state,
        timestamp: Date.now(),
      };
      return PET_ACTIONS[i];
    }

    const t0 = nowMs();
    const { probs } = this.net.forward(state);
    this.recordLatency(nowMs() - t0);

    let best = 0;
    for (let i = 1; i < probs.length; i++) if (probs[i] > probs[best]) best = i;
    this.decisionCounts.red += 1;
    this.lastDecision = {
      source: 'red',
      action: PET_ACTIONS[best],
      probs,
      state,
      timestamp: Date.now(),
    };
    return PET_ACTIONS[best];
  }

  private recordLatency(ms: number): void {
    this.lastLatencyMs = ms;
    this.latencyAvgMs = this.latencyAvgMs === null ? ms : this.latencyAvgMs * 0.9 + ms * 0.1;
  }

  /** Observa al dueño → imitación supervisada (peso 1.0). */
  imitate(pet: Pet, action: OwnerAction): void {
    const actionIdx = OWNER_TO_PET[action];
    if (actionIdx === undefined || actionIdx < 0) return;
    this.replay.push({ state: this.encode(pet), actionIdx, weight: 1.0 });
    if (this.replay.length > REPLAY_CAPACITY) this.replay.shift();
  }

  /** Imitación entre mascotas (peso 0.3 por defecto, v0.5.0). */
  imitatePet(pet: Pet, action: PetAction, weight = 0.3): void {
    const actionIdx = PET_ACTIONS.indexOf(action);
    if (actionIdx < 0) return;
    this.replay.push({ state: this.encode(pet), actionIdx, weight });
    if (this.replay.length > REPLAY_CAPACITY) this.replay.shift();
  }

  /** Alias en español. */
  imitarMascota(pet: Pet, action: PetAction, weight = 0.3): void {
    this.imitatePet(pet, action, weight);
  }

  /** Recompensa real: registra el resultado de una acción autónoma. */
  reward(prev: Pet, action: PetAction, effective: boolean): void {
    const idx = PET_ACTIONS.indexOf(action);
    if (idx < 0) return;
    const r = effective ? 0.1 : 0.0;
    if (r === 0) return;
    this.replay.push({ state: this.encode(prev), actionIdx: idx, weight: r });
    if (this.replay.length > REPLAY_CAPACITY) this.replay.shift();
  }

  /** Restaura el checkpoint anti-NaN si existe. */
  restoreCheckpoint(): boolean {
    if (!this.checkpoint) return false;
    try {
      this.net = NeuralNet.deserialize(this.checkpoint, this.rng);
      return true;
    } catch {
      return false;
    }
  }

  /** Un paso del bucle: cuenta ticks y entrena cada hora simulada (F-04). */
  afterStep(): void {
    this.ticksDesdeEntreno += 1;
    if (this.ticksDesdeEntreno >= TICKS_PER_TRAIN) {
      this.ticksDesdeEntreno = 0;
      this.train();
    }
  }

  /** SGD sobre una muestra del replay buffer. */
  train(batchSize = 32): boolean {
    if (this.replay.length < 8) return false;
    // Checkpoint anti-NaN: guardamos los pesos antes de entrenar.
    const checkpointPrevio = this.net.serialize();
    let perdida = 0;
    for (let k = 0; k < batchSize; k++) {
      const exp = this.replay[Math.floor(this.rng() * this.replay.length)];
      perdida += this.net.trainStep(exp.state, exp.actionIdx, exp.weight, this.lr);
    }
    const media = perdida / batchSize;
    if (!Number.isFinite(media) || !this.net.hasFiniteWeights()) {
      // Revertir al checkpoint anterior.
      try {
        this.net = NeuralNet.deserialize(checkpointPrevio, this.rng);
      } catch {
        /* mantener */
      }
      return false;
    }
    this.trainCount += 1;
    this.lossHistory.push(media);
    if (this.lossHistory.length > LOSS_HISTORY_CAPACITY) this.lossHistory.shift();
    // Actualizar checkpoint si es el mejor.
    if (this.bestLoss === null || media < this.bestLoss) {
      this.bestLoss = media;
      this.checkpoint = this.net.serialize();
    }
    return true;
  }

  /**
   * Métricas para el panel: pérdida, acierto imitando, entropía, contadores y
   * latencia. Se calculan sobre una muestra del replay, sin entrenar.
   */
  metrics(sampleLimit = METRICS_SAMPLE): BrainMetrics {
    const finite = this.net.hasFiniteWeights();
    const base: BrainMetrics = {
      replaySize: this.replay.length,
      loss: null,
      top1: null,
      entropy: null,
      finite,
      trainCount: this.trainCount,
      counts: { ...this.decisionCounts },
      latencyLastMs: this.lastLatencyMs,
      latencyAvgMs: this.latencyAvgMs,
    };
    if (this.replay.length === 0) return base;

    const step = Math.max(1, Math.floor(this.replay.length / sampleLimit));
    let muestras = 0;
    let perdida = 0;
    let aciertos = 0;
    let entropia = 0;

    for (let i = 0; i < this.replay.length && muestras < sampleLimit; i += step) {
      const exp = this.replay[i];
      const { probs } = this.net.forward(exp.state);
      let mejor = 0;
      for (let j = 1; j < probs.length; j++) if (probs[j] > probs[mejor]) mejor = j;
      if (mejor === exp.actionIdx) aciertos += 1;
      perdida += -Math.log(Math.max(probs[exp.actionIdx], 1e-12));
      entropia += -probs.reduce((s, p) => (p > 0 ? s + p * Math.log(p) : s), 0);
      muestras += 1;
    }

    return {
      ...base,
      loss: perdida / muestras,
      top1: aciertos / muestras,
      entropy: entropia / muestras / Math.log(OUTPUT_SIZE),
    };
  }

  /**
   * Hábitos observados: agrupa el replay por contexto (franja horaria, hambre y
   * energía) y devuelve la acción más frecuente con su confianza.
   */
  habits(minHits = 2, limit = 10): Habit[] {
    interface Grupo {
      label: string;
      total: number;
      acciones: Map<PetAction, number>;
    }
    const grupos = new Map<string, Grupo>();

    for (const exp of this.replay) {
      const hour = hourFromState(exp.state);
      const hora = hourLabel(hour);
      const hambre = band(exp.state[0], 0.4, 0.7, ['hambre baja', 'hambre media', 'hambre alta']);
      const energia = band(exp.state[2], 0.3, 0.65, [
        'energía baja',
        'energía media',
        'energía alta',
      ]);
      const key = `${hora}|${hambre}|${energia}`;
      const grupo = grupos.get(key) ?? {
        label: `${hora} · ${hambre} · ${energia}`,
        total: 0,
        acciones: new Map<PetAction, number>(),
      };
      const accion = PET_ACTIONS[exp.actionIdx];
      if (!accion) continue;
      grupo.acciones.set(accion, (grupo.acciones.get(accion) ?? 0) + 1);
      grupo.total += 1;
      grupos.set(key, grupo);
    }

    const habitos: Habit[] = [];
    for (const [key, grupo] of grupos) {
      let mejor: PetAction | null = null;
      let hits = 0;
      for (const [accion, cuenta] of grupo.acciones) {
        if (cuenta > hits) {
          hits = cuenta;
          mejor = accion;
        }
      }
      if (!mejor || hits < minHits) continue;
      habitos.push({
        key,
        label: grupo.label,
        accion: mejor,
        hits,
        total: grupo.total,
        confidence: hits / grupo.total,
      });
    }

    return habitos.sort((a, b) => b.hits - a.hits || b.confidence - a.confidence).slice(0, limit);
  }

  serialize(): BrainState {
    return {
      net: this.net.serialize(),
      replay: this.replay,
      seed: this.seed,
      ticksDesdeEntreno: this.ticksDesdeEntreno,
      trainCount: this.trainCount,
      decisionCounts: { ...this.decisionCounts },
      lossHistory: this.lossHistory,
      checkpoint: this.checkpoint,
    };
  }

  debugInfo() {
    return {
      lastDecision: this.lastDecision,
      replaySize: this.replay.length,
      trainCount: this.trainCount,
      ticksDesdeEntreno: this.ticksDesdeEntreno,
      inputSize: INPUT_SIZE,
      weights: this.net.serialize(),
    };
  }
}

/** Acción del pet equivalente a cada acción del dueño (solo las imitables). */
export const OWNER_TO_PET: Record<OwnerAction, number> = {
  alimentar: PET_ACTIONS.indexOf('comer'),
  dar_agua: PET_ACTIONS.indexOf('beber'),
  dormir_pet: PET_ACTIONS.indexOf('dormir'),
  limpiar: PET_ACTIONS.indexOf('limpiarse'),
  jugar_con: PET_ACTIONS.indexOf('jugar'),
  acariciar: PET_ACTIONS.indexOf('buscar_dueno'),
  dar_snack: -1,
  reprender: -1,
  encender_luz: -1,
  apagar_luz: -1,
  responder_llamada: -1,
};
