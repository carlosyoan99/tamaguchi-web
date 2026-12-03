export const PET_ACTIONS = [
  'comer',
  'beber',
  'dormir',
  'limpiarse',
  'jugar',
  'deambular',
  'buscar_dueno',
] as const;
export type PetAction = (typeof PET_ACTIONS)[number];

export const OWNER_ACTIONS = [
  'alimentar',
  'dar_agua',
  'jugar_con',
  'limpiar',
  'acariciar',
  'dormir_pet',
  'dar_snack',
  'reprender',
  'encender_luz',
  'apagar_luz',
  'responder_llamada',
] as const;
export type OwnerAction = (typeof OWNER_ACTIONS)[number];

export type LifeStage = 'bebe' | 'joven' | 'adulto' | 'anciano' | 'muerto';

/** Tipo de mascota (v0.5.0). */
export type PetType = 'perro' | 'gato';
/** Alias en español. */
export type TipoMascota = PetType;

/** Item del inventario con durabilidad (v0.4.0). */
export interface InventoryItem {
  id: string;
  durabilidad: number;
}

/** Alias en español usado por módulos de v0.4.0. */
export type InventarioItem = InventoryItem;

/** Entrada del memorial (v0.4.0). */
export interface MemorialEntry {
  nombre: string;
  edadMinutos: number;
  muerte: 'edad' | 'negligencia' | null;
  monedas: number;
  fecha: number;
}

/** Alias en español. */
export type EntradaMemorial = MemorialEntry;

export type DeathCause = 'edad' | 'negligencia';

/** Cómo quiere el jugador ver el estado de la mascota. */
import type { Mood } from './game/mood';

export type DisplayMode = 'numeros' | 'misterio';

/** Tipo de llamada de cuidado que el pet puede emitir. */
export type CareCallType = 'hambre' | 'sed' | 'popo' | 'sueno' | 'enfermedad';

/** Una entrada del diario vago (plantilla, sin horas). */
export interface DiaryEntry {
  plantilla: string;
  edadMinutos: number;
}

export interface Stats {
  hambre: number; // 0-100, sube = peor
  sed: number;
  energia: number; // 0-100, baja = peor
  higiene: number;
  felicidad: number;
  salud: number;
}

export interface Pet {
  nombre: string;
  stats: Stats;
  edadMinutos: number;
  stage: LifeStage;
  viva: boolean;
  comidaEnPlato: number; // 0-100
  aguaEnPlato: number;
  jugueteDisponible: boolean;
  ultimaAccion: PetAction | 'none';
  /** Estado de sueño explícito (no derivado de la energía). */
  durmiendo: boolean;
  /** El pet ha pedido atención al dueño y sigue esperando. */
  pideAtencion: boolean;
  /** Minutos simulados seguidos con salud por debajo del umbral crítico. */
  minSaludCritica: number;
  /** Causa de muerte, si la hubo. */
  muerte: DeathCause | null;
  /** Exploración restante de la política (ε-greedy). */
  epsilon: number;
  /** Luz del hábitat encendida. */
  luzEncendida: boolean;
  /** Acumulación de popó (0-100). */
  popo: number;
  /** Peso del pet (0-100, 50 ideal). */
  peso: number;
  /** Enfermo. */
  enfermo: boolean;
  /** Llamada de cuidado activa, si la hay. */
  llamadaActiva: { tipo: CareCallType; expiraMinutos: number } | null;
  /** Errores de cuidado acumulados. */
  careMistakes: number;
  /** Disciplina (0-100). */
  disciplina: number;
  /** Snacks dados hoy. */
  snacksHoy: number;
  /** Minuto simulado del último cuidado real. */
  ultimoCuidadoMinutos: number;
  /** Diario vago (plantillas). */
  diario: DiaryEntry[];
  /** Estado de ánimo para sprite. */
  estadoAnimo: Mood;
  /** Minijuegos jugados hoy (tope diario). */
  minijuegosHoy: number;
  /** Zona actual del pet (v0.4.0). */
  ubicacion: string;
  /** Posición en el grid (v0.4.0). */
  posicion: { x: number; y: number };
  /** Tipo/especie de la mascota (v0.5.0). */
  tipo: PetType;
  /** Alias en español. */
  especie: PetType;
  /** Vínculo con la otra mascota activa, -100…+100 (v0.5.0). */
  vinculo: number;
  /** ¿Hay otra mascota cerca? (input vector). */
  otroPetCerca: boolean;
  /** Padres (nombres) (v0.6.0). */
  padres: string[];
  /** Rasgos heredables (v0.6.0). */
  rasgos: string[];
  /** Porcentaje de herencia configurado (v0.6.0). */
  herencia: number;
  /** Alias en español. */
  progenitores: string[];
  /** Día simulado del último minijuego. */
  ultimoMinijuegoDia: number;
}

export interface Decision {
  source: 'instinto' | 'red' | 'exploracion';
  action: PetAction;
  probs: number[];
  state: number[];
  timestamp: number;
}

export interface OwnerActionResult {
  ok: boolean;
  monedas: number;
  reason?: 'muerto' | 'sin_comida' | 'sin_agua' | 'sin_llamada';
}
