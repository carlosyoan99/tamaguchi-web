import type { LifeStage, Pet, Stats } from '../types';

/** Variación por hora simulada. Hambre y sed suben; el resto baja. */
export const DECAY_PER_HOUR: Record<keyof Stats, number> = {
  hambre: +4,
  sed: +6,
  energia: -3,
  higiene: -2,
  felicidad: -1.5,
  salud: 0,
};

/** Salud por debajo de este valor cuenta para la muerte por negligencia. */
export const UMBRAL_SALUD_CRITICA = 10;
/** Suelo de salud durante el catch-up: no se muere sin poder reaccionar (E-04). */
export const SUELO_SALUD_OFFLINE = 12;

/** Multiplicador de decaimiento por etapa (F-08: el anciano decae al doble). */
export function decayMultiplier(stage: LifeStage): number {
  if (stage === 'anciano') return 2;
  if (stage === 'bebe') return 1.5;
  return 1;
}

export interface DecayOptions {
  /** Dormido: la energía no baja (y la recupera el motor de simulación). */
  sleeping?: boolean;
  /** Catch-up offline: la salud nunca cae por debajo del suelo de seguridad. */
  offlineProtection?: boolean;
}

export function applyDecay(pet: Pet, simMinutes: number, opts: DecayOptions = {}): void {
  const horas = simMinutes / 60;
  const horasAjustadas = horas * decayMultiplier(pet.stage);
  const s = pet.stats;

  s.hambre += DECAY_PER_HOUR.hambre * horasAjustadas;
  s.sed += DECAY_PER_HOUR.sed * horasAjustadas;
  if (!opts.sleeping) s.energia += DECAY_PER_HOUR.energia * horasAjustadas;
  s.higiene += DECAY_PER_HOUR.higiene * horasAjustadas;
  s.felicidad += DECAY_PER_HOUR.felicidad * horasAjustadas;

  const criticos = [s.hambre > 85, s.sed > 85, s.higiene < 20, s.energia < 10].filter(
    Boolean,
  ).length;
  if (criticos > 0) s.salud -= criticos * 0.5 * horasAjustadas;
  else s.salud += 0.3 * horas;

  if (opts.offlineProtection) {
    s.salud = Math.max(SUELO_SALUD_OFFLINE, s.salud);
  }

  for (const key of Object.keys(s) as (keyof Stats)[]) {
    s[key] = Math.max(0, Math.min(100, s[key]));
  }
}
