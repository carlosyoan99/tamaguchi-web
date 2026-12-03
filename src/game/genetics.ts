import { mulberry32, type Rng } from '../ai/rng';
import type { BrainState } from '../ai/brain';

export const TRAITS = ['jugueton', 'tranquilo', 'gloton', 'curioso', 'valiente'] as const;
export type Trait = (typeof TRAITS)[number];

export interface GenealogyNode {
  nombre: string;
  padres: string[];
  rasgos: string[];
  fecha: number;
}

export const DEFAULT_HERENCIA = 50;

export function clampHerencia(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_HERENCIA;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function blendMatrix(a: number[][], b: number[][], pct: number, rng: Rng, mutation: number): number[][] {
  const rows = a.length;
  const cols = a[0]?.length ?? 0;
  const out: number[][] = [];
  for (let i = 0; i < rows; i++) {
    const row: number[] = [];
    for (let j = 0; j < cols; j++) {
      const va = a[i]?.[j] ?? 0;
      const vb = b[i]?.[j] ?? 0;
      const avg = (va + vb) / 2;
      let v = avg * (pct / 100) + (1 - pct / 100) * (rng() * 2 - 1) * 0.5;
      v += (rng() * 2 - 1) * mutation;
      v = Math.max(-5, Math.min(5, v));
      row.push(v);
    }
    out.push(row);
  }
  return out;
}

function blendVector(a: number[], b: number[], pct: number, rng: Rng, mutation: number): number[] {
  const n = Math.max(a.length, b.length);
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const va = a[i] ?? 0;
    const vb = b[i] ?? 0;
    const avg = (va + vb) / 2;
    let v = avg * (pct / 100) + (1 - pct / 100) * (rng() * 2 - 1) * 0.5;
    v += (rng() * 2 - 1) * mutation;
    v = Math.max(-5, Math.min(5, v));
    out.push(v);
  }
  return out;
}

export function inheritBrain(
  parentA: BrainState,
  parentB: BrainState,
  pct: number = DEFAULT_HERENCIA,
  seed: number = Math.floor(Math.random() * 1e9),
): BrainState {
  const rng: Rng = mulberry32(seed);
  const pa = parentA.net;
  const pb = parentB.net;
  const childNet = {
    w1: blendMatrix(pa.w1, pb.w1, pct, rng, 0.05),
    b1: blendVector(pa.b1, pb.b1, pct, rng, 0.05),
    w2: blendMatrix(pa.w2, pb.w2, pct, rng, 0.05),
    b2: blendVector(pa.b2, pb.b2, pct, rng, 0.05),
    w3: blendMatrix(pa.w3, pb.w3, pct, rng, 0.05),
    b3: blendVector(pa.b3, pb.b3, pct, rng, 0.05),
    inputSize: pa.inputSize,
    hidden1: pa.hidden1,
    hidden2: pa.hidden2,
    outputSize: pa.outputSize,
  };
  return {
    net: childNet,
    replay: [],
    seed,
    ticksDesdeEntreno: 0,
    trainCount: 0,
    decisionCounts: { instinto: 0, red: 0, exploracion: 0 },
    lossHistory: [],
    checkpoint: null,
  };
}

export function inheritTraits(
  parentTraits: string[][],
  mutationRate = 0.15,
  seed = Math.floor(Math.random() * 1e9),
): string[] {
  const rng: Rng = mulberry32(seed);
  const pool = new Set<string>();
  for (const traits of parentTraits) for (const t of traits) pool.add(t);
  const result = Array.from(pool);
  // mutación: añadir o quitar rasgos
  for (const trait of TRAITS) {
    if (rng() < mutationRate) {
      if (result.includes(trait)) {
        const idx = result.indexOf(trait);
        if (idx >= 0) result.splice(idx, 1);
      } else {
        result.push(trait);
      }
    }
  }
  return Array.from(new Set(result));
}

export function buildGenealogyNode(nombre: string, padres: string[], rasgos: string[]): GenealogyNode {
  return { nombre, padres, rasgos, fecha: Date.now() };
}
