import { describe, expect, test } from 'vitest';
import type { Animal, World } from '../../src/sim/types';
import {
  adminForcePair,
  adminSetPregnancy,
  createWorld,
  scoreActions,
  tickWorld,
} from '../../src/sim/world';

/**
 * Fase 5: estabilidad, reproducción y regresión.
 *
 * La corrida pesada (multi-semilla / multi-día / 100 animales) se activa con
 * `FASE5_HEAVY=1` y está pensada para GitHub Actions (ver .github/workflows/heavy.yml).
 * En local se ejecuta una versión corta para no bloquear laptops modestas.
 */
const HEAVY = process.env.FASE5_HEAVY === '1';
const SEEDS = (process.env.FASE5_SEEDS ?? (HEAVY ? '501,502,503' : '501'))
  .split(',')
  .map((s) => Number(s.trim()))
  .filter((n) => Number.isFinite(n));
const DAYS = Math.max(1, Number(process.env.FASE5_DAYS ?? (HEAVY ? 6 : 2)));
const COUNT = Math.max(8, Number(process.env.FASE5_COUNT ?? (HEAVY ? 50 : 24)));

function adults(world: World, sexo: 'm' | 'f'): Animal[] {
  return world.animales.filter((a) => a.viva && a.sexo === sexo && a.stage === 'adulto');
}

function assertFiniteWorld(world: World): void {
  expect(world.animales.length).toBeGreaterThan(0);
  expect(Number.isFinite(world.dia)).toBe(true);
  expect(Number.isFinite(world.minuto)).toBe(true);
  for (const a of world.animales) {
    for (const value of [
      a.salud.vida,
      a.salud.heridas,
      a.salud.infeccion,
      a.salud.dolor,
      a.salud.fatiga,
      a.salud.embarazoDias,
      a.necesidades.hambre,
      a.necesidades.sed,
      a.necesidades.sueno,
      a.necesidades.seguridad,
      a.necesidades.social,
      a.necesidades.higiene,
      a.edadDias,
      a.genes.velocidad,
      a.genes.fuerza,
      a.genes.resistencia,
      a.genes.fertilidad,
      a.genes.longevidad,
      a.genes.salud,
      a.genes.temperamento,
    ]) {
      expect(Number.isFinite(value)).toBe(true);
    }
    expect(a.salud.vida).toBeGreaterThanOrEqual(0);
    expect(a.salud.vida).toBeLessThanOrEqual(100);
    expect(a.necesidades.hambre).toBeGreaterThanOrEqual(0);
    expect(a.necesidades.hambre).toBeLessThanOrEqual(100);
    expect(a.necesidades.sed).toBeGreaterThanOrEqual(0);
    expect(a.necesidades.sed).toBeLessThanOrEqual(100);
  }
}

describe('Fase 5 estabilidad/regresión', () => {
  test('el cortejo compite cuando hay bienestar, vínculo y primavera', () => {
    const world = createWorld(909, 32);
    const hembra = adults(world, 'f')[0];
    const macho = adults(world, 'm').find((a) => a.id !== hembra?.id);
    expect(hembra).toBeTruthy();
    expect(macho).toBeTruthy();
    expect(adminForcePair(world, hembra!.id, macho!.id)).toBe(true);
    hembra!.necesidades = { hambre: 10, sed: 10, sueno: 10, seguridad: 20, social: 30, higiene: 10 };
    hembra!.salud.vida = 100;
    hembra!.salud.fatiga = 0;
    const scores = scoreActions(world, hembra!);
    const cortejo = scores.find((c) => c.action === 'cortejar');
    expect(cortejo).toBeTruthy();
    const top3 = [...scores].sort((a, b) => b.score - a.score).slice(0, 3);
    expect(top3.some((c) => c.action === 'cortejar')).toBe(true);
  });

  test('reproducción natural: aparecen gestaciones durante el primer día', () => {
    const world = createWorld(910, 32);
    // Bienestar inicial suficiente para que el impulso reproductivo compita.
    for (const a of world.animales) {
      a.necesidades.hambre = Math.min(a.necesidades.hambre, 20);
      a.necesidades.sed = Math.min(a.necesidades.sed, 20);
      a.salud.vida = Math.max(a.salud.vida, 85);
    }
    tickWorld(world, 1440);
    const gestantes = world.animales.filter((a) => a.viva && a.salud.embarazoDias > 0);
    const anuncios = world.eventos.filter((e) => e.tipo === 'nacimiento' && e.texto.includes('espera una cría'));
    expect(gestantes.length + anuncios.length).toBeGreaterThan(0);
  }, 180_000);

  test('nacimiento real: herencia de genes, fenotipo, linaje y generación', () => {
    const world = createWorld(911, 32);
    const madre = adults(world, 'f')[0];
    const padre = adults(world, 'm')[0];
    expect(madre).toBeTruthy();
    expect(padre).toBeTruthy();
    expect(adminForcePair(world, madre!.id, padre!.id)).toBe(true);
    madre!.generacion = 3;
    padre!.generacion = 5;
    expect(adminSetPregnancy(world, madre!.id, 1)).toBe(true);
    const before = world.animales.length;
    tickWorld(world, 1440);
    expect(world.animales.length).toBe(before + 1);
    const child = world.animales[world.animales.length - 1];
    expect(child.stage).toBe('cria');
    expect(child.especie).toBe(madre!.especie);
    expect(child.padresIds).toEqual(expect.arrayContaining([madre!.id, padre!.id]));
    expect(child.generacion).toBe(6);
    expect(child.linaje).toBeTruthy();
    expect(child.fenotipo).toBeTruthy();
    // Herencia: media de los padres con mutación acotada (±6 + redondeo).
    for (const key of Object.keys(child.genes) as (keyof Animal['genes'])[]) {
      const mid = (madre!.genes[key] + padre!.genes[key]) / 2;
      expect(Math.abs(child.genes[key] - mid)).toBeLessThanOrEqual(8);
    }
    expect(madre!.hijosIds).toContain(child.id);
    expect(padre!.hijosIds).toContain(child.id);
    expect(world.eventos.some((e) => e.tipo === 'nacimiento' && e.texto.includes(child.nombre))).toBe(true);
  }, 180_000);

  const nacimientosReales = (world: World) =>
    world.eventos.filter((e) => e.tipo === 'nacimiento' && e.texto.startsWith('Nació ')).length;
  const anunciosGestacion = (world: World) =>
    world.eventos.filter((e) => e.tipo === 'nacimiento' && e.texto.includes('espera una cría')).length;
  test.skipIf(HEAVY)(`multi-semilla sin NaN/estado corrupto (${SEEDS.length} semilla(s), ${DAYS} día(s), ${COUNT} animales)`, () => {
    const report: Array<{
      seed: number;
      vivos: number;
      genMax: number;
      nacimientos: number;
      gestaciones: number;
      muertes: number;
    }> = [];
    for (const seed of SEEDS) {
      const world = createWorld(seed, COUNT);
      tickWorld(world, 1440 * DAYS);
      const vivos = world.animales.filter((a) => a.viva);
      const genMax = Math.max(0, ...world.animales.map((a) => a.generacion ?? 0));
      const nacimientos = nacimientosReales(world);
      const gestaciones = anunciosGestacion(world);
      const muertes = world.eventos.filter((e) => e.tipo === 'muerte').length;
      report.push({ seed, vivos: vivos.length, genMax, nacimientos, gestaciones, muertes });
      assertFiniteWorld(world);
      expect(vivos.length).toBeGreaterThan(0);
      expect(world.dia).toBeGreaterThanOrEqual(1 + DAYS);
    }
    // Regresión agregada: la población no colapsa en el horizonte corto.
    const totalVivos = report.reduce((s, r) => s + r.vivos, 0);
    expect(totalVivos).toBeGreaterThan(0);
    console.log('fase5 report', JSON.stringify(report));
  }, 600_000);

  test('multi-generación y nacimientos en corrida larga (solo FASE5_HEAVY=1)', () => {
    if (!HEAVY) {
      // La corrida larga se ejecuta en GitHub Actions (heavy.yml).
      expect(HEAVY).toBe(false);
      return;
    }
    const report: Array<{
      seed: number;
      vivos: number;
      genMax: number;
      nacimientos: number;
      gestaciones: number;
      muertes: number;
    }> = [];
    for (const seed of SEEDS) {
      const world = createWorld(seed, COUNT);
      tickWorld(world, 1440 * DAYS);
      const vivos = world.animales.filter((a) => a.viva);
      const genMax = Math.max(0, ...world.animales.map((a) => a.generacion ?? 0));
      const nacimientos = nacimientosReales(world);
      const gestaciones = anunciosGestacion(world);
      const muertes = world.eventos.filter((e) => e.tipo === 'muerte').length;
      report.push({ seed, vivos: vivos.length, genMax, nacimientos, gestaciones, muertes });
      assertFiniteWorld(world);
      expect(vivos.length).toBeGreaterThan(0);
      expect(nacimientos).toBeGreaterThan(0);
      expect(genMax).toBeGreaterThanOrEqual(1);
    }
    console.log('fase5 heavy report', JSON.stringify(report));
  }, 3_600_000);
});
