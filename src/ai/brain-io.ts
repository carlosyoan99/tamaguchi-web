import {
  HIDDEN_1,
  HIDDEN_2,
  INPUT_SIZE,
  LOSS_HISTORY_CAPACITY,
  OUTPUT_SIZE,
  REPLAY_CAPACITY,
  type Brain,
  type BrainState,
  type DecisionCounts,
  type Experience,
} from './brain';

export const BRAIN_EXPORT_VERSION = 1;
export const BRAIN_EXPORT_KIND = 'tamaguchi-brain';

export interface BrainExport {
  schemaVersion: 1;
  kind: 'tamaguchi-brain';
  createdAt: string;
  state: BrainState;
}

export type BrainImportResult = { ok: true; state: BrainState } | { ok: false; error: string };

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const isFiniteNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function isMatrix(value: unknown, rows: number, cols: number): value is number[][] {
  if (!Array.isArray(value) || value.length !== rows) return false;
  return value.every(
    (row) => Array.isArray(row) && row.length === cols && row.every((n) => isFiniteNumber(n)),
  );
}

function isVector(value: unknown, length: number): value is number[] {
  return Array.isArray(value) && value.length === length && value.every((n) => isFiniteNumber(n));
}

function sanitizeCounts(raw: unknown): DecisionCounts {
  const fuente = isRecord(raw) ? raw : {};
  const entero = (v: unknown): number => (isFiniteNumber(v) && v >= 0 ? Math.floor(v) : 0);
  return {
    instinto: entero(fuente.instinto),
    red: entero(fuente.red),
    exploracion: entero(fuente.exploracion),
  };
}

function sanitizeLossHistory(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((n) => isFiniteNumber(n) && n >= 0).slice(-LOSS_HISTORY_CAPACITY);
}

/** Valida el estado de un cerebro (topología, pesos, replay y contadores). */
export function validateBrainState(raw: unknown): BrainImportResult {
  if (!isRecord(raw)) return { ok: false, error: 'El cerebro no es un objeto válido.' };

  const net = raw.net;
  if (!isRecord(net)) return { ok: false, error: 'Falta la red neuronal.' };
  if (
    net.inputSize !== INPUT_SIZE ||
    net.hidden1 !== HIDDEN_1 ||
    net.hidden2 !== HIDDEN_2 ||
    net.outputSize !== OUTPUT_SIZE
  ) {
    return {
      ok: false,
      error: `Topología incompatible: se espera ${INPUT_SIZE}-${HIDDEN_1}-${HIDDEN_2}-${OUTPUT_SIZE}.`,
    };
  }
  if (
    !isMatrix(net.w1, HIDDEN_1, INPUT_SIZE) ||
    !isMatrix(net.w2, HIDDEN_2, HIDDEN_1) ||
    !isMatrix(net.w3, OUTPUT_SIZE, HIDDEN_2) ||
    !isVector(net.b1, HIDDEN_1) ||
    !isVector(net.b2, HIDDEN_2) ||
    !isVector(net.b3, OUTPUT_SIZE)
  ) {
    return { ok: false, error: 'Pesos inválidos: dimensiones incorrectas o valores no finitos.' };
  }

  if (!isFiniteNumber(raw.seed)) return { ok: false, error: 'La semilla no es un número válido.' };

  const replayRaw = raw.replay;
  if (!Array.isArray(replayRaw)) return { ok: false, error: 'Falta el replay buffer.' };
  if (replayRaw.length > REPLAY_CAPACITY) {
    return { ok: false, error: `Replay demasiado grande (máx. ${REPLAY_CAPACITY}).` };
  }

  const replay: Experience[] = [];
  for (let i = 0; i < replayRaw.length; i++) {
    const exp = replayRaw[i];
    if (!isRecord(exp)) return { ok: false, error: `Experiencia ${i} inválida.` };
    if (!isVector(exp.state, INPUT_SIZE)) {
      return { ok: false, error: `Experiencia ${i}: estado con longitud o valores inválidos.` };
    }
    if (
      !isFiniteNumber(exp.actionIdx) ||
      !Number.isInteger(exp.actionIdx) ||
      exp.actionIdx < 0 ||
      exp.actionIdx >= OUTPUT_SIZE
    ) {
      return { ok: false, error: `Experiencia ${i}: acción fuera de rango.` };
    }
    if (!isFiniteNumber(exp.weight) || exp.weight <= 0 || exp.weight > 10) {
      return { ok: false, error: `Experiencia ${i}: peso inválido.` };
    }
    replay.push({ state: exp.state, actionIdx: exp.actionIdx, weight: exp.weight });
  }

  const state: BrainState = {
    net: {
      w1: net.w1,
      b1: net.b1,
      w2: net.w2,
      b2: net.b2,
      w3: net.w3,
      b3: net.b3,
      inputSize: INPUT_SIZE,
      hidden1: HIDDEN_1,
      hidden2: HIDDEN_2,
      outputSize: OUTPUT_SIZE,
    },
    replay,
    seed: raw.seed,
    ticksDesdeEntreno: isFiniteNumber(raw.ticksDesdeEntreno)
      ? Math.max(0, Math.floor(raw.ticksDesdeEntreno))
      : 0,
    trainCount: isFiniteNumber(raw.trainCount) ? Math.max(0, Math.floor(raw.trainCount)) : 0,
    decisionCounts: sanitizeCounts(raw.decisionCounts),
    lossHistory: sanitizeLossHistory(raw.lossHistory),
  };

  return { ok: true, state };
}

export function toBrainExport(brain: Brain, now = new Date()): BrainExport {
  return {
    schemaVersion: BRAIN_EXPORT_VERSION,
    kind: BRAIN_EXPORT_KIND,
    createdAt: now.toISOString(),
    state: brain.serialize(),
  };
}

export function serializeBrainExport(brain: Brain): string {
  return JSON.stringify(toBrainExport(brain), null, 2);
}

/**
 * Acepta tanto un sobre `BrainExport` como un cerebro serializado suelto
 * (formato del guardado), para poder reutilizar exports entre versiones.
 */
export function parseBrainExport(raw: unknown): BrainImportResult {
  if (!isRecord(raw)) return { ok: false, error: 'El archivo no contiene un cerebro válido.' };

  if (raw.kind !== undefined || raw.schemaVersion !== undefined) {
    if (raw.kind !== BRAIN_EXPORT_KIND) {
      return { ok: false, error: 'El archivo no es un cerebro de Tamaguchi.' };
    }
    if (raw.schemaVersion !== BRAIN_EXPORT_VERSION) {
      return {
        ok: false,
        error: `Versión de cerebro no soportada (${String(raw.schemaVersion)}).`,
      };
    }
    return validateBrainState(raw.state);
  }

  return validateBrainState(raw);
}
