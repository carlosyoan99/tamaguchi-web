/**
 * Reloj de simulación con paso fijo y acumulador.
 * La simulación avanza en ticks deterministas, independiente del FPS de render.
 */
export interface SimulationClockOptions {
  /** Duración fija de cada tick de simulación, en ms reales. */
  fixedDtMs: number;
  /** Límite de ticks por frame para evitar espiral de muerte. */
  maxCatchUpSteps: number;
}

export class SimulationClock {
  readonly fixedDtMs: number;
  readonly maxCatchUpSteps: number;
  private accumulatorMs = 0;
  private _tick = 0;
  private _simulatedMs = 0;

  constructor(options: SimulationClockOptions = { fixedDtMs: 1000, maxCatchUpSteps: 60 }) {
    this.fixedDtMs = Math.max(1, options.fixedDtMs);
    this.maxCatchUpSteps = Math.max(1, Math.floor(options.maxCatchUpSteps));
  }

  get tick(): number {
    return this._tick;
  }

  get simulatedMs(): number {
    return this._simulatedMs;
  }

  get accumulator(): number {
    return this.accumulatorMs;
  }

  reset(): void {
    this.accumulatorMs = 0;
    this._tick = 0;
    this._simulatedMs = 0;
  }

  /**
   * Acumula tiempo real y devuelve cuántos ticks fijos deben ejecutarse.
   * El resto queda en el acumulador.
   */
  consume(elapsedMs: number): number {
    if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return 0;
    this.accumulatorMs += elapsedMs;
    let steps = Math.floor(this.accumulatorMs / this.fixedDtMs);
    if (steps > this.maxCatchUpSteps) {
      // Descarta exceso para no bloquear la UI; la simulación queda acotada.
      steps = this.maxCatchUpSteps;
      this.accumulatorMs = this.fixedDtMs * steps;
    }
    this.accumulatorMs -= steps * this.fixedDtMs;
    this._tick += steps;
    this._simulatedMs += steps * this.fixedDtMs;
    return steps;
  }
}

/** Planificador simple de tareas por intervalo de ticks. */
export class SimulationScheduler {
  private readonly tasks = new Map<string, { everyTicks: number; lastTick: number; run: (tick: number) => void }>();

  register(id: string, everyTicks: number, run: (tick: number) => void): void {
    this.tasks.set(id, { everyTicks: Math.max(1, Math.floor(everyTicks)), lastTick: -Infinity, run });
  }

  unregister(id: string): void {
    this.tasks.delete(id);
  }

  runDue(tick: number): string[] {
    const ran: string[] = [];
    for (const [id, task] of this.tasks) {
      if (tick - task.lastTick >= task.everyTicks) {
        task.lastTick = tick;
        task.run(tick);
        ran.push(id);
      }
    }
    return ran;
  }

  clear(): void {
    this.tasks.clear();
  }
}
