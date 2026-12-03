type Matrix = number[][];

const randMatrix = (rows: number, cols: number, scale: number): Matrix =>
  Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => (Math.random() * 2 - 1) * scale),
  );

const relu = (x: number) => Math.max(0, x);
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

  constructor(inputSize: number, hidden1: number, hidden2: number, outputSize: number) {
    this.inputSize = inputSize;
    this.hidden1 = hidden1;
    this.hidden2 = hidden2;
    this.outputSize = outputSize;
    this.w1 = randMatrix(hidden1, inputSize, Math.sqrt(2 / inputSize));
    this.b1 = new Array(hidden1).fill(0);
    this.w2 = randMatrix(hidden2, hidden1, Math.sqrt(2 / hidden1));
    this.b2 = new Array(hidden2).fill(0);
    this.w3 = randMatrix(outputSize, hidden2, Math.sqrt(2 / hidden2));
    this.b3 = new Array(outputSize).fill(0);
  }

  forward(input: number[]) {
    const h1pre = this.w1.map((row, i) => row.reduce((s, w, j) => s + w * input[j], this.b1[i]));
    const h1 = h1pre.map(relu);
    const h2pre = this.w2.map((row, i) => row.reduce((s, w, j) => s + w * h1[j], this.b2[i]));
    const h2 = h2pre.map(relu);
    const logits = this.w3.map((row, i) => row.reduce((s, w, j) => s + w * h2[j], this.b3[i]));
    return { probs: softmax(logits), h1, h2 };
  }

  /** Cross-entropy supervisada: enseña a imitar la acción objetivo. */
  trainStep(input: number[], target: number, weight: number, lr: number) {
    const { probs, h1, h2 } = this.forward(input);
    const dLogits = probs.slice();
    dLogits[target] -= 1;
    const s = weight * lr;

    for (let i = 0; i < this.outputSize; i++) {
      for (let j = 0; j < this.hidden2; j++) this.w3[i][j] -= s * dLogits[i] * h2[j];
      this.b3[i] -= s * dLogits[i];
    }
    const dH2 = new Array(this.hidden2).fill(0);
    for (let j = 0; j < this.hidden2; j++) {
      let sum = 0;
      for (let i = 0; i < this.outputSize; i++) sum += dLogits[i] * this.w3[i][j];
      dH2[j] = sum * (h2[j] > 0 ? 1 : 0);
    }
    for (let i = 0; i < this.hidden2; i++) {
      for (let j = 0; j < this.hidden1; j++) this.w2[i][j] -= s * dH2[i] * h1[j];
      this.b2[i] -= s * dH2[i];
    }
    const dH1 = new Array(this.hidden1).fill(0);
    for (let j = 0; j < this.hidden1; j++) {
      let sum = 0;
      for (let i = 0; i < this.hidden2; i++) sum += dH2[i] * this.w2[i][j];
      dH1[j] = sum * (h1[j] > 0 ? 1 : 0);
    }
    for (let i = 0; i < this.hidden1; i++) {
      for (let j = 0; j < this.inputSize; j++) this.w1[i][j] -= s * dH1[i] * input[j];
      this.b1[i] -= s * dH1[i];
    }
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

  static deserialize(d: SerializedNet): NeuralNet {
    const net = new NeuralNet(d.inputSize, d.hidden1, d.hidden2, d.outputSize);
    net.w1 = d.w1;
    net.b1 = d.b1;
    net.w2 = d.w2;
    net.b2 = d.b2;
    net.w3 = d.w3;
    net.b3 = d.b3;
    return net;
  }
}
