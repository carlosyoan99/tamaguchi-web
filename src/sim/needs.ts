import { SPECIES } from './catalog';
import type { Animal, World } from './types';
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const clamp100 = (v: number) => clamp(v, 0, 100);

export function applyNeeds(world: World, animal: Animal): void {
  const ritmo = SPECIES[animal.especie].ritmo;
  const scarcity = 1 + world.reglas.escasez / 160;
  const season = world.estacion;
  const cat = world.catastrofe?.tipo;
  const clima = world.climaRegional?.[animal.ubicacion] ?? world.reglas.clima;
  const night = world.minuto >= 20 * 60 || world.minuto < 6 * 60;
  const res = animal.genes.resistencia / 100;
  const size = animal.fenotipo?.escala ?? 1;
  const coldTol = 0.75 + res * 0.35 + Math.max(0, size - 1) * 0.25;
  const heatTol = 0.8 + (1 - Math.max(0, size - 1)) * 0.15 + (animal.genes.velocidad / 200);
  const hungerMult = (season === 'invierno' ? 1.2 : 1) * (cat === 'sequia' ? 1.15 : 1) * (clima === 'sequia' ? 1.1 : 1) * (1.1 - res * 0.15);
  const thirstMult = (season === 'verano' || clima === 'ola_calor' ? 1.25 : 1) * (cat === 'sequia' ? 1.55 : 1) * (clima === 'lluvia' ? 0.75 : 1) * (clima === 'sequia' ? 1.2 : 1) * (clima === 'ola_calor' ? 1.2 : 1) * (1.1 - res * 0.1);
  const cold = season === 'invierno' || clima === 'frio' || clima === 'nieve' || clima === 'ola_frio';
  const hot = season === 'verano' || clima === 'ola_calor' || clima === 'sequia';
  animal.necesidades.hambre = clamp100(animal.necesidades.hambre + 0.05 * ritmo.hambre * scarcity * hungerMult);
  animal.necesidades.sed = clamp100(animal.necesidades.sed + 0.065 * ritmo.sed * scarcity * thirstMult);
  animal.necesidades.sueno = clamp100(animal.necesidades.sueno + (night ? 0.09 : 0.035) * ritmo.sueno);
  animal.necesidades.social = clamp100(animal.necesidades.social + 0.018);
  animal.necesidades.higiene = clamp100(animal.necesidades.higiene + 0.012);
  if (night && animal.ubicacion !== 'cueva' && animal.ubicacion !== 'aldea') {
    animal.necesidades.seguridad = clamp100(animal.necesidades.seguridad + 0.02);
  }
  if (cold && animal.ubicacion !== 'cueva' && animal.ubicacion !== 'aldea') {
    animal.salud.vida = clamp100(animal.salud.vida - 0.004 / coldTol);
    animal.necesidades.hambre = clamp100(animal.necesidades.hambre + 0.01 / coldTol);
  }
  if (hot) {
    animal.necesidades.sed = clamp100(animal.necesidades.sed + 0.02 / heatTol);
    if (animal.ubicacion.startsWith('rio')) animal.necesidades.sed = clamp100(animal.necesidades.sed - 0.01);
  }
  if (clima === 'tormenta') {
    animal.necesidades.seguridad = clamp100(animal.necesidades.seguridad + 0.04);
  }
  if (clima === 'niebla') {
    animal.necesidades.seguridad = clamp100(animal.necesidades.seguridad + 0.015);
  }
  if (season === 'verano' && (animal.ubicacion === 'pradera' || animal.ubicacion === 'caza') && !night) {
    animal.salud.fatiga = clamp100(animal.salud.fatiga + 0.01);
  }
  if (cat === 'tormenta') {
    animal.necesidades.seguridad = clamp100(animal.necesidades.seguridad + 0.03);
    if (animal.accion === 'explorar' || animal.accion === 'cazar') {
      animal.salud.heridas = clamp100(animal.salud.heridas + 0.004);
    }
  }
  if (cat === 'plaga') animal.salud.infeccion = clamp100(animal.salud.infeccion + 0.008);
  if (cat === 'incendio' && animal.ubicacion === 'bosque') {
    animal.necesidades.seguridad = clamp100(animal.necesidades.seguridad + 0.08);
    animal.salud.vida = clamp100(animal.salud.vida - 0.01);
  }

  if (animal.necesidades.hambre > 92) animal.salud.vida = clamp100(animal.salud.vida - 0.0025);
  if (animal.necesidades.sed > 92) animal.salud.vida = clamp100(animal.salud.vida - 0.0035);
  if (animal.necesidades.sueno > 92) animal.salud.fatiga = clamp100(animal.salud.fatiga + 0.015);
  if (animal.salud.heridas > 35) {
    animal.salud.infeccion = clamp100(animal.salud.infeccion + 0.002 + animal.salud.heridas / 10000);
  }
  if (animal.salud.infeccion > 25) animal.salud.vida = clamp100(animal.salud.vida - 0.004);
  if (animal.salud.heridas > 0) animal.salud.dolor = clamp100(animal.salud.dolor + 0.0015);
  if (animal.necesidades.hambre < 35 && animal.necesidades.sed < 35 && animal.salud.heridas < 15) {
    animal.salud.vida = clamp100(animal.salud.vida + 0.006);
  }
  if (animal.necesidades.hambre < 55 && animal.necesidades.sed < 55 && animal.salud.fatiga < 55) {
    animal.salud.vida = clamp100(animal.salud.vida + 0.002);
  }
  animal.salud.fatiga = clamp100(animal.salud.fatiga + 0.008);
}
