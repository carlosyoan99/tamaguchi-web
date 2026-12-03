import { NeuralNet, type SerializedNet } from './neural-net';
import { checkInstinct } from './instinct';
import { PET_ACTIONS, type Decision, type Pet, type PetAction } from '../types';

const INPUT = 14;
const H1 = 16;
const H2 = 12;
const OUT = PET_ACTIONS.length;

interface Experience {
  state: number[];
  actionIdx: number;
  weight: number;
}

export class Brain {
  net: NeuralNet;
  replay: Experience[] = [];
  lastDecision: Decision | null = null;
  private lr = 0.01;

  constructor(saved?: SerializedNet) {
    this.net = saved ? NeuralNet.deserialize(saved) : new NeuralNet(INPUT, H1, H2, OUT);
  }

  /** 14 inputs: 6 stats + 2 platos + 6 features contextuales */
  encode(pet: Pet): number[] {
    const s = pet.stats;
    return [
      s.hambre / 100,
      s.sed / 100,
      s.energia / 100,
      s.higiene / 100,
      s.felicidad / 100,
      s.salud / 100,
      pet.comidaEnPlato / 100,
      pet.aguaEnPlato / 100,
      (pet.edadMinutos % 1440) / 1440, // hora del día (0-1)
      Math.min(1, pet.edadMinutos / 5000), // edad norm
      pet.ultimaAccion === 'comer' ? 1 : 0,
      pet.ultimaAccion === 'jugar' ? 1 : 0,
      pet.ultimaAccion === 'dormir' ? 1 : 0,
      pet.viva ? 1 : 0,
    ];
  }

  decide(pet: Pet, epsilon: number): PetAction {
    const state = this.encode(pet);

    const instinct = checkInstinct(pet);
    if (instinct) {
      this.lastDecision = {
        source: 'instinto',
        action: instinct,
        probs: new Array(OUT).fill(0),
        state,
        timestamp: Date.now(),
      };
      return instinct;
    }

    if (Math.random() < epsilon) {
      const i = Math.floor(Math.random() * OUT);
      this.lastDecision = {
        source: 'exploracion',
        action: PET_ACTIONS[i],
        probs: new Array(OUT).fill(1 / OUT),
        state,
        timestamp: Date.now(),
      };
      return PET_ACTIONS[i];
    }

    const { probs } = this.net.forward(state);
    let best = 0;
    for (let i = 1; i < probs.length; i++) if (probs[i] > probs[best]) best = i;
    this.lastDecision = {
      source: 'red',
      action: PET_ACTIONS[best],
      probs,
      state,
      timestamp: Date.now(),
    };
    return PET_ACTIONS[best];
  }

  /** Observa al dueño → imitación supervisada. */
  imitate(pet: Pet, ownerAction: string) {
    // Mapeo dueño→acción equivalente del pet (solo las imitables)
    const map: Record<string, PetAction | null> = {
      alimentar: 'comer',
      dar_agua: 'beber',
      dormir_pet: 'dormir',
      limpiar: 'limpiarse',
      jugar_con: 'jugar',
      acariciar: 'buscar_dueno',
    };
    const action = map[ownerAction];
    if (!action) return;
    this.replay.push({
      state: this.encode(pet),
      actionIdx: PET_ACTIONS.indexOf(action),
      weight: 1.0,
    });
    if (this.replay.length > 500) this.replay.shift();
  }

  train(batchSize = 32) {
    if (this.replay.length < 8) return;
    for (let k = 0; k < batchSize; k++) {
      const exp = this.replay[Math.floor(Math.random() * this.replay.length)];
      this.net.trainStep(exp.state, exp.actionIdx, exp.weight, this.lr);
    }
  }

  serialize(): SerializedNet {
    return this.net.serialize();
  }

  debugInfo() {
    return {
      lastDecision: this.lastDecision,
      replaySize: this.replay.length,
      weights: this.net.serialize(),
    };
  }
}
