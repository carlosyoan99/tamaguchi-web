import { describe, expect, test } from 'vitest';
import { resolveSceneStep, type Obstacle } from '../../src/sim/collision';
import { HEAVY_TESTS } from './heavy-env';
import { createWorld, tickWorld } from '../../src/sim/world';

describe('profundidad 3', () => {
  test('colisión usa loop de escena (resolveSceneStep) sin penetraciones', () => {
    const obstacles: Obstacle[] = [
      { kind: 'box', x: -33.6, z: 0, hw: 0.3, hd: 26.5 },
      { kind: 'box', x:  33.6, z: 0, hw: 0.3, hd: 26.5 },
      { kind: 'box', x: 0, z: -25.6, hw: 34.5, hd: 0.3 },
      { kind: 'box', x: 0, z:  25.6, hw: 34.5, hd: 0.3 },
      { x: 0, z: 0, r: 1.2 },
      { x: 5, z: 5, r: 0.9 },
    ];
    const agents = Array.from({ length: 60 }, (_, i) => ({ x: -10 + (i % 10) * 2, z: -6 + Math.floor(i / 10) * 2 }));
    for (let frame = 0; frame < 300; frame++) {
      for (let i = 0; i < agents.length; i++) {
        agents[i].x += ((i % 5) - 2) * 0.03;
        agents[i].z += (((i + 2) % 5) - 2) * 0.03;
        const others = agents.filter((_, j) => j !== i);
        const solved = resolveSceneStep(agents[i], others, obstacles);
        agents[i] = solved;
      }
    }
    let penetraciones = 0;
    for (const a of agents) {
      for (const ob of obstacles) {
        if ((ob as any).kind === 'box') {
          const b = ob as any;
          const cx = Math.max(b.x - b.hw, Math.min(b.x + b.hw, a.x));
          const cz = Math.max(b.z - b.hd, Math.min(b.z + b.hd, a.z));
          if (Math.hypot(a.x - cx, a.z - cz) < 0.49) penetraciones++;
        } else {
          const c = ob as any;
          if (Math.hypot(a.x - c.x, a.z - c.z) < c.r + 0.49) penetraciones++;
        }
      }
    }
    expect(penetraciones).toBe(0);
  });

  test('C6 política de imitación aprendida persiste y se refuerza', () => {
    const world = createWorld(909, 2);
    const [a,b] = world.animales.filter(x=>x.viva).slice(0,2);
    a.especie = b.especie; b.ubicacion='rio'; a.ubicacion='pradera';
    a.relaciones[b.id] = { afecto: 40, confianza: 50, miedo:0, atraccion:0, rencor:0, familiaridad:50 };
    b.memoria.push({ dia: world.dia, tipo:'agua_lugar', texto:'Bebió en rio.', impacto:3, ubicacion:'rio', donde:'rio', resultado:'exito', que:'beber' } as any);
    for(let i=0;i<120;i++){
      a.necesidades.sed = 90; a.necesidades.hambre = 0; a.accion=null; a.plan=null;
      tickWorld(world,1);
    }
    const im = a.aprendizaje?.imitacion ?? {};
    const total = Object.values(im).reduce((s,n)=>s+(n??0),0);
    expect(total).toBeGreaterThanOrEqual(3);
    expect((im.beber ?? 0)).toBeGreaterThanOrEqual(1);
  });

  test.skipIf(!HEAVY_TESTS)('B4 multi-semilla: linaje apto a frío supera al no apto en la mayoría', () => {
    let wins = 0;
    let totalFrio = 0;
    let totalCalor = 0;
    const seeds = [1,2,3,4,5];
    for (const seed of seeds) {
      const world = createWorld(seed, 20);
      const vivos = world.animales.filter(a=>a.viva);
      vivos.forEach((a,i)=>{
        a.ubicacion='pradera'; a.inventario.comida=4; a.necesidades.hambre=25; a.necesidades.sed=15; a.necesidades.sueno=20;
        if(i%2===0){ a.linaje='frio'; a.genes.resistencia=98; a.genes.salud=95; a.genes.longevidad=95; a.fenotipo={...(a.fenotipo as any), escala:1.3} as any; }
        else { a.linaje='calor'; a.genes.resistencia=5; a.genes.salud=10; a.genes.longevidad=20; a.fenotipo={...(a.fenotipo as any), escala:0.75} as any; }
      });
      world.reglas.clima='frio'; world.estacion='invierno';
      world.reglas.escasez = 80;
      tickWorld(world, 1440*2);
      const frio = world.animales.filter(a=>a.linaje==='frio');
      const calor = world.animales.filter(a=>a.linaje==='calor');
      const frioVivos = frio.filter(a=>a.viva).length;
      const calorVivos = calor.filter(a=>a.viva).length;
      totalFrio += frioVivos;
      totalCalor += calorVivos;
      if (frioVivos >= calorVivos) wins++;
    }
    expect(totalFrio).toBeGreaterThanOrEqual(totalCalor);
    expect(wins).toBeGreaterThanOrEqual(3);
  }, 180000);
});
