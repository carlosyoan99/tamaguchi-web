import type { Pet } from '../types';

export interface AchievementContext {
  pet: Pet;
  monedas: number;
  inventario?: { id: string; durabilidad: number }[];
  decoracion?: string[];
  minijuegosGanados?: number;
  diasCuidado?: number;
}

export interface Achievement {
  id: string;
  nombre: string;
  descripcion: string;
  check: (ctx: AchievementContext) => boolean;
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'primer_cuidado', nombre: 'Primer cuidado', descripcion: 'Realiza tu primera acción de cuidado.', check: (c) => c.pet.ultimoCuidadoMinutos > 0 },
  { id: 'monedas_10', nombre: 'Ahorrador', descripcion: 'Consigue 10 monedas.', check: (c) => c.monedas >= 10 },
  { id: 'monedas_50', nombre: 'Rico', descripcion: 'Consigue 50 monedas.', check: (c) => c.monedas >= 50 },
  { id: 'monedas_100', nombre: 'Magnate', descripcion: 'Consigue 100 monedas.', check: (c) => c.monedas >= 100 },
  { id: 'edad_1', nombre: 'Primer día', descripcion: 'La mascota sobrevive 1 día.', check: (c) => c.pet.edadMinutos >= 1440 },
  { id: 'edad_7', nombre: 'Una semana', descripcion: 'La mascota sobrevive 7 días.', check: (c) => c.pet.edadMinutos >= 7 * 1440 },
  { id: 'edad_30', nombre: 'Un mes', descripcion: 'La mascota sobrevive 30 días.', check: (c) => c.pet.edadMinutos >= 30 * 1440 },
  { id: 'felicidad_max', nombre: 'Radiante', descripcion: 'Felicidad al 100.', check: (c) => c.pet.stats.felicidad >= 100 },
  { id: 'salud_max', nombre: 'Impecable', descripcion: 'Salud al 100 con higiene alta.', check: (c) => c.pet.stats.salud >= 100 && c.pet.stats.higiene >= 90 },
  { id: 'sin_care_mistakes', nombre: 'Cuidador perfecto', descripcion: '0 care mistakes tras 3 días.', check: (c) => c.pet.edadMinutos >= 3 * 1440 && c.pet.careMistakes === 0 },
  { id: 'primera_compra', nombre: 'Comprador', descripcion: 'Compra tu primer item.', check: (c) => (c.inventario?.length ?? 0) > 0 },
  { id: 'decorador', nombre: 'Decorador', descripcion: 'Coloca una decoración.', check: (c) => (c.decoracion?.length ?? 0) > 0 },
  { id: 'minijuego', nombre: 'Jugador', descripcion: 'Juega un minijuego.', check: (c) => (c.minijuegosGanados ?? 0) > 0 },
  { id: 'superviviente', nombre: 'Superviviente', descripcion: 'La mascota llega a adulto.', check: (c) => c.pet.stage === 'adulto' || c.pet.stage === 'anciano' },
];

export function evaluateAchievements(
  ctx: AchievementContext,
  unlocked: string[] = [],
): string[] {
  const set = new Set(unlocked);
  const nuevos: string[] = [];
  for (const a of ACHIEVEMENTS) {
    if (set.has(a.id)) continue;
    if (a.check(ctx)) {
      nuevos.push(a.id);
      set.add(a.id);
    }
  }
  return nuevos;
}

export function allAchievementIds(): string[] {
  return ACHIEVEMENTS.map((a) => a.id);
}

export const logros = ACHIEVEMENTS;
export const evaluarLogros = evaluateAchievements;
