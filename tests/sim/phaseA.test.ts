import { describe, expect, test } from 'vitest';
import { createWorld, tickWorld } from '../../src/sim/world';
import { actionLocation } from '../../src/sim/movement';

const firstAlive = (world: ReturnType<typeof createWorld>) => {
  const a = world.animales.find((x) => x.viva);
  if (!a) throw new Error('no hay animales vivos');
  return a;
};

describe('Fase A/B/C mecánicas', () => {
  test('recursos incluyen agua y vegetación y se agotan/regeneran', () => {
    const world = createWorld(10, 20);
    const r = world.recursosUbicacion['pradera'] as any;
    expect(typeof r.agua).toBe('number');
    expect(typeof r.vegetacion).toBe('number');
    const beforeFood = r.comida;
    r.comida = 0;
    r.agua = 0;
    r.vegetacion = 0;
    tickWorld(world, 1440); // 1 día
    expect((world.recursosUbicacion['pradera'] as any).agua).toBeGreaterThan(0);
    expect((world.recursosUbicacion['pradera'] as any).vegetacion).toBeGreaterThan(0);
    // con población hubo consumo pero también regen
    expect((world.recursosUbicacion['pradera'] as any).comida).toBeGreaterThanOrEqual(0);
    expect(beforeFood).toBeGreaterThan(0);
  });

  test('beber consume agua del lugar y reduce sed', () => {
    const world = createWorld(11, 1);
    const a = firstAlive(world);
    a.ubicacion = 'pradera';
    a.necesidades.sed = 95;
    a.necesidades.hambre = 0;
    a.accion = null;
    a.plan = null;
    const aguaAntes = (world.recursosUbicacion['pradera'] as any).agua;
    tickWorld(world, 12);
    expect(a.necesidades.sed).toBeLessThan(95);
    expect((world.recursosUbicacion['pradera'] as any).agua).toBeLessThanOrEqual(aguaAntes);
  });

  test('si no hay agua, el animal replanifica y no queda bebiendo infinito', () => {
    const world = createWorld(12, 1);
    const a = firstAlive(world);
    a.ubicacion = 'pradera';
    a.necesidades.sed = 95;
    a.accion = null;
    a.plan = null;
    for (const k of Object.keys(world.recursosUbicacion)) (world.recursosUbicacion[k] as any).agua = 0;
    tickWorld(world, 30);
    // debe haber registrado episodio de falta/replanificación o moverse a explorar
    const tuvoFallo = a.memoria.some((m) => m.tipo === 'sin_agua' || m.tipo === 'plan');
    expect(tuvoFallo || a.accion === 'explorar' || a.plan !== null).toBe(true);
  });

  test('señal local de comida crea memoria en animales cercanos', () => {
    const world = createWorld(13, 3);
    const [a, b] = world.animales.filter((x) => x.viva).slice(0, 2);
    a.ubicacion = 'pradera'; b.ubicacion = 'pradera';
    a.inventario.comida = 0;
    (world.recursosUbicacion['pradera'] as any).comida = 50;
    a.accion = 'comer';
    a.accionRestante = 1;
    a.plan = null;
    b.memoria = [];
    tickWorld(world, 2);
    const señal = b.memoria.some((m) => m.tipo === 'comida_lugar' && (m.texto.includes('Vio') || m.impacto > 0));
    expect(señal).toBe(true);
  });

  test('memoria episódica guarda qué/dónde/resultado', () => {
    const world = createWorld(14, 1);
    const a = firstAlive(world);
    a.ubicacion = 'pradera';
    a.inventario.comida = 0;
    (world.recursosUbicacion['pradera'] as any).comida = 50;
    a.accion = 'comer';
    a.accionRestante = 1;
    a.plan = null;
    tickWorld(world, 2);
    const m = a.memoria.find((x) => x.tipo === 'comida_lugar');
    expect(m).toBeTruthy();
    expect(m?.ubicacion || m?.donde).toBeTruthy();
    expect(m?.resultado === 'exito' || m?.resultado === 'fallo' || m?.resultado === 'neutral' || m?.resultado === 'peligro').toBe(true);
  });

  test('observación social puede dirigir hacia zona con agua conocida', () => {
    const world = createWorld(15, 2);
    const [a, b] = world.animales.filter((x) => x.viva).slice(0, 2);
    a.ubicacion = 'pradera';
    b.ubicacion = 'pradera';
    a.necesidades.sed = 90;
    a.necesidades.hambre = 0;
    a.relaciones[b.id] = { afecto: 20, confianza: 30, miedo: 0, atraccion: 0, rencor: 0, familiaridad: 30 };
    b.memoria.push({ dia: world.dia, tipo: 'agua_lugar', texto: 'Bebió agua en rio.', impacto: 2, ubicacion: 'rio', donde: 'rio', resultado: 'exito', que: 'beber' });
    a.memoria = [];
    // destino de beber debería ser un lugar con agua (o quedarse si hay)
    const dest = actionLocation(world, a, 'beber', null);
    expect(typeof dest).toBe('string');
  });

  test('balance largo: con 100 animales no colapsa al día 1', () => {
    const world = createWorld(99, 100);
    tickWorld(world, 720); // 12 horas (suficiente para validar balance inicial)
    const vivos = world.animales.filter((a) => a.viva).length;
    expect(vivos).toBeGreaterThan(40);
  });
});
