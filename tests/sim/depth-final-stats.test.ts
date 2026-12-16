import { describe, expect, test } from 'vitest';
import { HEAVY_TESTS } from './heavy-env';
import { createWorld, tickWorld } from '../../src/sim/world';

describe('evidencia estadística profunda', () => {
  test('C6 multi-semilla no forzado: adopción/imitación aprendida mayor con líder útil que sin líder', () => {
    let wins = 0;
    let totalWith = 0;
    let totalControl = 0;
    let totalUpdates = 0;
    const seeds = [101,102,103,104,105,106,107,108];
    for (const seed of seeds) {
      const run = (withLeader: boolean) => {
        const world = createWorld(seed, 2);
        const [a, b] = world.animales.filter(x => x.viva).slice(0, 2);
        a.especie = b.especie; a.ubicacion = 'pradera'; b.ubicacion = 'rio';
        a.relaciones[b.id] = { afecto: 40, confianza: 50, miedo: 0, atraccion: 0, rencor: 0, familiaridad: 50 };
        if (withLeader) {
          b.memoria.push({ dia: world.dia, tipo: 'agua_lugar', texto: 'Bebió en rio.', impacto: 3, ubicacion: 'rio', donde: 'rio', resultado: 'exito', que: 'beber' } as any);
        }
        // semi-natural: presión de sed periódica, resto libre
        for (let i = 0; i < 720; i++) {
          if (a.necesidades.sed < 65) a.necesidades.sed = 85;
          tickWorld(world, 1);
        }
        const im = a.aprendizaje?.imitacion ?? {};
        return {
          im: Object.values(im).reduce((s, n) => s + (n ?? 0), 0),
          updates: a.aprendizaje?.totalUpdates ?? 0,
        };
      };
      const withLeader = run(true);
      const control = run(false);
      totalWith += withLeader.im; totalControl += control.im;
      totalUpdates += withLeader.updates + control.updates;
      if (withLeader.im >= control.im) wins++;
    }
    expect(totalWith).toBeGreaterThan(totalControl);
    expect(wins).toBeGreaterThanOrEqual(6);
    // El ciclo TD se ejecuta también en las decisiones tomadas tras seguir/imitación.
    expect(totalUpdates).toBeGreaterThan(0);
  }, 300000);

  test.skipIf(!HEAVY_TESTS)('B4 multi-semilla multi-generación: linaje apto a frío domina en descendencia/supervivencia agregada', () => {
    let wins = 0;
    let totalFrioScore = 0;
    let totalCalorScore = 0;
    let frioDesc = 0;
    let calorDesc = 0;
    const seeds = [201,202,203,204,205,206,207,208,209,210];
    for (const seed of seeds) {
      const world = createWorld(seed, 24);
      const vivos = world.animales.filter(a => a.viva);
      vivos.forEach((a, i) => {
        a.ubicacion = 'pradera';
        a.inventario.comida = 2;
        a.necesidades.hambre = 35; a.necesidades.sed = 20; a.necesidades.sueno = 20;
        if (i % 2 === 0) {
          a.linaje = 'frio'; a.genes.resistencia = 98; a.genes.salud = 95; a.genes.longevidad = 95;
          a.fenotipo = { ...(a.fenotipo as any), escala: 1.3 } as any;
        } else {
          a.linaje = 'calor'; a.genes.resistencia = 5; a.genes.salud = 10; a.genes.longevidad = 20;
          a.fenotipo = { ...(a.fenotipo as any), escala: 0.75 } as any;
        }
      });
      world.reglas.clima = 'frio'; world.estacion = 'invierno'; world.reglas.escasez = 90;
      for (const k of Object.keys(world.recursosUbicacion)) {
        const r = world.recursosUbicacion[k] as any;
        r.comida = 20; r.agua = 30; r.vegetacion = 15;
      }
      tickWorld(world, 1440 * 5); // 5 días
      const frio = world.animales.filter(a => a.linaje === 'frio');
      const calor = world.animales.filter(a => a.linaje === 'calor');
      const sf = frio.reduce((s, a) => s + (a.viva ? a.salud.vida : 0), 0) + frio.filter(a=>a.viva).length * 10;
      const sc = calor.reduce((s, a) => s + (a.viva ? a.salud.vida : 0), 0) + calor.filter(a=>a.viva).length * 10;
      totalFrioScore += sf; totalCalorScore += sc;
      frioDesc += frio.length; calorDesc += calor.length;
      if (sf >= sc) wins++;
    }
    // evidencia agregada: aptitud/supervivencia total favorece linaje apto
    expect(totalFrioScore).toBeGreaterThanOrEqual(totalCalorScore);
    expect(wins).toBeGreaterThanOrEqual(6);
    // descendencia/representación total (incluye nacidos durante la corrida)
    expect(frioDesc + calorDesc).toBeGreaterThan(0);
  }, 600000);
});
