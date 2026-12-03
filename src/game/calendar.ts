export function diaSimulado(edadMinutos: number): number {
  return Math.floor(edadMinutos / 1440);
}

export function isVacation(vacacionesHasta: number, now: number = Date.now()): boolean {
  return vacacionesHasta > now;
}

export function startVacation(dias: number, now: number = Date.now()): number {
  return now + dias * 24 * 60 * 60 * 1000;
}

export function endVacation(): number {
  return 0;
}

/** Multiplicador de decaimiento durante vacaciones (más lento). */
export function vacationDecayMultiplier(vacacionesHasta: number, now: number = Date.now()): number {
  return isVacation(vacacionesHasta, now) ? 0.3 : 1;
}

export const calendario = { diaSimulado, isVacation, startVacation, endVacation, vacationDecayMultiplier };
export const modoVacaciones = isVacation;
