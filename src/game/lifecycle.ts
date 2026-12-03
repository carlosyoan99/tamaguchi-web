import type { DeathCause, LifeStage, Pet } from '../types';
import { UMBRAL_SALUD_CRITICA } from './stats';

export const MINUTES_PER_DAY = 1440;
/** 12 horas simuladas con salud crítica antes de morir por negligencia (F-07). */
export const MINUTOS_NEGLIGENCIA = 720;
export const DIA_MUERTE_SEGURA = 60;
export const DIA_PRIMER_RIESGO = 55;
const DIAS_DESARROLLO_EPSILON = 30 * MINUTES_PER_DAY;

export function getStage(edadMinutos: number): LifeStage {
  const dias = edadMinutos / MINUTES_PER_DAY;
  if (dias < 5) return 'bebe';
  if (dias < 15) return 'joven';
  if (dias < 40) return 'adulto';
  return 'anciano';
}

/**
 * Muerte por negligencia: salud crítica mantenida 12 horas simuladas.
 * Muerte por edad: a los 60 días es segura; desde los 55 hay un riesgo diario
 * creciente que resuelve `naturalDeathRoll`.
 */
export function checkDeath(pet: Pet): DeathCause | null {
  if (pet.minSaludCritica >= MINUTOS_NEGLIGENCIA) return 'negligencia';
  if (pet.edadMinutos / MINUTES_PER_DAY >= DIA_MUERTE_SEGURA) return 'edad';
  return null;
}

/** Riesgo de muerte natural al cruzar un día simulado. Uno por día. */
export function naturalDeathRoll(dias: number, rng: () => number): boolean {
  if (dias < DIA_PRIMER_RIESGO) return false;
  if (dias >= DIA_MUERTE_SEGURA) return true;
  const probabilidad = (dias - DIA_PRIMER_RIESGO + 1) / (DIA_MUERTE_SEGURA - DIA_PRIMER_RIESGO + 1);
  return rng() < probabilidad;
}

/** ε-greedy decreciente con la edad: 0.30 al nacer → 0.05 a los 30 días (F-08). */
export function epsilonForAge(edadMinutos: number): number {
  const fraccion = Math.min(1, Math.max(0, edadMinutos / DIAS_DESARROLLO_EPSILON));
  return 0.3 - 0.25 * fraccion;
}

/** Registra un minuto simulado por debajo del umbral crítico de salud. */
export function countCriticalMinute(pet: Pet): void {
  if (pet.stats.salud < UMBRAL_SALUD_CRITICA) pet.minSaludCritica += 1;
  else pet.minSaludCritica = 0;
}
