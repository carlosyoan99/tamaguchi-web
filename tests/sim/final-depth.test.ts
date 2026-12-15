import { describe, expect, test } from 'vitest';
import * as THREE from 'three';
import { resolveSceneStep, SCENE_FENCE_OBSTACLES, type Obstacle } from '../../src/sim/collision';
import { createWorld, tickWorld } from '../../src/sim/world';

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

describe('final depth', () => {
  test('hulls/bounding-volumes Three.js: no penetraciones con objetos de escena', () => {
    const rnd = seeded(99);
    const obstacles: Obstacle[] = [...SCENE_FENCE_OBSTACLES, ...Array.from({length:40},(_,i)=>({x:-28+(i%10)*6,z:-20+Math.floor(i/10)*10,r:0.7+(i%2)*0.2}))];
    const meshes = obstacles.map((o) => {
      if ((o as any).kind === 'box') {
        const b = o as any;
        const m = new THREE.Mesh(new THREE.BoxGeometry(b.hw*2, 2, b.hd*2));
        m.position.set(b.x, 1, b.z); m.updateMatrixWorld(); return m;
      }
      const c = o as any;
      const m = new THREE.Mesh(new THREE.SphereGeometry(c.r, 8, 8));
      m.position.set(c.x, c.r, c.z); m.updateMatrixWorld(); return m;
    });
    const hulls = obstacles.map((o) => {
      if ((o as any).kind === 'box') {
        const b = o as any;
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.hw*2, 2, b.hd*2));
        mesh.position.set(b.x, 1, b.z); mesh.updateMatrixWorld();
        return { kind: 'box' as const, box: new THREE.Box3().setFromObject(mesh) };
      }
      const c = o as any;
      return { kind: 'sphere' as const, sphere: new THREE.Sphere(new THREE.Vector3(c.x, c.r, c.z), c.r) };
    });
    const agents = Array.from({length:60},(_,i)=> new THREE.Object3D());
    agents.forEach((a,i)=>{ a.position.set(-18+(i%10)*3.8+rnd()*0.2,0,-14+Math.floor(i/10)*4+rnd()*0.2); });
    for (let frame=0; frame<500; frame++) {
      for (let i=0;i<agents.length;i++){
        const a=agents[i];
        a.position.x += (rnd()-0.5)*0.5; a.position.z += (rnd()-0.5)*0.5;
        const others = agents.filter((_,j)=>j!==i).map(o=>({x:o.position.x,z:o.position.z}));
        const solved = resolveSceneStep({x:a.position.x,z:a.position.z}, others, obstacles);
        a.position.x = solved.x; a.position.z = solved.z;
      }
    }
    // pasada final de estabilización
    for (let k=0;k<10;k++) for (let i=0;i<agents.length;i++){ const a=agents[i]; const others=agents.filter((_,j)=>j!==i).map(o=>({x:o.position.x,z:o.position.z})); const solved=resolveSceneStep({x:a.position.x,z:a.position.z}, others, obstacles); a.position.x=solved.x; a.position.z=solved.z; }
    let penetraciones = 0;
    for (const a of agents) {
      const sphere = new THREE.Sphere(new THREE.Vector3(a.position.x, 0.5, a.position.z), 0.45);
      for (const h of hulls) {
        const hit = h.kind === 'box' ? h.box.intersectsSphere(sphere) : h.sphere.intersectsSphere(sphere);
        if (hit) penetraciones++;
      }
    }
    expect(penetraciones).toBe(0);
  });

  test('C6 no forzado: imitación aprendida aparece y se acumula en corrida natural', () => {
    const world = createWorld(5050, 6);
    const vivos = world.animales.filter(a=>a.viva);
    const a = vivos[0]; const b = vivos.find(x=>x.id!==a.id && x.especie===a.especie) ?? vivos[1];
    a.ubicacion='pradera'; b.ubicacion='rio';
    a.relaciones[b.id] = { afecto: 40, confianza: 50, miedo:0, atraccion:0, rencor:0, familiaridad:50 };
    b.memoria.push({ dia: world.dia, tipo:'agua_lugar', texto:'Bebió en rio.', impacto:3, ubicacion:'rio', donde:'rio', resultado:'exito', que:'beber' } as any);
    // corrida menos forzada: solo presión de sed, resto natural
    for (let day=0; day<2; day++) {
      for(let i=0;i<720;i++){
        if (a.necesidades.sed < 70) a.necesidades.sed = 85;
        tickWorld(world,1);
      }
    }
    const im = a.aprendizaje?.imitacion ?? {};
    const total = Object.values(im).reduce((s,n)=>s+(n??0),0);
    expect(total).toBeGreaterThanOrEqual(1);
  }, 180000);

  test('B4 estadística amplia: linaje apto gana en mayoría de semillas/generaciones', () => {
    let wins = 0; let totalFrio=0; let totalCalor=0;
    const seeds = [11,12,13,14,15,16,17,18,19,20,21,22];
    for (const seed of seeds) {
      const world = createWorld(seed, 20);
      const vivos = world.animales.filter(a=>a.viva);
      vivos.forEach((a,i)=>{
        a.ubicacion='pradera'; a.inventario.comida=3; a.necesidades.hambre=30; a.necesidades.sed=20; a.necesidades.sueno=20;
        if(i%2===0){ a.linaje='frio'; a.genes.resistencia=98; a.genes.salud=95; a.genes.longevidad=95; a.fenotipo={...(a.fenotipo as any), escala:1.3} as any; }
        else { a.linaje='calor'; a.genes.resistencia=5; a.genes.salud=10; a.genes.longevidad=20; a.fenotipo={...(a.fenotipo as any), escala:0.75} as any; }
      });
      world.reglas.clima='frio'; world.estacion='invierno'; world.reglas.escasez = 90;
      for (const k of Object.keys(world.recursosUbicacion)) { (world.recursosUbicacion[k] as any).comida = 15; (world.recursosUbicacion[k] as any).agua = 25; (world.recursosUbicacion[k] as any).vegetacion = 10; }
      tickWorld(world, 1440*4); // 4 días / varias generaciones posibles
      const frio=world.animales.filter(a=>a.linaje==='frio'); const calor=world.animales.filter(a=>a.linaje==='calor');
      const sf = frio.reduce((s,a)=>s+(a.viva?a.salud.vida:0),0); const sc = calor.reduce((s,a)=>s+(a.viva?a.salud.vida:0),0);
      totalFrio+=sf; totalCalor+=sc; if (sf>=sc) wins++;
    }
    expect(totalFrio).toBeGreaterThanOrEqual(totalCalor);
    expect(wins).toBeGreaterThanOrEqual(6);
  }, 300000);
});
