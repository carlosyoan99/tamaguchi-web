import type { DeathCause, Pet, PetAction } from '../types';
import type { Rng } from '../ai/rng';
import { applyPetAction } from '../actions/pet';
import { applyCareMinute } from './care';
import { clonePet } from './state';
import { applyDecay } from './stats';
import {
  checkDeath,
  countCriticalMinute,
  epsilonForAge,
  getStage,
  MINUTES_PER_DAY,
  naturalDeathRoll,
} from './lifecycle';

/** Energía recuperada por minuto mientras duerme. */
export const SLEEP_RECOVERY_PER_MINUTE = 1.5;
/** Al llegar aquí el pet se despierta solo. */
export const WAKE_ENERGY = 95;
/** Tope de simulación en bloque para no bloquear la pestaña. */
export const MAX_SIM_MINUTES = 72 * 60;

export interface SimulationAgent {
  decide(pet: Pet): PetAction;
  /** Recompensa real por el resultado de una acción (opcional). */
  reward?(prev: Pet, action: PetAction, effective: boolean): void;
  /** Se llama una vez por minuto simulado (cuenta ticks, entrena…). */
  afterStep(): void;
  readonly trainCount: number;
}

export interface SimOptions {
  /** Catch-up: evita muertes por negligencia sin reacción del jugador (E-04). */
  offlineProtection?: boolean;
  /** PRNG para la muerte natural (F-14). */
  rng: Rng;
}

export interface SimResult {
  muerte: DeathCause | null;
  entrenamientos: number;
  minutosSimulados: number;
}

/**
 * Avanza la simulación un minuto simulado por iteración. Todo el estado se muta
 * sobre `pet` (el llamador debe pasar una copia).
 */
export function simulate(
  pet: Pet,
  agent: SimulationAgent,
  simMinutes: number,
  opts: SimOptions,
): SimResult {
  const total = Math.min(MAX_SIM_MINUTES, Math.floor(simMinutes));
  const entrenamientosPrevios = agent.trainCount;
  let muerte: DeathCause | null = null;
  let simulados = 0;

  for (let i = 0; i < total; i++) {
    if (!pet.viva) break;

    const diaAntes = Math.floor(pet.edadMinutos / MINUTES_PER_DAY);
    pet.edadMinutos += 1;
    pet.stage = getStage(pet.edadMinutos);
    pet.epsilon = Math.min(0.9, epsilonForAge(pet.edadMinutos) + pet.careMistakes * 0.02);
    const diaDespues = Math.floor(pet.edadMinutos / MINUTES_PER_DAY);

    if (pet.durmiendo) {
      applyDecay(pet, 1, { sleeping: true, offlineProtection: opts.offlineProtection });
      pet.stats.energia = Math.min(100, pet.stats.energia + SLEEP_RECOVERY_PER_MINUTE);
      if (pet.stats.energia >= WAKE_ENERGY) pet.durmiendo = false;
    } else {
      applyDecay(pet, 1, { offlineProtection: opts.offlineProtection });
      const accion = agent.decide(pet);
      const antes = clonePet(pet);
      const efectiva = applyPetAction(pet, accion);
      agent.reward?.(antes, accion, efectiva);
    }
    applyCareMinute(pet, opts.rng, opts.offlineProtection);

    countCriticalMinute(pet);
    agent.afterStep();
    simulados += 1;

    const causa = checkDeath(pet);
    if (causa) {
      muerte = causa;
      break;
    }
    if (diaDespues > diaAntes && naturalDeathRoll(diaDespues, opts.rng)) {
      muerte = 'edad';
      break;
    }
  }

  if (muerte) {
    pet.viva = false;
    pet.stage = 'muerto';
    pet.muerte = muerte;
  }

  return {
    muerte,
    entrenamientos: agent.trainCount - entrenamientosPrevios,
    minutosSimulados: simulados,
  };
}
