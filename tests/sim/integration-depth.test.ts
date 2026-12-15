import { describe, expect, test } from 'vitest';
import { resolveCollisions2D, type Obstacle } from '../../src/sim/collision';
import { createWorld, tickWorld } from '../../src/sim/world';

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

describe('integración profundidad', () => {
  test('runtime 3D-like (XZ): layout de escena, N frames, cero penetraciones finales', () => {
    const rnd = seeded(123);
    const obstacles: Obstacle[] = [
      // valla (cajas) igual que WorldScene3D
      { kind: 'box', x: -33.6, z: 0, hw: 0.3, hd: 26.5 },
      { kind: 'box', x:  33.6, z: 0, hw: 0.3, hd: 26.5 },
      { kind: 'box', x: 0, z: -25.6, hw: 34.5, hd: 0.3 },
      { kind: 'box', x: 0, z:  25.6, hw: 34.5, hd: 0.3 },
      // árboles/rocas/props (círculos representativos)
      ...Array.from({ length: 60 }, (_, i) => ({ x: -30 + (i % 12) * 5.5, z: -22 + Math.floor(i / 12) * 9, r: 0.55 + (i % 4) * 0.15 })),
    ];
    const agents = Array.from({ length: 100 }, (_, i) => ({ x: -20 + (i % 10) * 4 + rnd() * 0.2, z: -16 + Math.floor(i / 10) * 3.5 + rnd() * 0.2 }));
    const bounds = { minX: -32.6, maxX: 32.6, minZ: -24.6, maxZ: 24.6 };
    for (let frame = 0; frame < 800; frame++) {
      for (let i = 0; i < agents.length; i++) {
        agents[i].x += (rnd() - 0.5) * 0.8;
        agents[i].z += (rnd() - 0.5) * 0.8;
        for (let iter = 0; iter < 3; iter++) {
          for (let j = 0; j < agents.length; j++) {
            if (i === j) continue;
            const dx = agents[i].x - agents[j].x;
            const dz = agents[i].z - agents[j].z;
            const d = Math.hypot(dx, dz);
            const minD = 0.82;
            if (d < minD) {
              const nx = d > 0.0001 ? dx / d : 1;
              const nz = d > 0.0001 ? dz / d : 0;
              const push = (minD - d) * 0.5;
              agents[i].x += nx * push; agents[i].z += nz * push;
            }
          }
          const solved = resolveCollisions2D(agents[i], obstacles, 0.52, bounds, 3);
          agents[i].x = solved.x; agents[i].z = solved.z;
        }
      }
    }
    // pasada final de estabilización (como post-step)
    for (let iter = 0; iter < 6; iter++) {
      for (let i = 0; i < agents.length; i++) {
        for (let j = i + 1; j < agents.length; j++) {
          const dx = agents[i].x - agents[j].x; const dz = agents[i].z - agents[j].z; const d = Math.hypot(dx,dz); const minD=0.82;
          if (d < minD) { const nx=d>0.0001?dx/d:1; const nz=d>0.0001?dz/d:0; const push=(minD-d)*0.5; agents[i].x+=nx*push; agents[i].z+=nz*push; agents[j].x-=nx*push; agents[j].z-=nz*push; }
        }
        const solved = resolveCollisions2D(agents[i], obstacles, 0.52, bounds, 4);
        agents[i].x = solved.x; agents[i].z = solved.z;
      }
    }
    let penetraciones = 0;
    for (let i = 0; i < agents.length; i++) {
      expect(agents[i].x).toBeGreaterThanOrEqual(bounds.minX - 0.001);
      expect(agents[i].x).toBeLessThanOrEqual(bounds.maxX + 0.001);
      expect(agents[i].z).toBeGreaterThanOrEqual(bounds.minZ - 0.001);
      expect(agents[i].z).toBeLessThanOrEqual(bounds.maxZ + 0.001);
      for (const ob of obstacles) {
        if ((ob as any).kind === 'box') {
          const b = ob as any;
          const cx = Math.max(b.x - b.hw, Math.min(b.x + b.hw, agents[i].x));
          const cz = Math.max(b.z - b.hd, Math.min(b.z + b.hd, agents[i].z));
          if (Math.hypot(agents[i].x - cx, agents[i].z - cz) < 0.5) penetraciones++;
        } else {
          const c = ob as any;
          if (Math.hypot(agents[i].x - c.x, agents[i].z - c.z) < c.r + 0.5) penetraciones++;
        }
      }
    }
    let overlaps = 0;
    for (let i = 0; i < agents.length; i++) for (let j = i + 1; j < agents.length; j++) {
      if (Math.hypot(agents[i].x - agents[j].x, agents[i].z - agents[j].z) < 0.8) overlaps++;
    }
    expect(penetraciones).toBe(0);
    expect(overlaps).toBe(0);
  });

  test('C6 adopción sostenida: seguidor repite observación/imitación del líder', () => {
    const world = createWorld(707, 2);
    const [a,b] = world.animales.filter(x=>x.viva).slice(0,2);
    a.especie = b.especie; b.especie = a.especie;
    a.ubicacion='pradera'; b.ubicacion='rio';
    a.relaciones[b.id] = { afecto: 40, confianza: 50, miedo:0, atraccion:0, rencor:0, familiaridad:50 };
    b.memoria.push({ dia: world.dia, tipo:'agua_lugar', texto:'Bebió en rio.', impacto:3, ubicacion:'rio', donde:'rio', resultado:'exito', que:'beber' } as any);
    let obs=0;
    for(let i=0;i<80;i++){
      a.necesidades.sed = 90; a.necesidades.hambre = 0; a.accion=null; a.plan=null;
      tickWorld(world,1);
      obs = a.memoria.filter(m=>m.tipo==='observacion' && (m.que==='seguir_lider'||m.que==='imitar') && m.conId===b.id).length;
    }
    expect(obs).toBeGreaterThanOrEqual(2);
  });

  test('B4 multi-generación: linaje apto a frío conserva mayor proporción viva', () => {
    const world = createWorld(808, 40);
    const vivos = world.animales.filter(a=>a.viva);
    vivos.forEach((a,i)=>{
      a.ubicacion='pradera'; a.inventario.comida=8; a.necesidades.hambre=15; a.necesidades.sed=15; a.necesidades.sueno=20;
      if(i%2===0){ a.linaje='frio'; a.genes.resistencia=95; a.genes.salud=90; a.genes.longevidad=90; a.fenotipo={...(a.fenotipo as any), escala:1.25} as any; }
      else { a.linaje='calor'; a.genes.resistencia=10; a.genes.salud=15; a.genes.longevidad=25; a.fenotipo={...(a.fenotipo as any), escala:0.8} as any; }
    });
    world.reglas.clima='frio'; world.estacion='invierno';
    tickWorld(world, 1440*4);
    const frio = world.animales.filter(a=>a.linaje==='frio');
    const calor = world.animales.filter(a=>a.linaje==='calor');
    const frioRate = frio.filter(a=>a.viva).length / Math.max(1,frio.length);
    const calorRate = calor.filter(a=>a.viva).length / Math.max(1,calor.length);
    expect(frioRate).toBeGreaterThanOrEqual(calorRate);
  });
});
