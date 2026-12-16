import { describe, expect, test } from 'vitest';
import * as THREE from 'three';
import { HEAVY_TESTS } from './heavy-env';
import { resolveSceneStep, SCENE_FENCE_OBSTACLES, SCENE_BOUNDS, type Obstacle } from '../../src/sim/collision';
import { createWorld, tickWorld } from '../../src/sim/world';

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

describe('realismo de escena / evidencia profunda', () => {
  test('loop 3D con hulls Three.js (Box3+Sphere) usando layout de escena: 0 penetraciones', () => {
    const rnd = seeded(2027);
    const obstacles: Obstacle[] = [
      ...SCENE_FENCE_OBSTACLES,
      ...Array.from({ length: 80 }, (_, i) => ({ x: -30 + (i % 16) * 4, z: -22 + Math.floor(i / 16) * 9, r: 0.45 + (i % 5) * 0.18 })),
    ];
    const hulls = obstacles.map((o) => {
      if ((o as any).kind === 'box') {
        const b = o as any;
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.hw * 2, 2, b.hd * 2));
        mesh.position.set(b.x, 1, b.z); mesh.updateMatrixWorld();
        return { kind: 'box' as const, box: new THREE.Box3().setFromObject(mesh) };
      }
      const c = o as any;
      return { kind: 'sphere' as const, sphere: new THREE.Sphere(new THREE.Vector3(c.x, c.r, c.z), c.r) };
    });
    const agents = Array.from({ length: 100 }, () => new THREE.Object3D());
    agents.forEach((a, i) => { a.position.set(-20 + (i % 10) * 4 + rnd() * 0.2, 0, -16 + Math.floor(i / 10) * 3.5 + rnd() * 0.2); });

    for (let frame = 0; frame < 900; frame++) {
      for (let i = 0; i < agents.length; i++) {
        const a = agents[i];
        a.position.x += (rnd() - 0.5) * 0.7;
        a.position.z += (rnd() - 0.5) * 0.7;
        const others = agents.filter((_, j) => j !== i).map(o => ({ x: o.position.x, z: o.position.z }));
        const solved = resolveSceneStep({ x: a.position.x, z: a.position.z }, others, obstacles);
        a.position.x = solved.x; a.position.z = solved.z;
      }
    }
    for (let k = 0; k < 10; k++) for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      const others = agents.filter((_, j) => j !== i).map(o => ({ x: o.position.x, z: o.position.z }));
      const solved = resolveSceneStep({ x: a.position.x, z: a.position.z }, others, obstacles);
      a.position.x = solved.x; a.position.z = solved.z;
    }

    let penetraciones = 0;
    for (const a of agents) {
      expect(a.position.x).toBeGreaterThanOrEqual(SCENE_BOUNDS.minX - 0.001);
      expect(a.position.x).toBeLessThanOrEqual(SCENE_BOUNDS.maxX + 0.001);
      expect(a.position.z).toBeGreaterThanOrEqual(SCENE_BOUNDS.minZ - 0.001);
      expect(a.position.z).toBeLessThanOrEqual(SCENE_BOUNDS.maxZ + 0.001);
      const sphere = new THREE.Sphere(new THREE.Vector3(a.position.x, 0.5, a.position.z), 0.45);
      for (const h of hulls) {
        const hit = h.kind === 'box' ? h.box.intersectsSphere(sphere) : h.sphere.intersectsSphere(sphere);
        if (hit) penetraciones++;
      }
    }
    expect(penetraciones).toBe(0);
  });

  test('C6 preferencia aprendida: con líder útil imita más que control sin líder', () => {
    const run = (withLeader: boolean) => {
      const world = createWorld(7070, 2);
      const [a, b] = world.animales.filter(x => x.viva).slice(0, 2);
      a.especie = b.especie; a.ubicacion = 'pradera'; b.ubicacion = 'rio';
      a.relaciones[b.id] = { afecto: 40, confianza: 50, miedo: 0, atraccion: 0, rencor: 0, familiaridad: 50 };
      if (withLeader) {
        b.memoria.push({ dia: world.dia, tipo: 'agua_lugar', texto: 'Bebió en rio.', impacto: 3, ubicacion: 'rio', donde: 'rio', resultado: 'exito', que: 'beber' } as any);
      }
      for (let i = 0; i < 360; i++) {
        if (a.necesidades.sed < 70) a.necesidades.sed = 88;
        tickWorld(world, 1);
      }
      const im = a.aprendizaje?.imitacion ?? {};
      return (im.beber ?? 0) + (im.comer ?? 0) + (im.recolectar ?? 0);
    };
    const withLeader = run(true);
    const control = run(false);
    expect(withLeader).toBeGreaterThan(control);
    expect(withLeader).toBeGreaterThanOrEqual(1);
  }, 180000);

  test.skipIf(!HEAVY_TESTS)('B4 selección por bioma-linaje: 12 semillas x 4 días, ventaja agregada clara', () => {
    let wins = 0;
    let totalFrio = 0;
    let totalCalor = 0;
    const seeds = [31,32,33,34,35,36,37,38,39,40,41,42];
    for (const seed of seeds) {
      const world = createWorld(seed, 20);
      const vivos = world.animales.filter(a => a.viva);
      vivos.forEach((a, i) => {
        a.ubicacion = 'pradera'; a.inventario.comida = 2; a.necesidades.hambre = 35; a.necesidades.sed = 20; a.necesidades.sueno = 20;
        if (i % 2 === 0) { a.linaje = 'frio'; a.genes.resistencia = 98; a.genes.salud = 95; a.genes.longevidad = 95; a.fenotipo = { ...(a.fenotipo as any), escala: 1.3 } as any; }
        else { a.linaje = 'calor'; a.genes.resistencia = 5; a.genes.salud = 10; a.genes.longevidad = 20; a.fenotipo = { ...(a.fenotipo as any), escala: 0.75 } as any; }
      });
      world.reglas.clima = 'frio'; world.estacion = 'invierno'; world.reglas.escasez = 90;
      for (const k of Object.keys(world.recursosUbicacion)) { (world.recursosUbicacion[k] as any).comida = 15; (world.recursosUbicacion[k] as any).agua = 25; (world.recursosUbicacion[k] as any).vegetacion = 10; }
      tickWorld(world, 1440 * 4);
      const frio = world.animales.filter(a => a.linaje === 'frio');
      const calor = world.animales.filter(a => a.linaje === 'calor');
      const sf = frio.reduce((s, a) => s + (a.viva ? a.salud.vida : 0), 0);
      const sc = calor.reduce((s, a) => s + (a.viva ? a.salud.vida : 0), 0);
      totalFrio += sf; totalCalor += sc; if (sf >= sc) wins++;
    }
    expect(totalFrio).toBeGreaterThanOrEqual(totalCalor);
    expect(wins).toBeGreaterThanOrEqual(6);
  }, 300000);
});
