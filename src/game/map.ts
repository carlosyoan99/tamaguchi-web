export type Zone = 'casa' | 'jardin' | 'calle' | 'parque' | 'dormitorio';

export interface ZoneEffect {
  hambre: number;
  sed: number;
  energia: number;
  higiene: number;
  felicidad: number;
  salud: number;
}

/** Efectos por minuto según la zona (tabla del spec). */
export const ZONE_EFFECTS: Record<Zone, ZoneEffect> = {
  casa: { hambre: 0, sed: 0, energia: 0.5, higiene: 0, felicidad: 0, salud: 0 },
  jardin: { hambre: 0, sed: -0.2, energia: -0.5, higiene: -0.5, felicidad: 1, salud: 0 },
  calle: { hambre: 0.2, sed: -0.3, energia: -1, higiene: -1, felicidad: 0.5, salud: -0.2 },
  parque: { hambre: 0, sed: -0.2, energia: -1, higiene: -0.5, felicidad: 2, salud: 0.2 },
  dormitorio: { hambre: 0, sed: 0, energia: 1.5, higiene: 0, felicidad: 0, salud: 0 },
};

export const GRID_WIDTH = 16;
export const GRID_HEIGHT = 12;

export function clampStat(v: number): number {
  return Math.max(0, Math.min(100, v));
}

export function applyZoneEffect(pet: { stats: any; ubicacion?: string }, minutes = 1): void {
  const zona = (pet.ubicacion ?? 'casa') as Zone;
  const efecto = ZONE_EFFECTS[zona] ?? ZONE_EFFECTS.casa;
  pet.stats.hambre = clampStat(pet.stats.hambre + efecto.hambre * minutes);
  pet.stats.sed = clampStat(pet.stats.sed + efecto.sed * minutes);
  pet.stats.energia = clampStat(pet.stats.energia + efecto.energia * minutes);
  pet.stats.higiene = clampStat(pet.stats.higiene + efecto.higiene * minutes);
  pet.stats.felicidad = clampStat(pet.stats.felicidad + efecto.felicidad * minutes);
  pet.stats.salud = clampStat(pet.stats.salud + efecto.salud * minutes);
}

export function moveToZone(pet: { ubicacion: string; posicion: { x: number; y: number } }, zone: Zone): void {
  pet.ubicacion = zone;
  pet.posicion = { x: 0, y: 0 };
}

export function step(pet: { posicion: { x: number; y: number } }, dx: number, dy: number): void {
  pet.posicion.x = Math.max(0, Math.min(GRID_WIDTH - 1, pet.posicion.x + dx));
  pet.posicion.y = Math.max(0, Math.min(GRID_HEIGHT - 1, pet.posicion.y + dy));
}

export function zoneModifier(zone: Zone): ZoneEffect {
  return ZONE_EFFECTS[zone];
}

export const zonas = Object.keys(ZONE_EFFECTS) as Zone[];
export const efectosPorZona = ZONE_EFFECTS;
export const aplicarEfectoZona = applyZoneEffect;
export const moverAZona = moveToZone;
