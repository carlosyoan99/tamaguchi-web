import type { Rng } from './rng';
import { mulberry32 } from './rng';

/** Red neuronal individual: 28 entradas, 32 ocultas y 22 salidas (una por acción). */
export const BRAIN_INPUTS = 28;
export const BRAIN_HIDDEN = 32;
export const BRAIN_V2_INPUTS = 20;
export const BRAIN_V2_HIDDEN = 24;
export const BRAIN_OUTPUTS = [
  'comer',
  'beber',
  'dormir',
  'descansar',
  'recolectar',
  'cazar',
  'construir',
  'socializar',
  'jugar',
  'cuidar',
  'curar',
  'ensenar',
  'cortejar',
  'pelear',
  'robar',
  'intercambiar',
  'esconderse',
  'defender',
  'pedir_ayuda',
  'mediar',
  'explorar',
  'deambular',
] as const;

export type BrainOutput = (typeof BRAIN_OUTPUTS)[number];

export interface Brain {
  w1: number[][];
  b1: number[];
  w2: number[][];
  b2: number[];
}

/** Orden de salidas de la red antigua (10-8-8). */
const OLD_BRAIN_OUTPUTS = ['comer', 'beber', 'dormir', 'socializar', 'explorar', 'cazar', 'cuidar', 'pelear'] as const;

const WEIGHT_LIMIT = 3;
const clampWeight = (value: number): number => Math.max(-WEIGHT_LIMIT, Math.min(WEIGHT_LIMIT, value));

function randomWeight(rng: Rng): number {
  return rng() * 2 - 1;
}

export function createBrain(rng: Rng): Brain {
  const w1 = Array.from({ length: BRAIN_HIDDEN }, () =>
    Array.from({ length: BRAIN_INPUTS }, () => randomWeight(rng)),
  );
  const b1 = Array.from({ length: BRAIN_HIDDEN }, () => randomWeight(rng) * 0.1);
  const w2 = Array.from({ length: BRAIN_OUTPUTS.length }, () =>
    Array.from({ length: BRAIN_HIDDEN }, () => randomWeight(rng)),
  );
  const b2 = Array.from({ length: BRAIN_OUTPUTS.length }, () => randomWeight(rng) * 0.1);
  return { w1, b1, w2, b2 };
}

function tanh(value: number): number {
  return Math.tanh(value);
}

export function evaluateBrain(brain: Brain, inputs: number[]): number[] {
  const hidden = brain.w1.map((row, i) =>
    tanh(row.reduce((sum, weight, j) => sum + weight * (inputs[j] ?? 0), brain.b1[i] ?? 0)),
  );
  return brain.w2.map((row, i) =>
    tanh(row.reduce((sum, weight, j) => sum + weight * hidden[j], brain.b2[i] ?? 0)),
  );
}

export interface ForwardPass {
  hidden: number[];
  outputs: number[];
}

export function forwardPass(brain: Brain, inputs: number[]): ForwardPass {
  const hidden = brain.w1.map((row, i) =>
    tanh(row.reduce((sum, weight, j) => sum + weight * (inputs[j] ?? 0), brain.b1[i] ?? 0)),
  );
  const outputs = brain.w2.map((row, i) =>
    tanh(row.reduce((sum, weight, j) => sum + weight * hidden[j], brain.b2[i] ?? 0)),
  );
  return { hidden, outputs };
}

export function mutateBrain(brain: Brain, rng: Rng, rate = 0.12): Brain {
  // Control de mutación: tasa acotada y magnitud limitada para evitar inestabilidad.
  const safeRate = Math.max(0.05, Math.min(0.25, rate));
  const maxDelta = 0.5;
  const mutate = (value: number) =>
    rng() < safeRate ? clampWeight(value + (rng() * 2 - 1) * Math.min(maxDelta, 0.35)) : value;
  return {
    w1: brain.w1.map((row) => row.map(mutate)),
    b1: brain.b1.map(mutate),
    w2: brain.w2.map((row) => row.map(mutate)),
    b2: brain.b2.map(mutate),
  };
}

export function inheritBrain(a: Brain, b: Brain, rng: Rng): Brain {
  // Recombinación por bloques: se intercambian bloques contiguos de filas
  // entre progenitores, no peso a peso, para preservar estructura útil.
  const crossPoint = (size: number) => Math.floor(rng() * (size + 1));
  const recombineRows = (rowsA: number[][], rowsB: number[][], mutate: (v: number) => number) => {
    const n = rowsA.length;
    const cp = crossPoint(n);
    const out: number[][] = [];
    for (let i = 0; i < n; i++) {
      const sourceRow = i < cp ? rowsA[i] : (rowsB[i] ?? rowsA[i]);
      out.push(sourceRow.map((v) => mutate(clampWeight(v + (rng() * 2 - 1) * 0.03))));
    }
    return out;
  };
  const recombineVec = (vecA: number[], vecB: number[], mutate: (v: number) => number) => {
    const n = vecA.length;
    const cp = crossPoint(n);
    const out: number[] = [];
    for (let i = 0; i < n; i++) {
      const source = i < cp ? vecA[i] : (vecB[i] ?? vecA[i]);
      out.push(mutate(clampWeight(source + (rng() * 2 - 1) * 0.03)));
    }
    return out;
  };
  const child: Brain = {
    w1: recombineRows(a.w1, b.w1, (v) => v),
    b1: recombineVec(a.b1, b.b1, (v) => v),
    w2: recombineRows(a.w2, b.w2, (v) => v),
    b2: recombineVec(a.b2, b.b2, (v) => v),
  };
  return child;
}

export function isValidBrain(value: unknown): value is Brain {
  if (!value || typeof value !== 'object') return false;
  const brain = value as Brain;
  return (
    Array.isArray(brain.w1) &&
    brain.w1.length === BRAIN_HIDDEN &&
    brain.w1.every((row) => Array.isArray(row) && row.length === BRAIN_INPUTS && row.every((n) => Number.isFinite(n))) &&
    Array.isArray(brain.b1) &&
    brain.b1.length === BRAIN_HIDDEN &&
    brain.b1.every((n) => Number.isFinite(n)) &&
    Array.isArray(brain.w2) &&
    brain.w2.length === BRAIN_OUTPUTS.length &&
    brain.w2.every((row) => Array.isArray(row) && row.length === BRAIN_HIDDEN && row.every((n) => Number.isFinite(n))) &&
    Array.isArray(brain.b2) &&
    brain.b2.length === BRAIN_OUTPUTS.length &&
    brain.b2.every((n) => Number.isFinite(n))
  );
}

/** Dimensiones de la red antigua. */
export const OLD_BRAIN_INPUTS = 10;
export const OLD_BRAIN_HIDDEN = 8;
export const OLD_BRAIN_OUTPUTS_COUNT = 8;

export function isBrainV1(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const brain = value as Brain;
  return (
    Array.isArray(brain.w1) &&
    brain.w1.length === OLD_BRAIN_HIDDEN &&
    Array.isArray(brain.w1[0]) &&
    brain.w1[0].length === OLD_BRAIN_INPUTS &&
    Array.isArray(brain.b1) &&
    brain.b1.length === OLD_BRAIN_HIDDEN &&
    Array.isArray(brain.w2) &&
    brain.w2.length === OLD_BRAIN_OUTPUTS_COUNT &&
    Array.isArray(brain.w2[0]) &&
    brain.w2[0].length === OLD_BRAIN_HIDDEN &&
    Array.isArray(brain.b2) &&
    brain.b2.length === OLD_BRAIN_OUTPUTS_COUNT
  );
}

export function isBrainV2(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const brain = value as Brain;
  return (
    Array.isArray(brain.w1) &&
    brain.w1.length === BRAIN_V2_HIDDEN &&
    Array.isArray(brain.w1[0]) &&
    brain.w1[0].length === BRAIN_V2_INPUTS &&
    Array.isArray(brain.b1) &&
    brain.b1.length === BRAIN_V2_HIDDEN &&
    Array.isArray(brain.w2) &&
    brain.w2.length === BRAIN_OUTPUTS.length &&
    Array.isArray(brain.w2[0]) &&
    brain.w2[0].length === BRAIN_V2_HIDDEN &&
    Array.isArray(brain.b2) &&
    brain.b2.length === BRAIN_OUTPUTS.length
  );
}

/**
 * Migra una red 10-8-8 a la arquitectura actual preservando pesos equivalentes.
 */
export function migrateBrainV1ToV2(old: unknown, rng?: Rng): Brain {
  const r = rng ?? mulberry32(0);
  const brain = createBrain(r);
  if (!isBrainV1(old)) return brain;
  const oldBrain = old as Brain;
  for (let h = 0; h < OLD_BRAIN_HIDDEN; h++) {
    for (let i = 0; i < OLD_BRAIN_INPUTS; i++) {
      brain.w1[h][i] = oldBrain.w1[h][i];
    }
    brain.b1[h] = oldBrain.b1[h];
  }
  for (let oi = 0; oi < OLD_BRAIN_OUTPUTS.length; oi++) {
    const action = OLD_BRAIN_OUTPUTS[oi];
    const ni = BRAIN_OUTPUTS.indexOf(action);
    if (ni < 0) continue;
    for (let h = 0; h < OLD_BRAIN_HIDDEN; h++) {
      brain.w2[ni][h] = oldBrain.w2[oi][h];
    }
    brain.b2[ni] = oldBrain.b2[oi];
  }
  return brain;
}

/** Migra una red 20-24-22 a 28-32-22 preservando pesos existentes. */
export function migrateBrainV2ToV3(old: unknown, rng?: Rng): Brain {
  const r = rng ?? mulberry32(0);
  const brain = createBrain(r);
  if (!isBrainV2(old)) return brain;
  const oldBrain = old as Brain;
  for (let h = 0; h < BRAIN_V2_HIDDEN; h++) {
    for (let i = 0; i < BRAIN_V2_INPUTS; i++) {
      brain.w1[h][i] = oldBrain.w1[h][i];
    }
    brain.b1[h] = oldBrain.b1[h];
  }
  for (let o = 0; o < BRAIN_OUTPUTS.length; o++) {
    for (let h = 0; h < BRAIN_V2_HIDDEN; h++) {
      brain.w2[o][h] = oldBrain.w2[o][h];
    }
    brain.b2[o] = oldBrain.b2[o];
  }
  return brain;
}

/**
 * Actualización ligera de la red para un único valor objetivo (TD) sobre la
 * salida de la acción seleccionada. Usa retropropagación con clipping.
 */
export function trainBrain(
  brain: Brain,
  inputs: number[],
  actionIndex: number,
  target: number,
  learningRate = 0.02,
): Brain {
  if (actionIndex < 0 || actionIndex >= BRAIN_OUTPUTS.length) return brain;
  const { hidden, outputs } = forwardPass(brain, inputs);
  const outError = new Array(outputs.length).fill(0);
  outError[actionIndex] = Math.max(-1, Math.min(1, target - outputs[actionIndex]));

  const outDelta = outError.map((e, i) => {
    const clipped = Math.max(-1, Math.min(1, e));
    return clipped * (1 - outputs[i] * outputs[i]);
  });
  const hiddenDelta = hidden.map((h, j) => {
    let sum = 0;
    for (let i = 0; i < outputs.length; i++) sum += brain.w2[i][j] * outDelta[i];
    return Math.max(-1, Math.min(1, sum)) * (1 - h * h);
  });

  const newW2 = brain.w2.map((row, i) =>
    row.map((w, j) => clampWeight(w + learningRate * outDelta[i] * hidden[j])),
  );
  const newB2 = brain.b2.map((b, i) => clampWeight(b + learningRate * outDelta[i]));
  const newW1 = brain.w1.map((row, i) =>
    row.map((w, j) => clampWeight(w + learningRate * hiddenDelta[i] * (inputs[j] ?? 0))),
  );
  const newB1 = brain.b1.map((b, i) => clampWeight(b + learningRate * hiddenDelta[i]));

  return { w1: newW1, b1: newB1, w2: newW2, b2: newB2 };
}
