export interface Clock {
  /** Timestamp real del último avance. */
  lastRealTs: number;
  /** Fracción de minuto simulado pendiente de aplicar. */
  remainder: number;
}

export interface TimeAdvance {
  simMinutes: number;
  remainder: number;
  lastRealTs: number;
}

/**
 * Convierte tiempo real transcurrido en minutos simulados.
 *
 * `speed` son minutos simulados por segundo real (1 = diseño por defecto).
 * Se calcula desde timestamps reales porque el navegador ralentiza o pausa los
 * temporizadores en segundo plano (F-01), y el resto se acumula para no perder
 * fracciones entre ticks.
 */
export function advanceTime(clock: Clock, nowMs: number, speed: number): TimeAdvance {
  const realSec = Math.max(0, (nowMs - clock.lastRealTs) / 1000);
  const exactos = realSec * speed + clock.remainder;
  const simMinutes = Math.floor(exactos);
  return {
    simMinutes,
    remainder: exactos - simMinutes,
    lastRealTs: nowMs,
  };
}
