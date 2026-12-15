import { describe, expect, test } from 'vitest';
import * as THREE from 'three';
import { resolveSceneStep, SCENE_FENCE_OBSTACLES, type Obstacle } from '../../src/sim/collision';

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

describe('Three.js runtime smoke (headless)', () => {
  test('actualiza posiciones 3D (Group) con loop de escena y sin penetraciones', () => {
    const rnd = seeded(77);
    const scene = new THREE.Scene();
    const agents: THREE.Group[] = [];
    for (let i = 0; i < 80; i++) {
      const g = new THREE.Group();
      g.position.set(-18 + (i % 10) * 3.8 + rnd() * 0.2, 0, -14 + Math.floor(i / 10) * 4 + rnd() * 0.2);
      scene.add(g);
      agents.push(g);
    }
    const obstacles: Obstacle[] = [
      ...SCENE_FENCE_OBSTACLES,
      ...Array.from({ length: 30 }, (_, i) => ({ x: -24 + (i % 10) * 5, z: -16 + Math.floor(i / 10) * 11, r: 0.7 })),
    ];

    for (let frame = 0; frame < 600; frame++) {
      for (let i = 0; i < agents.length; i++) {
        const g = agents[i];
        g.position.x += (rnd() - 0.5) * 0.6;
        g.position.z += (rnd() - 0.5) * 0.6;
        const others = agents.filter((_, j) => j !== i).map((o) => ({ x: o.position.x, z: o.position.z }));
        const solved = resolveSceneStep({ x: g.position.x, z: g.position.z }, others, obstacles);
        g.position.x = solved.x;
        g.position.z = solved.z;
        g.position.y = 0; // runtime de suelo plano en harness
      }
    }
    let penetraciones = 0;
    for (const g of agents) {
      for (const ob of obstacles) {
        if ((ob as any).kind === 'box') {
          const b = ob as any;
          const cx = Math.max(b.x - b.hw, Math.min(b.x + b.hw, g.position.x));
          const cz = Math.max(b.z - b.hd, Math.min(b.z + b.hd, g.position.z));
          if (Math.hypot(g.position.x - cx, g.position.z - cz) < 0.49) penetraciones++;
        } else {
          const c = ob as any;
          if (Math.hypot(g.position.x - c.x, g.position.z - c.z) < c.r + 0.49) penetraciones++;
        }
      }
    }
    expect(penetraciones).toBe(0);
    expect(agents.length).toBe(80);
  });
});
