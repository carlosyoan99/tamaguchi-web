import { describe, expect, test } from 'vitest';
import { resolveSceneStep, SCENE_BOUNDS, SCENE_FENCE_OBSTACLES, type Obstacle } from '../../src/sim/collision';
import { createWorld, tickWorld } from '../../src/sim/world';

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

describe('harness escena real/layout', () => {
  test('loop real de escena (constantes exportadas) 1200 frames, 100 agentes, 0 penetraciones', () => {
    const rnd = seeded(2026);
    const obstacles: Obstacle[] = [
      ...SCENE_FENCE_OBSTACLES,
      ...Array.from({ length: 70 }, (_, i) => ({ x: -30 + (i % 14) * 4.6, z: -22 + Math.floor(i / 14) * 8.8, r: 0.55 + (i % 4) * 0.18 })),
    ];
    const agents = Array.from({ length: 100 }, (_, i) => ({ x: -20 + (i % 10) * 4 + rnd() * 0.2, z: -16 + Math.floor(i / 10) * 3.5 + rnd() * 0.2 }));
    for (let frame = 0; frame < 1200; frame++) {
      for (let i = 0; i < agents.length; i++) {
        agents[i].x += (rnd() - 0.5) * 0.7;
        agents[i].z += (rnd() - 0.5) * 0.7;
        const others = agents.filter((_, j) => j !== i);
        agents[i] = resolveSceneStep(agents[i], others, obstacles);
      }
    }
    // pasada final de estabilización (post-frame)
    for (let k=0;k<8;k++) {
      for (let i=0;i<agents.length;i++) {
        const others = agents.filter((_, j) => j !== i);
        agents[i] = resolveSceneStep(agents[i], others, obstacles);
      }
    }
    let penetraciones = 0;
    let overlaps = 0;
    for (let i = 0; i < agents.length; i++) {
      expect(agents[i].x).toBeGreaterThanOrEqual(SCENE_BOUNDS.minX - 0.001);
      expect(agents[i].x).toBeLessThanOrEqual(SCENE_BOUNDS.maxX + 0.001);
      expect(agents[i].z).toBeGreaterThanOrEqual(SCENE_BOUNDS.minZ - 0.001);
      expect(agents[i].z).toBeLessThanOrEqual(SCENE_BOUNDS.maxZ + 0.001);
      for (const ob of obstacles) {
        if ((ob as any).kind === 'box') {
          const b = ob as any;
          const cx = Math.max(b.x - b.hw, Math.min(b.x + b.hw, agents[i].x));
          const cz = Math.max(b.z - b.hd, Math.min(b.z + b.hd, agents[i].z));
          if (Math.hypot(agents[i].x - cx, agents[i].z - cz) < 0.49) penetraciones++;
        } else {
          const c = ob as any;
          if (Math.hypot(agents[i].x - c.x, agents[i].z - c.z) < c.r + 0.49) penetraciones++;
        }
      }
      for (let j = i + 1; j < agents.length; j++) {
        if (Math.hypot(agents[i].x - agents[j].x, agents[i].z - agents[j].z) < 0.78) overlaps++;
      }
    }
    expect(penetraciones).toBe(0);
    expect(overlaps).toBe(0);
  });

  test('C6 política aprendida preferente: contador de imitación crece de forma sostenida', () => {
    const world = createWorld(3030, 2);
    const [a,b] = world.animales.filter(x=>x.viva).slice(0,2);
    a.especie=b.especie; a.ubicacion='pradera'; b.ubicacion='rio';
    a.relaciones[b.id] = { afecto: 40, confianza: 50, miedo:0, atraccion:0, rencor:0, familiaridad:50 };
    b.memoria.push({ dia: world.dia, tipo:'agua_lugar', texto:'Bebió en rio.', impacto:3, ubicacion:'rio', donde:'rio', resultado:'exito', que:'beber' } as any);
    let before = 0;
    for(let i=0;i<200;i++){
      a.necesidades.sed=92; a.necesidades.hambre=0; a.accion=null; a.plan=null;
      tickWorld(world,1);
    }
    before = (a.aprendizaje?.imitacion?.beber ?? 0);
    expect(before).toBeGreaterThanOrEqual(5);
    // sigue reforzándose
    for(let i=0;i<100;i++){
      a.necesidades.sed=92; a.necesidades.hambre=0; a.accion=null; a.plan=null;
      tickWorld(world,1);
    }
    const after = (a.aprendizaje?.imitacion?.beber ?? 0);
    expect(after).toBeGreaterThan(before);
  });
});
