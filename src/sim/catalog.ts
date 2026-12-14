import type {
  CatastropheType,
  Genes,
  LocationId,
  Personality,
  Season,
  SimActionId,
  SimRole,
  SimStage,
  SpeciesId,
  WorldRules,
} from './types';

export type AnimalLocomotion = 'ground' | 'fly' | 'swim';

/** Animaciones obligatorias y opcionales del modelo de una especie. */
export interface AnimalAnimationSet {
  idle: string;
  walk: string;
  run: string;
  sleep: string;
  eat?: string;
  drink?: string;
  social?: string;
  attack?: string;
  death?: string;
}

/** Configuración visual de una especie: modelo GLB, respaldo y locomoción. */
export interface AnimalVisualInfo {
  /** Ruta del GLB. `null` usa solo el modelo procedural. */
  model: string | null;
  fallback: 'procedural';
  scale: number;
  locomotion: AnimalLocomotion;
  animations: AnimalAnimationSet;
}

export interface SpeciesInfo {
  id: SpeciesId;
  nombre: string;
  emoji: string;
  color: string;
  dieta: 'herbivoro' | 'carnivoro' | 'omnivoro';
  sociabilidad: 'gregario' | 'manada' | 'pareja' | 'solitario';
  esperanzaDias: number;
  gestacionDias: number;
  genes: Genes;
  personalidad: Personality;
  roles: SimRole[];
  nombres: string[];
  /** Multiplicadores por minuto de las necesidades. */
  ritmo: { hambre: number; sed: number; sueno: number };
  visual: AnimalVisualInfo;
}

const baseGenes: Genes = {
  velocidad: 50,
  fuerza: 50,
  resistencia: 50,
  fertilidad: 50,
  longevidad: 50,
  salud: 50,
  temperamento: 50,
};

const basePersonality: Personality = {
  curiosidad: 50,
  sociabilidad: 50,
  agresividad: 50,
  empatia: 50,
  prudencia: 50,
  diligencia: 50,
};

const baseAnimations: AnimalAnimationSet = {
  idle: 'idle',
  walk: 'walk',
  run: 'run',
  sleep: 'sleep',
  eat: 'eat',
  drink: 'drink',
  death: 'death',
};

function species(
  id: SpeciesId,
  nombre: string,
  emoji: string,
  color: string,
  dieta: SpeciesInfo['dieta'],
  sociabilidad: SpeciesInfo['sociabilidad'],
  esperanzaDias: number,
  gestacionDias: number,
  genes: Partial<Genes>,
  personalidad: Partial<Personality>,
  roles: SimRole[],
  nombres: string[],
  ritmo: SpeciesInfo['ritmo'],
  visual: Partial<AnimalVisualInfo> = {},
): SpeciesInfo {
  return {
    id,
    nombre,
    emoji,
    color,
    dieta,
    sociabilidad,
    esperanzaDias,
    gestacionDias,
    genes: { ...baseGenes, ...genes },
    personalidad: { ...basePersonality, ...personalidad },
    roles,
    nombres,
    ritmo,
    visual: {
      model: null,
      fallback: 'procedural',
      scale: 1,
      locomotion: 'ground',
      animations: baseAnimations,
      ...visual,
    },
  };
}

export const SPECIES: Record<SpeciesId, SpeciesInfo> = {
  conejo: species(
    'conejo',
    'Conejo',
    'C',
    '#c9b79c',
    'herbivoro',
    'gregario',
    45,
    4,
    { velocidad: 72, fuerza: 22, resistencia: 38, fertilidad: 88, longevidad: 38, salud: 55, temperamento: 28 },
    { curiosidad: 58, sociabilidad: 72, agresividad: 12, empatia: 58, prudencia: 78, diligencia: 45 },
    ['recolector', 'cuidador', 'explorador', 'aprendiz'],
    ["Bruma", "Saltito", "Oreja", "Trébol", "Nube", "Canela", "Pipo", "Luna", "Copo", "Menta", "Diente", "Pelusa", "Zanahoria", "Milo", "Niebla", "Olivo", "Pompon", "Rayo", "Tambor", "Vainilla", "Avellana", "Biscuit", "Chispa", "Duna", "Gofre", "Kira", "Loto", "Mora", "Nácar", "Pecas", "Quinoa", "Rizo", "Seda", "Tango", "Yuki", "Bugs Bunny", "Tambor", "Roger Rabbit", "Judy Hopps", "Peter Rabbit"],
    { hambre: 0.9, sed: 1.0, sueno: 0.75 },
    { model: `${import.meta.env.BASE_URL}assets/animals/conejo.glb`, scale: 0.8 },
  ),
  ciervo: species(
    'ciervo',
    'Ciervo',
    'V',
    '#b58b5a',
    'herbivoro',
    'manada',
    60,
    7,
    { velocidad: 76, fuerza: 52, resistencia: 78, fertilidad: 55, longevidad: 65, salud: 65, temperamento: 45 },
    { curiosidad: 52, sociabilidad: 68, agresividad: 28, empatia: 55, prudencia: 82, diligencia: 50 },
    ['explorador', 'recolector', 'guardian', 'lider', 'aprendiz'],
    ["Rama", "Astas", "Roble", "Musgo", "Claro", "Ámbar", "Sombra", "Brisa", "Cedro", "Delta", "Eclipse", "Fresno", "Gamo", "Haya", "Ícaro", "Jade", "Koru", "Lluvia", "Nogal", "Olmo", "Pinar", "Quercus", "Rocío", "Sauce", "Tilo", "Umbral", "Valle", "Wabi", "Xilo", "Yara", "Zarza", "Alba", "Boreal", "Cauce", "Dorada", "Bambi", "Faline", "Rudolph", "Sven", "Spirit"],
    { hambre: 0.75, sed: 0.9, sueno: 0.65 },
    { model: `${import.meta.env.BASE_URL}assets/animals/ciervo.glb`, scale: 1.15 },
  ),
  lobo: species(
    'lobo',
    'Lobo',
    'L',
    '#7d8794',
    'carnivoro',
    'manada',
    55,
    9,
    { velocidad: 68, fuerza: 82, resistencia: 75, fertilidad: 48, longevidad: 55, salud: 70, temperamento: 70 },
    { curiosidad: 62, sociabilidad: 78, agresividad: 68, empatia: 42, prudencia: 58, diligencia: 68 },
    ['cazador', 'guardian', 'lider', 'mediador', 'aprendiz'],
    ["Lobo", "Colmillo", "Niebla", "Aullido", "Sierra", "Luna", "Humo", "Gris", "Akela", "Bruma", "Cobalto", "Draco", "Eskhar", "Faro", "Garra", "Hielo", "Indra", "Juno", "Koda", "Lince", "Mistral", "Norte", "Onix", "Pardo", "Quartz", "Risco", "Sable", "Tundra", "Ulric", "Viento", "Warg", "Yermo", "Zafiro", "Ares", "Borea", "Lobito", "Balto", "Akela", "Moro", "Fantasma"],
    { hambre: 0.7, sed: 0.85, sueno: 0.6 },
    { model: `${import.meta.env.BASE_URL}assets/animals/lobo.glb`, scale: 1 },
  ),
  zorro: species(
    'zorro',
    'Zorro',
    'Z',
    '#c9763d',
    'omnivoro',
    'solitario',
    50,
    6,
    { velocidad: 74, fuerza: 42, resistencia: 52, fertilidad: 60, longevidad: 50, salud: 58, temperamento: 55 },
    { curiosidad: 88, sociabilidad: 38, agresividad: 42, empatia: 40, prudencia: 62, diligencia: 55 },
    ['explorador', 'recolector', 'mediador', 'aprendiz'],
    ["Zorro", "Chispa", "Óxido", "Astucia", "Trama", "Menta", "Runa", "Ámbar", "Azafrán", "Brío", "Cobre", "Dingo", "Ember", "Fuego", "Ginger", "Huella", "Iris", "Jengibre", "Kitsu", "Llama", "Miel", "Naranja", "Orión", "Píxel", "Quirk", "Rubi", "Siena", "Tizón", "Umber", "Vulpi", "Whisky", "Xara", "Yaco", "Zorroclaro", "Maple", "Tails", "Nick Wilde", "Zorro Rojo", "Foxy", "Robin Hood"],
    { hambre: 0.8, sed: 0.95, sueno: 0.7 },
    { model: `${import.meta.env.BASE_URL}assets/animals/zorro.glb`, scale: 1 },
  ),
  castor: species(
    'castor',
    'Castor',
    'A',
    '#8a6a4a',
    'herbivoro',
    'pareja',
    55,
    8,
    { velocidad: 38, fuerza: 62, resistencia: 72, fertilidad: 45, longevidad: 60, salud: 68, temperamento: 32 },
    { curiosidad: 48, sociabilidad: 62, agresividad: 20, empatia: 62, prudencia: 70, diligencia: 90 },
    ['constructor', 'recolector', 'cuidador', 'guardian', 'aprendiz'],
    ["Dique", "Rama", "Tronco", "Lodo", "Madera", "Presa", "Astilla", "Río", "Aliso", "Balsa", "Cedra", "Delta", "Estaca", "Flota", "Gajo", "Hidra", "Isla", "Junco", "Kappa", "Laguna", "Mangle", "Nansa", "Orilla", "Palo", "Quilla", "Remo", "Savia", "Tala", "Urraca", "Viga", "Waka", "Xilón", "Yunque", "Zarpa", "Batea", "Norbert", "Daggett", "Mordisqueador", "Beaver", "Castorcito"],
    { hambre: 0.8, sed: 0.9, sueno: 0.65 },
    { model: `${import.meta.env.BASE_URL}assets/animals/castor.glb`, scale: 1 },
  ),
  buho: species(
    'buho',
    'Búho',
    'B',
    '#9c8ec4',
    'carnivoro',
    'pareja',
    60,
    7,
    { velocidad: 58, fuerza: 48, resistencia: 55, fertilidad: 40, longevidad: 70, salud: 62, temperamento: 35 },
    { curiosidad: 70, sociabilidad: 48, agresividad: 32, empatia: 70, prudencia: 80, diligencia: 60 },
    ['medico', 'maestro', 'explorador', 'mediador', 'aprendiz'],
    ["Noche", "Pluma", "Ojo", "Silbo", "Humo", "Sabio", "Luna", "Té", "Athena", "Brisa", "Cárabo", "Dusk", "Eco", "Fénix", "Gélido", "Horus", "Ivory", "Jade", "Kumo", "Lumen", "Mochuelo", "Nyx", "Oliva", "Pío", "Quill", "Rune", "Sombra", "Topo", "Umma", "Vega", "Whisper", "Xen", "Yara", "Zénit", "Aura", "Hedwig", "Búho", "Archimedes", "Soren", "Owlbert"],
    { hambre: 0.6, sed: 0.8, sueno: 0.55 },
    { model: `${import.meta.env.BASE_URL}assets/animals/buho.glb`, locomotion: 'fly', scale: 1 },
  ),
  mapache: species(
    'mapache',
    'Mapache',
    'M',
    '#9a9a8a',
    'omnivoro',
    'solitario',
    50,
    6,
    { velocidad: 55, fuerza: 45, resistencia: 55, fertilidad: 60, longevidad: 50, salud: 60, temperamento: 40 },
    { curiosidad: 88, sociabilidad: 52, agresividad: 35, empatia: 55, prudencia: 55, diligencia: 62 },
    ['medico', 'recolector', 'mediador', 'constructor', 'aprendiz'],
    ["Mancha", "Mapa", "Bandido", "Ceniza", "Comilón", "Rayas", "Hurón", "Noche", "Anillo", "Bardo", "Chucho", "Dardo", "Enigma", "Furtivo", "Gamuza", "Hacker", "Ink", "Joker", "Kumo", "Ladrón", "Mimo", "Nudo", "Orejitas", "Pardo", "Quico", "Rascal", "Saco", "Taco", "Urbano", "Vandalo", "Waffle", "Ximo", "Yoyo", "Zorrogris", "Bigotes", "Rocket", "Mapachín", "Meeko", "Sly Cooper", "RJ"],
    { hambre: 0.8, sed: 0.9, sueno: 0.7 },
    { model: `${import.meta.env.BASE_URL}assets/animals/mapache.glb`, scale: 1 },
  ),
  oso: species(
    'oso',
    'Oso',
    'O',
    '#7a5a42',
    'omnivoro',
    'solitario',
    65,
    10,
    { velocidad: 42, fuerza: 92, resistencia: 85, fertilidad: 35, longevidad: 65, salud: 88, temperamento: 65 },
    { curiosidad: 45, sociabilidad: 30, agresividad: 60, empatia: 45, prudencia: 55, diligencia: 55 },
    ['cazador', 'guardian', 'lider', 'recolector', 'aprendiz'],
    ["Miel", "Roca", "Trueno", "Pardo", "Bosque", "Garra", "Nieve", "Musgo", "Atlas", "Bruno", "Cerro", "Denso", "Eiger", "Fjord", "Granito", "Hulk", "Iorek", "Jotun", "Kodiak", "Lago", "Montaña", "Nómada", "Oso", "Pino", "Quake", "Rudo", "Sequoia", "Titán", "Ursus", "Vega", "Wampa", "Xar", "Yukon", "Zar", "Balu", "Baloo", "Pooh", "Paddington", "Yogi", "Smokey", "Kenai", "Koda Oso"],
    { hambre: 0.65, sed: 0.8, sueno: 0.55 },
    { model: `${import.meta.env.BASE_URL}assets/animals/oso.glb`, scale: 1 },
  ),
};

export const SPECIES_LIST = Object.values(SPECIES);

export interface LocationInfo {
  id: LocationId;
  nombre: string;
  descripcion: string;
  color: string;
  x: number;
  y: number;
  tareas: string[];
  riesgo: number;
  recursos: { comida: number; materiales: number; medicina: number };
}

export const LOCATIONS: Record<LocationId, LocationInfo> = {
  pradera: {
    id: 'pradera',
    nombre: 'Pradera',
    descripcion: 'Pasto abierto, hierbas y pequeñas presas.',
    color: '#4f7d4a',
    x: 14,
    y: 24,
    tareas: ['pastar', 'recolectar', 'jugar', 'cortejar'],
    riesgo: 0.1,
    recursos: { comida: 70, materiales: 20, medicina: 5 },
  },
  bosque: {
    id: 'bosque',
    nombre: 'Bosque',
    descripcion: 'Madera, frutos y sombras donde esconderse.',
    color: '#2f5d3a',
    x: 34,
    y: 12,
    tareas: ['recolectar', 'cazar', 'esconderse', 'explorar'],
    riesgo: 0.25,
    recursos: { comida: 55, materiales: 80, medicina: 10 },
  },
  rio: {
    id: 'rio',
    nombre: 'Río',
    descripcion: 'Agua dulce, peces y barro para construir.',
    color: '#3d6f8f',
    x: 52,
    y: 36,
    tareas: ['beber', 'pescar', 'bañarse', 'construir'],
    riesgo: 0.2,
    recursos: { comida: 45, materiales: 40, medicina: 5 },
  },
  cueva: {
    id: 'cueva',
    nombre: 'Cueva',
    descripcion: 'Refugio seguro para dormir y criar.',
    color: '#5a5060',
    x: 84,
    y: 18,
    tareas: ['dormir', 'refugiarse', 'parir', 'cuidar'],
    riesgo: 0.08,
    recursos: { comida: 10, materiales: 25, medicina: 10 },
  },
  aldea: {
    id: 'aldea',
    nombre: 'Aldea',
    descripcion: 'Nidos, almacenes y plaza de reuniones.',
    color: '#8a6a3a',
    x: 50,
    y: 60,
    tareas: ['socializar', 'construir', 'almacenar', 'mediar'],
    riesgo: 0.12,
    recursos: { comida: 40, materiales: 45, medicina: 15 },
  },
  clinica: {
    id: 'clinica',
    nombre: 'Clínica',
    descripcion: 'Hierbas, vendas y un lugar para recuperarse.',
    color: '#7a5a7a',
    x: 66,
    y: 78,
    tareas: ['curar', 'descansar', 'aprender medicina'],
    riesgo: 0.02,
    recursos: { comida: 20, materiales: 10, medicina: 70 },
  },
  escuela: {
    id: 'escuela',
    nombre: 'Escuela',
    descripcion: 'Plaza de aprendizaje, rituales y mediación.',
    color: '#6a5a9a',
    x: 48,
    y: 14,
    tareas: ['enseñar', 'aprender', 'mediar', 'rituales'],
    riesgo: 0.05,
    recursos: { comida: 10, materiales: 10, medicina: 20 },
  },
  caza: {
    id: 'caza',
    nombre: 'Zona de caza',
    descripcion: 'Territorio abierto para cazar y defender.',
    color: '#7a3a3a',
    x: 68,
    y: 30,
    tareas: ['cazar', 'defender', 'pelear', 'rastrear'],
    riesgo: 0.4,
    recursos: { comida: 80, materiales: 10, medicina: 0 },
  },
  mercado: {
    id: 'mercado',
    nombre: 'Mercado',
    descripcion: 'Almacén e intercambio de comida, materiales y medicina.',
    color: '#9a7a3a',
    x: 82,
    y: 62,
    tareas: ['intercambiar', 'almacenar', 'repartir'],
    riesgo: 0.1,
    recursos: { comida: 50, materiales: 60, medicina: 20 },
  },
  pradera2: {
    id: 'pradera2',
    nombre: 'Pradera sur',
    descripcion: 'Segunda pradera para evitar hacinamiento.',
    color: '#5f8d5a',
    x: 76,
    y: 82,
    tareas: ['pastar', 'recolectar', 'jugar', 'cortejar'],
    riesgo: 0.1,
    recursos: { comida: 65, materiales: 18, medicina: 5 },
  },
  bosque2: {
    id: 'bosque2',
    nombre: 'Bosque oeste',
    descripcion: 'Bosque secundario con más sombra.',
    color: '#2a5336',
    x: 18,
    y: 58,
    tareas: ['recolectar', 'cazar', 'esconderse', 'explorar'],
    riesgo: 0.22,
    recursos: { comida: 50, materiales: 75, medicina: 10 },
  },
  rio2: {
    id: 'rio2',
    nombre: 'Río oeste',
    descripcion: 'Ramal del río para beber y pescar.',
    color: '#3a6a8a',
    x: 20,
    y: 76,
    tareas: ['beber', 'pescar', 'bañarse', 'construir'],
    riesgo: 0.18,
    recursos: { comida: 40, materiales: 35, medicina: 5 },
  },
  cueva2: {
    id: 'cueva2',
    nombre: 'Cueva sur',
    descripcion: 'Refugio adicional para descansar.',
    color: '#6a6070',
    x: 30,
    y: 86,
    tareas: ['dormir', 'refugiarse', 'parir', 'cuidar'],
    riesgo: 0.07,
    recursos: { comida: 10, materiales: 25, medicina: 10 },
  },
  aldea2: {
    id: 'aldea2',
    nombre: 'Aldea norte',
    descripcion: 'Segundo núcleo de convivencia.',
    color: '#9a7a4a',
    x: 16,
    y: 44,
    tareas: ['socializar', 'construir', 'almacenar', 'mediar'],
    riesgo: 0.12,
    recursos: { comida: 38, materiales: 42, medicina: 15 },
  },
  caza2: {
    id: 'caza2',
    nombre: 'Caza sur',
    descripcion: 'Territorio de caza adicional.',
    color: '#8a4a4a',
    x: 40,
    y: 74,
    tareas: ['cazar', 'defender', 'pelear', 'rastrear'],
    riesgo: 0.38,
    recursos: { comida: 75, materiales: 10, medicina: 0 },
  },
};

export const LOCATION_LIST = Object.values(LOCATIONS);

export const DEFAULT_RULES: WorldRules = {
  agresividad: 50,
  escasez: 30,
  natalidad: 50,
  clima: 'templado',
  evolucion: true,
};

export const ROLE_LABELS: Record<SimRole, string> = {
  ninguno: 'Sin rol',
  lider: 'Líder',
  medico: 'Médico',
  maestro: 'Maestro',
  constructor: 'Constructor',
  recolector: 'Recolector',
  explorador: 'Explorador',
  guardian: 'Guardián',
  cazador: 'Cazador',
  cuidador: 'Cuidador',
  mediador: 'Mediador',
  aprendiz: 'Aprendiz',
};

export const ACTION_LABELS: Record<SimActionId, string> = {
  comer: 'Comer',
  beber: 'Beber',
  dormir: 'Dormir',
  descansar: 'Descansar',
  recolectar: 'Recolectar',
  cazar: 'Cazar',
  construir: 'Construir',
  socializar: 'Socializar',
  jugar: 'Jugar',
  cuidar: 'Cuidar',
  curar: 'Curar',
  ensenar: 'Enseñar',
  cortejar: 'Cortejar',
  pelear: 'Pelear',
  robar: 'Robar',
  intercambiar: 'Intercambiar',
  esconderse: 'Esconderse',
  defender: 'Defender',
  pedir_ayuda: 'Pedir ayuda',
  mediar: 'Mediar',
  explorar: 'Explorar',
  deambular: 'Deambular',
};

export const STAGE_LABELS: Record<SimStage, string> = {
  cria: 'Cría',
  juvenil: 'Juvenil',
  adulto: 'Adulto',
  anciano: 'Anciano',
  muerto: 'Muerto',
};

export const SEASON_LABELS: Record<Season, string> = {
  primavera: 'Primavera',
  verano: 'Verano',
  otono: 'Otoño',
  invierno: 'Invierno',
};

export const CATASTROPHE_LABELS: Record<CatastropheType, string> = {
  sequia: 'Sequía',
  tormenta: 'Tormenta',
  plaga: 'Plaga',
  incendio: 'Incendio',
};
