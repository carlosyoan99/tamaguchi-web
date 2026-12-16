import { describe, expect, test } from 'vitest';
import { HEAVY_TESTS } from './heavy-env';
import { createWorld, tickWorld } from '../../src/sim/world';

describe('long-run profundidad', () => {
  test('C6 largo: política de imitación aprendida se refuerza sostenidamente', () => {
    const world = createWorld(4040, 2);
    const [a,b] = world.animales.filter(x=>x.viva).slice(0,2);
    a.especie=b.especie; a.ubicacion='pradera'; b.ubicacion='rio';
    a.relaciones[b.id] = { afecto: 40, confianza: 50, miedo:0, atraccion:0, rencor:0, familiaridad:50 };
    b.memoria.push({ dia: world.dia, tipo:'agua_lugar', texto:'Bebió en rio.', impacto:3, ubicacion:'rio', donde:'rio', resultado:'exito', que:'beber' } as any);
    const samples: number[] = [];
    for (let block=0; block<5; block++) {
      for(let i=0;i<80;i++){ a.necesidades.sed=92; a.necesidades.hambre=0; a.accion=null; a.plan=null; tickWorld(world,1); }
      samples.push(a.aprendizaje?.imitacion?.beber ?? 0);
    }
    expect(samples[0]).toBeGreaterThanOrEqual(1);
    expect(samples[samples.length-1]).toBeGreaterThan(samples[0]);
    expect(samples[samples.length-1]).toBeGreaterThanOrEqual(5);
  }, 180000);

  test.skipIf(!HEAVY_TESTS)('B4 largo multi-semilla: ventaja agregada clara del linaje apto a frío', () => {
    let wins = 0;
    let totalFrio = 0;
    let totalCalor = 0;
    const seeds = [1,2,3,4,5,6,7,8,9,10];
    for (const seed of seeds) {
      const world = createWorld(seed, 20);
      const vivos = world.animales.filter(a=>a.viva);
      vivos.forEach((a,i)=>{
        a.ubicacion='pradera'; a.inventario.comida=1; a.necesidades.hambre=55; a.necesidades.sed=35; a.necesidades.sueno=30;
        if(i%2===0){ a.linaje='frio'; a.genes.resistencia=98; a.genes.salud=95; a.genes.longevidad=95; a.fenotipo={...(a.fenotipo as any), escala:1.3} as any; }
        else { a.linaje='calor'; a.genes.resistencia=5; a.genes.salud=10; a.genes.longevidad=20; a.fenotipo={...(a.fenotipo as any), escala:0.75} as any; }
      });
      world.reglas.clima='frio'; world.estacion='invierno'; world.reglas.escasez = 95;
      for (const k of Object.keys(world.recursosUbicacion)) { (world.recursosUbicacion[k] as any).comida = 10; (world.recursosUbicacion[k] as any).agua = 20; (world.recursosUbicacion[k] as any).vegetacion = 10; }
      tickWorld(world, 1440*3);
      const frio = world.animales.filter(a=>a.linaje==='frio');
      const calor = world.animales.filter(a=>a.linaje==='calor');
      const scoreFrio = frio.reduce((s,a)=>s + (a.viva ? a.salud.vida : 0), 0);
      const scoreCalor = calor.reduce((s,a)=>s + (a.viva ? a.salud.vida : 0), 0);
      totalFrio += scoreFrio; totalCalor += scoreCalor;
      if (scoreFrio >= scoreCalor) wins++;
    }
    expect(totalFrio).toBeGreaterThan(totalCalor);
    expect(wins).toBeGreaterThanOrEqual(6);
  }, 300000);
});
