/**
 * Sonda determinista para comparar resultados entre versiones (Fase 5).
 * No forma parte de `npm test`: la copia `scripts/compare-versions.mjs` a
 * `tests/sim/__compare_probe.test.ts` y la ejecuta con Vitest en cada versión.
 */
import { describe, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { createWorld, tickWorld } from '../../src/sim/world';

const SEED = Number(process.env.COMPARE_SEED ?? 501);
const COUNT = Number(process.env.COMPARE_COUNT ?? 24);
const DAYS = Number(process.env.COMPARE_DAYS ?? 2);
const OUT = process.env.COMPARE_PROBE_OUT;

function metrics(world: ReturnType<typeof createWorld>, ms: number) {
  const vivos = world.animales.filter((a) => a.viva);
  const aprendizaje = vivos.map((a) => a.aprendizaje).filter(Boolean);
  const conAprendizaje = aprendizaje.filter((l) => (l?.totalUpdates ?? 0) > 0);
  const updates = conAprendizaje.reduce((s, l) => s + (l?.totalUpdates ?? 0), 0);
  const avgReward = conAprendizaje.length
    ? conAprendizaje.reduce((s, l) => s + (l?.averageReward ?? 0), 0) / conAprendizaje.length
    : 0;
  const genMax = world.animales.reduce((m, a) => Math.max(m, a.generacion ?? 0), 0);
  const nacidos = world.animales.filter((a) => (a.generacion ?? 0) > 0).length;
  const nacimientos = world.eventos.filter((e) => e.tipo === 'nacimiento' && e.texto.startsWith('Nació ')).length;
  const anunciosGestacion = world.eventos.filter(
    (e) => e.tipo === 'nacimiento' && e.texto.includes('espera una cría'),
  ).length;
  const gestantes = vivos.filter((a) => a.salud.embarazoDias > 0).length;
  const memoriaPromedio =
    vivos.length > 0 ? vivos.reduce((s, a) => s + (a.memoria?.length ?? 0), 0) / vivos.length : 0;
  return {
    vivos: vivos.length,
    muertes: world.animales.filter((a) => !a.viva).length,
    nacidos,
    nacimientos,
    anunciosGestacion,
    gestantes,
    genMax,
    aprendizajeUpdates: updates,
    conAprendizaje: conAprendizaje.length,
    aprendizajePromedio: Number(avgReward.toFixed(4)),
    memoriaPromedio: Number(memoriaPromedio.toFixed(2)),
    eventos: world.eventos.length,
    ms: Math.round(ms),
  };
}

function simulate(seed: number, count: number, days: number, wellbeing: boolean) {
  const world = createWorld(seed, count);
  if (wellbeing) {
    for (const a of world.animales) {
      a.necesidades.hambre = Math.min(a.necesidades.hambre, 20);
      a.necesidades.sed = Math.min(a.necesidades.sed, 20);
      a.salud.vida = Math.max(a.salud.vida, 85);
    }
  }
  const t0 = performance.now();
  tickWorld(world, 1440 * days);
  return metrics(world, performance.now() - t0);
}

describe('version-probe', () => {
  it('mide resultados deterministas de la simulación', () => {
    const natural = simulate(SEED, COUNT, DAYS, false);
    // Escenario de bienestar (2 días): mide gestaciones y nacimientos reales
    // sin forzar embarazo.
    const fertil = simulate(910, 32, 2, true);
    const result = {
      version: process.env.COMPARE_LABEL ?? 'head',
      seed: SEED,
      count: COUNT,
      days: DAYS,
      natural,
      fertil,
    };
    if (OUT) writeFileSync(OUT, JSON.stringify(result, null, 2));
    console.log('COMPARE_PROBE', JSON.stringify(result));
  }, 600_000);
});
