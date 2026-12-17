import { mulberry32, randomSeed } from './rng';
import { createBrain, isValidBrain, isBrainV1, isBrainV2, migrateBrainV1ToV2, migrateBrainV2ToV3 } from './neural';
import { clearWorldIdb, loadWorldFromIdb, saveWorldToIdb } from './idb';
import { createWorld } from './world';
import { LOCATIONS } from './catalog';
import type { CatastropheType, LocationId, Season, SimActionId, SimRole, SimStage, World } from './types';

export const WORLD_SAVE_KEY = 'tamaguchi-world-1.2';

let memorySave: string | null = null;

function hasLocalStorage(): boolean {
  try {
    return typeof localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function serializeWorld(world: World): string {
  return JSON.stringify(world);
}

const VALID_SEASONS: Season[] = ['primavera', 'verano', 'otono', 'invierno'];
const VALID_CATASTROPHES: CatastropheType[] = ['sequia', 'tormenta', 'plaga', 'incendio'];
const VALID_CLIMATES = ['templado', 'lluvia', 'sequia', 'frio', 'nieve', 'ola_calor', 'ola_frio', 'tormenta', 'niebla'] as const;
const VALID_STAGES: SimStage[] = ['cria', 'juvenil', 'adulto', 'anciano', 'muerto'];
const VALID_ROLES: SimRole[] = ['ninguno', 'lider', 'medico', 'maestro', 'constructor', 'recolector', 'explorador', 'guardian', 'cazador', 'cuidador', 'mediador', 'aprendiz'];
const VALID_ACTIONS = new Set<SimActionId>([
  'comer', 'beber', 'dormir', 'descansar', 'recolectar', 'cazar', 'construir', 'socializar', 'jugar',
  'cuidar', 'curar', 'ensenar', 'cortejar', 'pelear', 'robar', 'intercambiar', 'esconderse', 'defender',
  'pedir_ayuda', 'mediar', 'explorar', 'deambular',
]);

function asObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function safeInt(value: unknown, fallback: number, min: number, max: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

function safeNum(value: unknown, fallback: number, min: number, max: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function isLocationId(value: unknown): value is LocationId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(LOCATIONS, value);
}

function sanitizeNumberMap(value: unknown, min: number, max: number, maxEntries = 200): Record<string, number> {
  const obj = asObject(value);
  if (!obj) return {};
  const out: Record<string, number> = {};
  for (const [key, v] of Object.entries(obj).slice(0, maxEntries)) {
    if (typeof key !== 'string') continue;
    const n = Number(v);
    if (Number.isFinite(n)) out[key] = Math.max(min, Math.min(max, n));
  }
  return out;
}

function sanitizeStringArray(value: unknown, max = 200): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === 'string').slice(0, max);
}

export function deserializeWorld(raw: string): World | null {
  try {
    // Copia de seguridad conceptual del guardado original antes de migrar.
    if (hasLocalStorage()) {
      try {
        localStorage.setItem('tamaguchi-world-backup', raw);
      } catch {
        /* ignore */
      }
    }
    const parsed = JSON.parse(raw) as Partial<World>;
    if (!parsed || (parsed.version !== 1 && parsed.version !== 2) || !Array.isArray(parsed.animales)) return null;

    const defaultResources = Object.fromEntries(Object.values(LOCATIONS).map((l) => [l.id, {
      ...l.recursos,
      agua: l.id.startsWith('rio') ? 120 : (l.id.startsWith('bosque') || l.id.startsWith('pradera') ? 45 : 25),
      vegetacion: (l.id.startsWith('pradera') || l.id.startsWith('bosque')) ? 100 : (l.id.startsWith('caza') ? 40 : 20),
      presas: (l.id.startsWith('caza') || l.id.startsWith('pradera') || l.id.startsWith('bosque')) ? 55 : (l.id.startsWith('rio') ? 25 : 15),
    }])) as World['recursosUbicacion'];
    const parsedResources = asObject(parsed.recursosUbicacion);
    const recursosUbicacion = { ...defaultResources };
    if (parsedResources) {
      for (const [id, value] of Object.entries(parsedResources)) {
        if (!isLocationId(id)) continue;
        const r = asObject(value);
        if (!r) continue;
        const def = defaultResources[id] as any;
        recursosUbicacion[id] = {
          comida: safeNum(r.comida, def.comida, 0, 9999),
          materiales: safeNum(r.materiales, def.materiales, 0, 9999),
          medicina: safeNum(r.medicina, def.medicina, 0, 9999),
          agua: safeNum((r as any).agua, def.agua ?? 30, 0, 9999),
          vegetacion: safeNum((r as any).vegetacion, def.vegetacion ?? 30, 0, 9999),
          presas: safeNum((r as any).presas, (def as any).presas ?? 20, 0, 9999),
        } as any;
      }
    }

    const reglasRaw = asObject(parsed.reglas);
    const clima = typeof reglasRaw?.clima === 'string' && (VALID_CLIMATES as readonly string[]).includes(reglasRaw.clima)
      ? (reglasRaw.clima as World['reglas']['clima'])
      : 'templado';
    const climaRegionalRaw = asObject(parsed.climaRegional);
    const climaRegional = climaRegionalRaw
      ? Object.fromEntries(
          Object.entries(climaRegionalRaw)
            .filter(([k, v]) => isLocationId(k) && typeof v === 'string' && (VALID_CLIMATES as readonly string[]).includes(v))
            .slice(0, 50),
        ) as World['climaRegional']
      : undefined;

    const world: World = {
      version: 2,
      seed: Number(parsed.seed) >>> 0,
      dia: Math.max(1, Math.floor(Number(parsed.dia) || 1)),
      minuto: Math.max(0, Math.min(1439, Math.floor(Number(parsed.minuto) || 0))),
      estacion: VALID_SEASONS.includes(parsed.estacion as Season) ? (parsed.estacion as Season) : 'primavera',
      catastrofe: (() => {
        const c = asObject(parsed.catastrofe);
        const tipo = typeof c?.tipo === 'string' ? c.tipo : null;
        if (!tipo || !VALID_CATASTROPHES.includes(tipo as CatastropheType)) return null;
        return { tipo: tipo as CatastropheType, diasRestantes: safeInt(c?.diasRestantes, 0, 0, 999) };
      })(),
      almacen: {
        comida: safeNum(asObject(parsed.almacen)?.comida, 40, 0, 999999),
        materiales: safeNum(asObject(parsed.almacen)?.materiales, 30, 0, 999999),
        medicina: safeNum(asObject(parsed.almacen)?.medicina, 10, 0, 999999),
      },
      recursosUbicacion,
      animales: [],
      eventos: Array.isArray(parsed.eventos)
        ? parsed.eventos
            .filter((e): e is World['eventos'][number] => !!asObject(e) && typeof (e as { tipo?: unknown }).tipo === 'string')
            .slice(-300)
            .map((e) => {
              const ev = e as unknown as Record<string, unknown>;
              return {
                ...ev,
                id: typeof ev.id === 'string' ? ev.id : `evt-${Math.random().toString(36).slice(2, 10)}`,
                dia: safeInt(ev.dia, 1, 1, 999999),
                minuto: safeInt(ev.minuto, 0, 0, 1439),
                tipo: String(ev.tipo),
                texto: typeof ev.texto === 'string' ? ev.texto.slice(0, 500) : '',
                ubicacion: isLocationId(ev.ubicacion) ? ev.ubicacion : undefined,
                involucrados: sanitizeStringArray(ev.involucrados, 20),
              } as World['eventos'][number];
            })
        : [],
      reglas: {
        agresividad: safeNum(reglasRaw?.agresividad, 50, 0, 100),
        escasez: safeNum(reglasRaw?.escasez, 30, 0, 100),
        natalidad: safeNum(reglasRaw?.natalidad, 50, 0, 100),
        clima,
        evolucion: typeof reglasRaw?.evolucion === 'boolean' ? reglasRaw.evolucion : true,
      },
      pausado: parsed.pausado === true,
      velocidad: [1, 10, 60].includes(Number(parsed.velocidad)) ? Number(parsed.velocidad) : 1,
      siguienteId: Math.max(1, Math.floor(Number(parsed.siguienteId) || 1)),
      refugio: Math.max(0, Math.min(100, Number(parsed.refugio) || 0)),
      ...(climaRegional && Object.keys(climaRegional).length > 0 ? { climaRegional } : {}),
    };

    const seenIds = new Set<string>();
    for (const rawAnimal of parsed.animales) {
      const a = asObject(rawAnimal);
      if (!a || typeof a.id !== 'string' || !a.id || seenIds.has(a.id)) continue;
      seenIds.add(a.id);
      const animal: any = { ...a };

      animal.nombre = typeof animal.nombre === 'string' && animal.nombre.trim() ? animal.nombre.slice(0, 60) : animal.id;
      animal.especie = typeof animal.especie === 'string' ? animal.especie : 'conejo';
      animal.sexo = animal.sexo === 'macho' || animal.sexo === 'hembra' ? animal.sexo : 'hembra';
      animal.edadDias = safeInt(animal.edadDias, 0, 0, 999999);
      animal.stage = VALID_STAGES.includes(animal.stage as SimStage) ? animal.stage : 'adulto';
      animal.generacion = safeInt(animal.generacion, 0, 0, 999999);
      animal.rol = VALID_ROLES.includes(animal.rol as SimRole) ? animal.rol : 'ninguno';
      animal.personalidad = asObject(animal.personalidad) ?? {};
      animal.necesidades = {
        hambre: safe(animal.necesidades?.hambre),
        sed: safe(animal.necesidades?.sed),
        sueno: safe(animal.necesidades?.sueno),
        seguridad: safe(animal.necesidades?.seguridad),
        social: safe(animal.necesidades?.social),
        higiene: safe(animal.necesidades?.higiene),
      };
      animal.salud = {
        vida: safe(animal.salud?.vida, 100),
        fatiga: safe(animal.salud?.fatiga),
        heridas: safe(animal.salud?.heridas),
        infeccion: safe(animal.salud?.infeccion),
        dolor: safe(animal.salud?.dolor),
        embarazoDias: safeInt(animal.salud?.embarazoDias, 0, 0, 9999),
      };
      animal.ubicacion = isLocationId(animal.ubicacion) ? animal.ubicacion : (Object.keys(LOCATIONS)[0] as LocationId);
      animal.posicion = asObject(animal.posicion) && Number.isFinite(Number((animal.posicion as any).x)) && Number.isFinite(Number((animal.posicion as any).y))
        ? { x: Number((animal.posicion as any).x), y: Number((animal.posicion as any).y) }
        : { x: 0, y: 0 };
      animal.rumbo = Number.isFinite(Number(animal.rumbo)) ? Number(animal.rumbo) : 0;
      animal.ultimoEvento = safeInt(animal.ultimoEvento, world.dia, 0, 999999);
      animal.accion = typeof animal.accion === 'string' && VALID_ACTIONS.has(animal.accion as SimActionId) ? animal.accion : null;
      animal.accionRestante = safeInt(animal.accionRestante, 0, 0, 999999);
      animal.objetivoId = typeof animal.objetivoId === 'string' ? animal.objetivoId : null;
      animal.relaciones = sanitizeNumberMap(animal.relaciones, -100, 100, 500);
      animal.viva = animal.viva !== false;
      animal.parejaId = typeof animal.parejaId === 'string' ? animal.parejaId : null;
      const rawMem = Array.isArray(animal.memoria) ? animal.memoria : [];
      animal.memoria = rawMem.slice(-64).map((m: unknown) => {
        const mm = asObject(m) ?? {};
        const tipo = typeof mm.tipo === 'string' ? mm.tipo.slice(0, 40) : 'evento';
        const texto = typeof mm.texto === 'string' ? mm.texto.slice(0, 160) : '';
        const impacto = safeNum(mm.impacto, 0, -100, 100);
        const dia = safeNum(mm.dia, world.dia ?? 1, 0, 999999);
        const out: any = { dia, tipo, texto, impacto };
        if (typeof mm.conId === 'string') out.conId = mm.conId;
        if (typeof mm.ubicacion === 'string' && isLocationId(mm.ubicacion)) out.ubicacion = mm.ubicacion;
        if (typeof mm.donde === 'string' && isLocationId(mm.donde)) out.donde = mm.donde;
        if (typeof mm.que === 'string') out.que = mm.que.slice(0, 40);
        if (mm.resultado === 'exito' || mm.resultado === 'fallo' || mm.resultado === 'peligro' || mm.resultado === 'neutral') out.resultado = mm.resultado;
        if (typeof mm.minuto === 'number') out.minuto = safeNum(mm.minuto, 0, 0, 2000000);
        return out;
      });
      animal.hijosIds = sanitizeStringArray(animal.hijosIds, 200);
      animal.padresIds = sanitizeStringArray(animal.padresIds, 2);
      animal.cromosomas = Array.isArray(animal.cromosomas) ? animal.cromosomas.slice(0, 32) : [];
      animal.inventario = {
        comida: safeNum(animal.inventario?.comida, 0, 0, 999999),
        materiales: safeNum(animal.inventario?.materiales, 0, 0, 999999),
        medicina: safeNum(animal.inventario?.medicina, 0, 0, 999999),
      };
      animal.plan =
        animal.plan && Array.isArray((animal.plan as { ruta?: unknown }).ruta)
          ? {
              accion: typeof (animal.plan as { accion?: unknown }).accion === 'string' && VALID_ACTIONS.has((animal.plan as { accion: SimActionId }).accion)
                ? (animal.plan as { accion: SimActionId }).accion
                : 'explorar',
              objetivoId: typeof (animal.plan as { objetivoId?: unknown }).objetivoId === 'string'
                ? (animal.plan as { objetivoId: string }).objetivoId
                : null,
              ruta: ((animal.plan as { ruta: unknown[] }).ruta).filter(isLocationId).slice(0, 20),
            }
          : null;
      const mt = asObject((animal as any).memoriaTrabajo);
      (animal as any).memoriaTrabajo = mt
        ? {
            foco:
              typeof mt.foco === 'string' && VALID_ACTIONS.has(mt.foco as SimActionId)
                ? (mt.foco as SimActionId)
                : null,
            objetivoId: typeof mt.objetivoId === 'string' ? mt.objetivoId.slice(0, 64) : null,
            ubicacionObjetivo: isLocationId(mt.ubicacionObjetivo) ? mt.ubicacionObjetivo : null,
            amenaza: safeNum(mt.amenaza, 0, 0, 1),
            recurso: safeNum(mt.recurso, 0, 0, 1),
            nota: typeof mt.nota === 'string' ? mt.nota.slice(0, 80) : '',
            hastaMinuto: safeNum(mt.hastaMinuto, 0, 0, 2000000),
            evitarUbicacion: isLocationId((mt as any).evitarUbicacion) ? (mt as any).evitarUbicacion : null,
            evitarHastaMinuto: safeNum((mt as any).evitarHastaMinuto, 0, 0, 2000000),
          }
        : null;
      animal.reputacionLocal = asObject(animal.reputacionLocal)
        ? Object.fromEntries(
            Object.entries(animal.reputacionLocal as Record<string, unknown>)
              .filter(([k]) => isLocationId(k))
              .slice(0, 30)
              .map(([k, v]) => [k, sanitizeNumberMap(v, -100, 100, 200)]),
          )
        : {};

      const f = asObject(animal.fenotipo);
      animal.fenotipo = {
        escala: safeNum(f?.escala, 1, 0.75, 1.3),
        tono: safeNum(f?.tono, 0, -0.15, 0.15),
        saturacion: safeNum(f?.saturacion, 0, -0.2, 0.2),
        luminosidad: safeNum(f?.luminosidad, 0, -0.2, 0.2),
        patron: safeInt(f?.patron, 0, 0, 8),
      };

      if (isBrainV1(animal.cerebro)) {
        animal.cerebro = migrateBrainV1ToV2(animal.cerebro);
      } else if (isBrainV2(animal.cerebro)) {
        animal.cerebro = migrateBrainV2ToV3(animal.cerebro);
      } else if (!isValidBrain(animal.cerebro)) {
        let hash = 2166136261;
        for (let i = 0; i < animal.id.length; i++) {
          hash ^= animal.id.charCodeAt(i);
          hash = Math.imul(hash, 16777619);
        }
        animal.cerebro = createBrain(mulberry32(hash >>> 0));
      }
      if (!animal.aprendizaje) {
        animal.aprendizaje = {
          pending: null,
          totalUpdates: 0,
          totalReward: 0,
          averageReward: 0,
          learningRate: 0.03,
          fitness: 0,
          fitnessComponentes: { supervivencia: 0, alimentacion: 0, salud: 0, reproduccion: 0, social: 0 },
          lambda: 0.2,
          gamma: 0.7,
          rewardWeights: { necesidades: 1, vida: 1, heridas: 1 },
          capacidadMemoria: 32,
          memoria: [],
        };
      } else {
        animal.aprendizaje.lambda ??= 0.1;
        animal.aprendizaje.gamma ??= 0.7;
        animal.aprendizaje.rewardWeights ??= { necesidades: 1, vida: 1, heridas: 1 };
        animal.aprendizaje.capacidadMemoria ??= 32;
        animal.aprendizaje.memoria ??= [];
      }

      world.animales.push(animal);
    }

    world.siguienteId = Math.max(world.siguienteId, world.animales.length + 1);
    if (world.animales.length === 0) return null;
    return world;
  } catch {
    return null;
  }
}

function safe(value: unknown, fallback = 0): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(100, n));
}

export function saveWorld(world: World): void {
  const raw = serializeWorld(world);
  memorySave = raw;
  void saveWorldToIdb(raw);
  if (!hasLocalStorage()) return;
  try {
    localStorage.setItem(WORLD_SAVE_KEY, raw);
  } catch {
    /* sin espacio o modo privado: se conserva la copia en memoria */
  }
}

export function hasLocalWorld(): boolean {
  if (!hasLocalStorage()) return false;
  try {
    return localStorage.getItem(WORLD_SAVE_KEY) !== null;
  } catch {
    return false;
  }
}

export async function loadWorldAsync(): Promise<World | null> {
  const local = loadWorld();
  if (local) return local;
  const raw = await loadWorldFromIdb();
  return raw ? deserializeWorld(raw) : null;
}

export function loadWorld(): World | null {
  let raw = memorySave;
  if (hasLocalStorage()) {
    try {
      raw = localStorage.getItem(WORLD_SAVE_KEY) ?? raw;
    } catch {
      /* ignore */
    }
  }
  if (!raw) return null;
  return deserializeWorld(raw);
}

export function clearWorld(): void {
  memorySave = null;
  void clearWorldIdb();
  if (!hasLocalStorage()) return;
  try {
    localStorage.removeItem(WORLD_SAVE_KEY);
  } catch {
    /* ignore */
  }
}

export function loadOrCreateWorld(count = 100): World {
  return loadWorld() ?? createWorld(randomSeed(), count);
}

/** Solo para tests: restablece la copia en memoria. */
export function resetMemoryStorage(): void {
  memorySave = null;
}
