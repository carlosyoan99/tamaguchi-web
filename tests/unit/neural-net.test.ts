import { describe, expect, test } from 'vitest';
import { NeuralNet } from '../../src/ai/neural-net';
import { mulberry32 } from '../../src/ai/rng';

function makeSmoothNet() {
  const net = new NeuralNet(5, 6, 4, 7, mulberry32(42));
  // Sesgos altos: mantienen las preactivaciones lejos del codo de ReLU para que
  // la derivada numérica sea válida en todo el dominio de la comprobación.
  net.b1.fill(5);
  net.b2.fill(5);
  return net;
}

const cloneNet = (net: NeuralNet) =>
  NeuralNet.deserialize(structuredClone(net.serialize()), mulberry32(1));

describe('backprop (F-02)', () => {
  test('el gradiente analítico coincide con diferencias finitas', () => {
    const net = makeSmoothNet();
    const trained = cloneNet(net);
    const input = [0.9, 0.1, 0.4, 0.7, 0.2];
    const target = 3;
    const lr = 0.05;
    const eps = 1e-5;

    trained.trainStep(input, target, 1, lr);

    let maxRelativeError = 0;
    const check = (antes: number, despues: number, numeric: number) => {
      const analytic = (antes - despues) / lr;
      const scale = Math.max(1, Math.abs(numeric), Math.abs(analytic));
      maxRelativeError = Math.max(maxRelativeError, Math.abs(analytic - numeric) / scale);
    };

    for (let i = 0; i < net.w1.length; i++) {
      for (let j = 0; j < net.w1[i].length; j++) {
        const antes = net.w1[i][j];
        net.w1[i][j] = antes + eps;
        const lossUp = net.loss(input, target);
        net.w1[i][j] = antes - eps;
        const lossDown = net.loss(input, target);
        net.w1[i][j] = antes;
        check(antes, trained.w1[i][j], (lossUp - lossDown) / (2 * eps));
      }
    }

    for (let i = 0; i < net.w3.length; i++) {
      for (let j = 0; j < net.w3[i].length; j++) {
        const antes = net.w3[i][j];
        net.w3[i][j] = antes + eps;
        const lossUp = net.loss(input, target);
        net.w3[i][j] = antes - eps;
        const lossDown = net.loss(input, target);
        net.w3[i][j] = antes;
        check(antes, trained.w3[i][j], (lossUp - lossDown) / (2 * eps));
      }
    }

    expect(maxRelativeError).toBeLessThan(1e-5);
  });

  test('un paso de entrenamiento reduce la pérdida del ejemplo', () => {
    const net = makeSmoothNet();
    const input = [0.2, 0.8, 0.5, 0.1, 0.9];
    const target = 2;
    const before = net.loss(input, target);
    for (let i = 0; i < 20; i++) net.trainStep(input, target, 1, 0.1);
    expect(net.loss(input, target)).toBeLessThan(before);
  });
});

describe('estabilidad numérica', () => {
  test('tras 1000 pasos no hay pesos NaN ni infinitos', () => {
    const rng = mulberry32(7);
    const net = new NeuralNet(16, 16, 12, 7, rng);
    for (let step = 0; step < 1000; step++) {
      const input = Array.from({ length: 16 }, () => rng());
      net.trainStep(input, Math.floor(rng() * 7), 1, 0.05);
    }
    expect(net.hasFiniteWeights()).toBe(true);
    expect(net.forward(Array.from({ length: 16 }, () => rng())).probs.every(Number.isFinite)).toBe(
      true,
    );
  });
});
