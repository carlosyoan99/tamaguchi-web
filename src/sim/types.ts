/* Tipos del modo Mundo 1.2: simulación de animales con IA local y determinista. */

import type { Brain } from './neural';

export interface BrainLearningState {
  pending: {
    inputs: number[];
    action: SimActionId;
    actionIndex: number;
    prevNeeds: { hambre: number; sed: number; sueno: number; seguridad: number; social: number };
    prevVida: number;
    prevHeridas: number;
    elapsedTicks: number;
  } | null;
  totalUpdates: number;
  totalReward: number;
  averageReward: number;
  learningRate: number;
  fitness: number;
  fitnessComponentes?: { supervivencia: number; alimentacion: number; salud: number; reproduccion: number; social: number };
  lambda: number;
  gamma: number;
  rewardWeights: { necesidades: number; vida: number; heridas: number };
  capacidadMemoria: number;
  memoria: { entradas: number[]; accion: number; recompensa: number; siguiente: number[] }[];
  /** Política de imitación aprendida (C6): conteo de éxito por acción observada. */
  imitacion?: Partial<Record<SimActionId, number>>;
  /** Marca si la acción pendiente vino de imitación social (atribución TD). */
  pendingImitation?: SimActionId;
  /** Baseline para evaluar aprendizaje vs conducta inicial. */
  baselineAverageReward?: number;
}

export type SpeciesId =
  | 'conejo'
  | 'ciervo'
  | 'lobo'
  | 'zorro'
  | 'castor'
  | 'buho'
  | 'mapache'
  | 'oso';
export type Sex = 'm' | 'f';
export type SimStage = 'cria' | 'juvenil' | 'adulto' | 'anciano' | 'muerto';
export type SimRole =
  | 'ninguno'
  | 'lider'
  | 'medico'
  | 'maestro'
  | 'constructor'
  | 'recolector'
  | 'explorador'
  | 'guardian'
  | 'cazador'
  | 'cuidador'
  | 'mediador'
  | 'aprendiz';

export type LocationId =
  | 'pradera'
  | 'pradera2'
  | 'bosque'
  | 'bosque2'
  | 'rio'
  | 'rio2'
  | 'cueva'
  | 'cueva2'
  | 'aldea'
  | 'aldea2'
  | 'clinica'
  | 'escuela'
  | 'caza'
  | 'caza2'
  | 'mercado';
export type Season = 'primavera' | 'verano' | 'otono' | 'invierno';
export type CatastropheType = 'sequia' | 'tormenta' | 'plaga' | 'incendio';

export type SimActionId =
  | 'comer'
  | 'beber'
  | 'dormir'
  | 'descansar'
  | 'recolectar'
  | 'cazar'
  | 'construir'
  | 'socializar'
  | 'jugar'
  | 'cuidar'
  | 'curar'
  | 'ensenar'
  | 'cortejar'
  | 'pelear'
  | 'robar'
  | 'intercambiar'
  | 'esconderse'
  | 'defender'
  | 'pedir_ayuda'
  | 'mediar'
  | 'explorar'
  | 'deambular';

export interface Genes {
  velocidad: number;
  fuerza: number;
  resistencia: number;
  fertilidad: number;
  longevidad: number;
  salud: number;
  temperamento: number;
}

export interface Personality {
  curiosidad: number;
  sociabilidad: number;
  agresividad: number;
  empatia: number;
  prudencia: number;
  diligencia: number;
}

/** 0 = necesidad cubierta, 100 = urgencia máxima. */
export interface Needs {
  hambre: number;
  sed: number;
  sueno: number;
  seguridad: number;
  social: number;
  higiene: number;
}

export interface Health {
  vida: number;
  fatiga: number;
  heridas: number;
  infeccion: number;
  dolor: number;
  embarazoDias: number;
}

export interface Skills {
  recoleccion: number;
  caza: number;
  construccion: number;
  medicina: number;
  ensenanza: number;
  combate: number;
  mediacion: number;
}

export interface Inventory {
  comida: number;
  materiales: number;
  medicina: number;
}

/** Valores -100..100 salvo familiaridad, que va de 0 a 100. */
export interface Relationship {
  afecto: number;
  confianza: number;
  miedo: number;
  atraccion: number;
  rencor: number;
  familiaridad: number;
}

export interface Memory {
  dia: number;
  tipo: string;
  conId?: string;
  texto: string;
  impacto: number;
  posicion?: [number, number, number];
  ubicacion?: LocationId;
  que?: string;
  donde?: LocationId;
  resultado?: 'exito' | 'fallo' | 'peligro' | 'neutral';
  minuto?: number;
}

export interface DecisionRecord {
  dia: number;
  minuto: number;
  accion: SimActionId;
  motivo: string;
  puntuaciones: { accion: SimActionId; score: number }[];
}

export interface WorkingMemory {
  foco: SimActionId | null;
  objetivoId: string | null;
  ubicacionObjetivo: LocationId | null;
  amenaza: number; // 0..1
  recurso: number; // 0..1
  nota: string;
  hastaMinuto: number;
  evitarUbicacion?: LocationId | null;
  evitarHastaMinuto?: number;
}

export interface Fenotipo {
  escala: number;
  tono: number;
  saturacion: number;
  luminosidad: number;
  patron: number;
}

export interface Animal {
  id: string;
  nombre: string;
  especie: SpeciesId;
  sexo: Sex;
  edadDias: number;
  stage: SimStage;
  rol: SimRole;
  genes: Genes;
  personalidad: Personality;
  necesidades: Needs;
  salud: Health;
  habilidades: Skills;
  inventario: Inventory;
  relaciones: Record<string, Relationship>;
  memoria: Memory[];
  reputacion: number;
  plan: { accion: SimActionId; objetivoId: string | null; ruta: LocationId[] } | null;
  memoriaTrabajo: WorkingMemory | null;
  reputacionLocal: Record<string, number>;
  parejaId: string | null;
  padresIds: string[];
  hijosIds: string[];
  hogar: LocationId;
  ubicacion: LocationId;
  accion: SimActionId | null;
  accionRestante: number;
  objetivoId: string | null;
  viva: boolean;
  causaMuerte: 'edad' | 'heridas' | 'infeccion' | 'hambre' | 'sed' | 'agotamiento' | 'frio' | null;
  ultimaDecision: DecisionRecord | null;
  cerebro: Brain;
  aprendizaje?: BrainLearningState;
  generacion?: number;
  linaje?: string;
  fenotipo?: Fenotipo;
}

export interface WorldRules {
  agresividad: number;
  escasez: number;
  natalidad: number;
  clima: 'templado' | 'lluvia' | 'sequia' | 'frio' | 'nieve' | 'ola_calor' | 'ola_frio' | 'tormenta' | 'niebla';
  evolucion: boolean;
}

export interface WorldEvent {
  dia: number;
  minuto: number;
  tipo: 'social' | 'salud' | 'nacimiento' | 'muerte' | 'conflicto' | 'mundo';
  texto: string;
}

export interface Catastrophe {
  tipo: CatastropheType;
  diasRestantes: number;
}

export interface World {
  version: 1 | 2;
  seed: number;
  dia: number;
  minuto: number;
  estacion: Season;
  catastrofe: Catastrophe | null;
  /** Almacén central del mercado. */
  almacen: { comida: number; materiales: number; medicina: number };
  /** Recursos por ubicación (Fase 4). */
  recursosUbicacion: Record<string, { comida: number; materiales: number; medicina: number; agua?: number; vegetacion?: number; presas?: number }>;
  /** Clima regional (Fase 5), opcional. Si falta, se usa el clima global. */
  climaRegional?: Record<string, 'templado' | 'lluvia' | 'sequia' | 'frio' | 'nieve' | 'ola_calor' | 'ola_frio' | 'tormenta' | 'niebla'>;
  /** Analítica evolutiva (Fase 7), opcional. */
  evolucionStats?: {
    dia?: number;
    generacion: number;
    genesPromedio: Genes;
    nacimientos?: number;
    muertes?: number;
    vivos?: number;
    tamanoPromedio?: number;
    causas?: Record<string, number>;
    porBioma?: Record<string, number>;
    linajeTop?: string;
    aprendizajePromedio?: number;
    conAprendizaje?: number;
    aprendizajeBaseline?: number;
    mejoraAprendizaje?: number;
    biomas?: Record<string, { vivos: number; total: number; nacimientos: number; muertes: number; supervivenciaPct: number }>;
    linajesTop?: Array<{ linaje: string; vivos: number }>;
  }[];
  animales: Animal[];
  eventos: WorldEvent[];
  reglas: WorldRules;
  pausado: boolean;
  velocidad: number;
  siguienteId: number;
  refugio: number;
}

export interface TickSummary {
  minutos: number;
  nacimientos: number;
  muertes: number;
  acciones: Partial<Record<SimActionId, number>>;
}

export interface CreateAnimalOptions {
  nombre?: string;
  especie?: SpeciesId;
  sexo?: Sex;
  edadDias?: number;
  ubicacion?: LocationId;
  rol?: SimRole;
  padresIds?: string[];
}
