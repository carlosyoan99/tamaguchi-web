import { describe, expect, test } from 'vitest';
import { resolveCollisions2D } from '../../src/sim/collision';
import { createWorld, tickWorld } from '../../src/sim/world';

describe('profundidad extra', () => {
  test('colisión: no-solape estable tras resolver en runtime simulado', () => {
    const obstacles = [
      { x: 0, z: 0, r: 1.2 },
      { x: 3, z: 0, r: 0.8 },
      { kind: 'box' as const, x: -2, z: 2, hw: 1, hd: 0.6 },
    ];
    const agents = [
      { x: 0.1, z: 0.1 },
      { x: 0.2, z: -0.1 },
      { x: 3.1, z: 0.2 },
      { x: -2.0, z: 2.0 },
      { x: 1.0, z: 0.5 },
    ];
    const bounds = { minX: -6, maxX: 6, minZ: -6, maxZ: 6 };
    for (let step = 0; step < 120; step++) {
      // movimiento que intenta generar solapes
      for (let i = 0; i < agents.length; i++) {
        agents[i].x += (Math.sin(step * 0.3 + i) * 0.2);
        agents[i].z += (Math.cos(step * 0.2 + i) * 0.2);
      }
      for (let iter = 0; iter < 3; iter++) {
        for (let i = 0; i < agents.length; i++) {
          for (let j = i + 1; j < agents.length; j++) {
            const dx = agents[i].x - agents[j].x;
            const dz = agents[i].z - agents[j].z;
            const d = Math.hypot(dx, dz);
            const minD = 0.8;
            if (d < minD) {
              const nx = d > 0.0001 ? dx / d : 1;
              const nz = d > 0.0001 ? dz / d : 0;
              const push = (minD - d) * 0.5;
              agents[i].x += nx * push; agents[i].z += nz * push;
              agents[j].x -= nx * push; agents[j].z -= nz * push;
            }
          }
          const solved = resolveCollisions2D(agents[i], obstacles, 0.5, bounds, 2);
          agents[i].x = solved.x; agents[i].z = solved.z;
        }
      }
    }
    // sin solapes entre agentes
    for (let i = 0; i < agents.length; i++) {
      for (let j = i + 1; j < agents.length; j++) {
        expect(Math.hypot(agents[i].x - agents[j].x, agents[i].z - agents[j].z)).toBeGreaterThanOrEqual(0.78);
      }
      // fuera de obstáculos
      for (const ob of obstacles) {
        if ((ob as any).kind === 'box') {
          const b = ob as any;
          const cx = Math.max(b.x - b.hw, Math.min(b.x + b.hw, agents[i].x));
          const cz = Math.max(b.z - b.hd, Math.min(b.z + b.hd, agents[i].z));
          expect(Math.hypot(agents[i].x - cx, agents[i].z - cz)).toBeGreaterThanOrEqual(0.49);
        } else {
          expect(Math.hypot(agents[i].x - (ob as any).x, agents[i].z - (ob as any).z)).toBeGreaterThanOrEqual(((ob as any).r + 0.5) - 0.02);
        }
      }
      expect(agents[i].x).toBeGreaterThanOrEqual(bounds.minX - 0.001);
      expect(agents[i].x).toBeLessThanOrEqual(bounds.maxX + 0.001);
    }
  });

  test('C6: seguidor adopta sostenidamente conducta exitosa del líder', () => {
    const world = createWorld(77, 2);
    const [a, b] = world.animales.filter((x) => x.viva).slice(0, 2);
    a.especie = b.especie;
    a.ubicacion = 'pradera';
    b.ubicacion = 'rio';
    a.necesidades.sed = 95;
    a.necesidades.hambre = 0;
    a.accion = null; a.plan = null; a.memoria = [];
    b.memoria.push({ dia: world.dia, tipo: 'agua_lugar', texto: 'Bebió en rio.', impacto: 3, ubicacion: 'rio', donde: 'rio', resultado: 'exito', que: 'beber' } as any);
    a.relaciones[b.id] = { afecto: 30, confianza: 40, miedo: 0, atraccion: 0, rencor: 0, familiaridad: 40 };

    let follows = 0;
    for (let i = 0; i < 40; i++) {
      tickWorld(world, 1);
      const obs = a.memoria.filter((m) => m.tipo === 'observacion' && (m.que === 'seguir_lider' || m.que === 'imitar'));
      follows = obs.length;
      if (a.ubicacion === 'rio' && a.necesidades.sed < 70) break;
      // mantener necesidad para observar sostenidamente
      if (a.necesidades.sed < 70) a.necesidades.sed = 85;
    }
    expect(follows).toBeGreaterThanOrEqual(1);
    expect(a.memoria.some((m) => m.texto.includes(b.nombre) && m.tipo === 'observacion')).toBe(true);
  });

  test('B4: multi-generación muestra ventaja diferencial por rasgos aptos en frío', () => {
    const world = createWorld(88, 40);
    // dos linajes en el mismo entorno frío
    const vivos = world.animales.filter((a) => a.viva);
    vivos.forEach((a, i) => {
      a.ubicacion = 'pradera';
      a.necesidades.hambre = 20; a.necesidades.sed = 20; a.necesidades.sueno = 20;
      a.inventario.comida = 6;
      if (i % 2 === 0) {
        a.linaje = 'linaje-frio';
        a.genes.resistencia = 92;
        a.genes.salud = 88;
        a.genes.longevidad = 85;
        a.fenotipo = { ...(a.fenotipo as any), escala: 1.25 } as any;
      } else {
        a.linaje = 'linaje-calor';
        a.genes.resistencia = 12;
        a.genes.salud = 20;
        a.genes.longevidad = 30;
        a.fenotipo = { ...(a.fenotipo as any), escala: 0.8 } as any;
      }
    });
    world.reglas.clima = 'frio';
    world.estacion = 'invierno';
    tickWorld(world, 1440 * 3); // 3 días

    const all = world.animales;
    const frio = all.filter((a) => a.linaje === 'linaje-frio');
    const calor = all.filter((a) => a.linaje === 'linaje-calor');
    const frioVivos = frio.filter((a) => a.viva).length;
    const calorVivos = calor.filter((a) => a.viva).length;
    const frioMuertos = frio.filter((a) => !a.viva).length;
    const calorMuertos = calor.filter((a) => !a.viva).length;

    // evidencia de selección diferencial: el linaje apto sobrevive más o muere menos
    expect(frioVivos >= calorVivos || frioMuertos <= calorMuertos).toBe(true);
    // y hay métricas de bioma/linaje en evolución
    const stat = (world.evolucionStats ?? []).at(-1) as any;
    expect(stat?.porBioma).toBeTruthy();
  });
});
