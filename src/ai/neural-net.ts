import type { Rng } from './rng';

export type Matrix = number[][];

const randMatrix = (rows: number, cols: number, scale: number, rng: Rng): Matrix =>
  Array.from({ length: rows }, () => Array.from({ length: cols }, () => (rng() * 2 - 1) * scale));

const relu = (x: number) => (x > 0 ? x : 0);

const softmax = (logits: number[]): number[] => {
  const m = Math.max(...logits);
  const exps = logits.map((x) => Math.exp(x - m));
  const s = exps.reduce((a, b) => a + b, 0);
  return exps.map((x) => x / s);
};

export interface SerializedNet {
  w1: Matrix;
  b1: number[];
  w2: Matrix;
  b2: number[];
  w3: Matrix;
  b3: number[];
  inputSize: number;
  hidden1: number;
  hidden2: number;
  outputSize: number;
}

export interface ForwardResult {
  probs: number[];
  h1: number[];
  h2: number[];
}

export class NeuralNet {
  w1: Matrix;
  b1: number[];
  w2: Matrix;
  b2: number[];
  w3: Matrix;
  b3: number[];
  inputSize: number;
  hidden1: number;
  hidden2: number;
  outputSize: number;

  constructor(inputSize: number, hidden1: number, hidden2: number, outputSize: number, rng: Rng) {
    this.inputSize = inputSize;
    this.hidden1 = hidden1;
    this.hidden2 = hidden2;
    this.outputSize = outputSize;
    this.w1 = randMatrix(hidden1, inputSize, Math.sqrt(2 / inputSize), rng);
    this.b1 = new Array(hidden1).fill(0);
    this.w2 = randMatrix(hidden2, hidden1, Math.sqrt(2 / hidden1), rng);
    this.b2 = new Array(hidden2).fill(0);
    this.w3 = randMatrix(outputSize, hidden2, Math.sqrt(2 / hidden2), rng);
    this.b3 = new Array(outputSize).fill(0);
  }

  forward(input: number[]): ForwardResult {
    const h1pre = this.w1.map((row, i) => row.reduce((s, w, j) => s + w * input[j], this.b1[i]));
    const h1 = h1pre.map(relu);
    const h2pre = this.w2.map((row, i) => row.reduce((s, w, j) => s + w * h1[j], this.b2[i]));
    const h2 = h2pre.map(relu);
    const logits = this.w3.map((row, i) => row.reduce((s, w, j) => s + w * h2[j], this.b3[i]));
    return { probs: softmax(logits), h1, h2 };
  }

  /** Entropía cruzada de la red para un ejemplo etiquetado. */
  loss(input: number[], target: number): number {
    const p = this.forward(input).probs[target];
    return -Math.log(Math.max(p, 1e-12));
  }

  /**
   * Un paso de SGD con entropía cruzada.
   *
   * Los gradientes se calculan con los pesos previos al paso y solo después se
   * actualizan (F-02). Actualizar w3 antes de derivar dH2 usaba pesos ya movidos.
   */
  trainStep(input: number[], target: number, weight: number, lr: number): number {
    const { probs, h1, h2 } = this.forward(input);
    const dy = probs.map((p, i) => p - (i === target ? 1 : 0));

    const dH2 = h2.map((v, j) =>
      v > 0 ? this.w3.reduce((s, row, i) => s + dy[i] * row[j], 0) : 0,
    );
    const dH1 = h1.map((v, j) =>
      v > 0 ? this.w2.reduce((s, row, i) => s + dH2[i] * row[j], 0) : 0,
    );

    const step = Math.max(-1, Math.min(1, weight)) * lr;
    for (let i = 0; i < this.outputSize; i++) {
      for (let j = 0; j < this.hidden2; j++) this.w3[i][j] -= step * dy[i] * h2[j];
      this.b3[i] -= step * dy[i];
    }
    for (let i = 0; i < this.hidden2; i++) {
      for (let j = 0; j < this.hidden1; j++) this.w2[i][j] -= step * dH2[i] * h1[j];
      this.b2[i] -= step * dH2[i];
    }
    for (let i = 0; i < this.hidden1; i++) {
      for (let j = 0; j < this.inputSize; j++) this.w1[i][j] -= step * dH1[i] * input[j];
      this.b1[i] -= step * dH1[i];
    }

    // Clipping anti-explosión: acota los pesos tras cada paso.
    this.clampWeights(5);
    return -Math.log(Math.max(probs[target], 1e-12));
  }

  clampWeights(limit: number): void {
    const clamp = (v: number) => Math.max(-limit, Math.min(limit, v));
    this.w1 = this.w1.map((row) => row.map(clamp));
    this.b1 = this.b1.map(clamp);
    this.w2 = this.w2.map((row) => row.map(clamp));
    this.b2 = this.b2.map(clamp);
    this.w3 = this.w3.map((row) => row.map(clamp));
    this.b3 = this.b3.map(clamp);
  }

  hasFiniteWeights(): boolean {
    const all = [
      ...this.w1.flat(),
      ...this.b1,
      ...this.w2.flat(),
      ...this.b2,
      ...this.w3.flat(),
      ...this.b3,
    ];
    return all.every(Number.isFinite);
  }

  serialize(): SerializedNet {
    return {
      w1: this.w1,
      b1: this.b1,
      w2: this.w2,
      b2: this.b2,
      w3: this.w3,
      b3: this.b3,
      inputSize: this.inputSize,
      hidden1: this.hidden1,
      hidden2: this.hidden2,
      outputSize: this.outputSize,
    };
  }

  static deserialize(d: SerializedNet, rng: Rng): NeuralNet {
    const net = new NeuralNet(d.inputSize, d.hidden1, d.hidden2, d.outputSize, rng);
    net.w1 = d.w1;
    net.b1 = d.b1;
    net.w2 = d.w2;
    net.b2 = d.b2;
    net.w3 = d.w3;
    net.b3 = d.b3;
    return net;
  }
}
