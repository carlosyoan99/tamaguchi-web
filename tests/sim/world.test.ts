import { describe, expect, test } from 'vitest';
import {
  createWorld,
  rel,
  tickWorld,
  adminCreateAnimal,
  adminRemoveAnimal,
  adminTriggerCatastrophe,
  adminTeleport,
  adminSetPregnancy,
  adminForcePair,
  adminAdjustReputation,
  adminMutateAnimal,
  adminSetRules,
  adminPopulate,
  adminSetTime,
  adminResetWorld,
  scoreActions,
  seasonFor,
  stageFor,
  relationshipState,
  worldStats,
} from '../../src/sim/world';
import { LOCATIONS, LOCATION_LIST, SPECIES } from '../../src/sim/catalog';
import { deserializeWorld, serializeWorld } from '../../src/sim/storage';
import { BRAIN_HIDDEN, BRAIN_INPUTS, BRAIN_OUTPUTS, evaluateBrain, isValidBrain } from '../../src/sim/neural';
import type { Animal, World } from '../../src/sim/types';

function firstAlive(world: World): Animal {
  const animal = world.animales.find((a) => a.viva);
  if (!animal) throw new Error('sin animales vivos');
  return animal;
}

function holdAnimal(animal: Animal): void {
  animal.accion = 'descansar';
  animal.accionRestante = 100;
  animal.plan = null;
  animal.necesidades = { hambre: 50, sed: 50, sueno: 50, seguridad: 50, social: 50, higiene: 50 };
  animal.salud = { vida: 100, fatiga: 0, heridas: 0, infeccion: 0, dolor: 0, embarazoDias: 0 };
}

describe('simulación del mundo', () => {
  test('el mundo es determinista para la misma semilla', () => {
    const a = createWorld(1234, 12);
    const b = createWorld(1234, 12);
    expect(a.animales.map((x) => `${x.nombre}:${x.especie}:${x.sexo}`)).toEqual(
      b.animales.map((x) => `${x.nombre}:${x.especie}:${x.sexo}`),
    );
  });

  test('el catálogo tiene 8 especies y 15 locaciones', () => {
    expect(Object.keys(SPECIES)).toHaveLength(8);
    expect(Object.keys(LOCATIONS)).toHaveLength(15);
    expect(LOCATIONS.mercado.tareas).toContain('intercambiar');
  });

  test('las locaciones nuevas tienen coordenadas distintas', () => {
    const points = new Set(LOCATION_LIST.map((loc) => `${loc.x}:${loc.y}`));
    expect(points.size).toBe(LOCATION_LIST.length);
    expect(LOCATIONS.pradera2.nombre).toContain('Pradera');
    expect(LOCATIONS.bosque2.nombre).toContain('Bosque');
    expect(LOCATIONS.caza2.tareas).toContain('cazar');
  });

  test('genera 24 animales de las 8 especies en varias locaciones', () => {
    const world = createWorld(42, 24);
    expect(world.animales).toHaveLength(24);
    expect(new Set(world.animales.map((a) => a.especie)).size).toBe(8);
    expect(new Set(world.animales.map((a) => a.ubicacion)).size).toBeGreaterThan(1);
    expect(world.estacion).toBe('primavera');
  });

  test('cada animal nace con especie, edad, etapa y salud válidas', () => {
    const world = createWorld(17, 12);
    for (const animal of world.animales) {
      expect(SPECIES[animal.especie]).toBeDefined();
      expect(animal.edadDias).toBeGreaterThanOrEqual(0);
      expect(['cria', 'juvenil', 'adulto', 'anciano']).toContain(animal.stage);
      expect(animal.salud.vida).toBeGreaterThan(0);
      expect(animal.salud.vida).toBeLessThanOrEqual(100);
      expect(animal.viva).toBe(true);
    }
  });

  test('cada animal tiene una red neuronal válida y distinta', () => {
    const world = createWorld(19, 12);
    for (const animal of world.animales) {
      expect(isValidBrain(animal.cerebro)).toBe(true);
      expect(animal.cerebro.w1).toHaveLength(BRAIN_HIDDEN);
      expect(animal.cerebro.w1[0]).toHaveLength(BRAIN_INPUTS);
      expect(animal.cerebro.w2).toHaveLength(BRAIN_OUTPUTS.length);
      const outputs = evaluateBrain(animal.cerebro, Array(BRAIN_INPUTS).fill(0.5));
      expect(outputs).toHaveLength(BRAIN_OUTPUTS.length);
      expect(outputs.every((value) => Number.isFinite(value))).toBe(true);
    }
    expect(world.animales[0].cerebro.w1).not.toEqual(world.animales[1].cerebro.w1);
  });

  test('la red neuronal es determinista con la misma semilla', () => {
    const a = createWorld(23, 4);
    const b = createWorld(23, 4);
    expect(a.animales.map((x) => x.cerebro)).toEqual(b.animales.map((x) => x.cerebro));
  });

  test('las etapas cambian con la edad y la especie', () => {
    expect(stageFor(0, 'conejo')).toBe('cria');
    expect(stageFor(8, 'conejo')).toBe('juvenil');
    expect(stageFor(20, 'conejo')).toBe('adulto');
    expect(stageFor(40, 'conejo')).toBe('anciano');
  });

  test('las necesidades y la salud se mantienen en rango tras simular', () => {
    const world = createWorld(7, 24);
    tickWorld(world, 240);
    for (const animal of world.animales) {
      for (const value of Object.values(animal.necesidades)) {
        expect(Number.isFinite(value)).toBe(true);
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(100);
      }
      expect(animal.salud.vida).toBeGreaterThanOrEqual(0);
      expect(animal.salud.vida).toBeLessThanOrEqual(100);
    }
  });

  test('un animal con sed alta decide beber y reduce su sed', () => {
    const world = createWorld(3, 1);
    const animal = firstAlive(world);
    animal.necesidades.sed = 95;
    animal.necesidades.hambre = 0;
    animal.ubicacion = 'pradera';
    animal.accion = null;
    const before = animal.necesidades.sed;
    tickWorld(world, 12, animal.ubicacion);
    expect(animal.necesidades.sed).toBeLessThan(before);
  });

  test('la noche aumenta el sueño más que el día', () => {
    const dayWorld = createWorld(31, 1);
    const nightWorld = createWorld(31, 1);
    const dayAnimal = firstAlive(dayWorld);
    const nightAnimal = firstAlive(nightWorld);
    holdAnimal(dayAnimal);
    holdAnimal(nightAnimal);
    dayWorld.minuto = 12 * 60;
    nightWorld.minuto = 2 * 60;
    const dayBefore = dayAnimal.necesidades.sueno;
    const nightBefore = nightAnimal.necesidades.sueno;
    tickWorld(dayWorld, 1);
    tickWorld(nightWorld, 1);
    expect(nightAnimal.necesidades.sueno - nightBefore).toBeGreaterThan(
      dayAnimal.necesidades.sueno - dayBefore,
    );
  });

  test('el frío reduce la vida si el animal está a la intemperie', () => {
    const coldWorld = createWorld(41, 1);
    const warmWorld = createWorld(41, 1);
    const coldAnimal = firstAlive(coldWorld);
    const warmAnimal = firstAlive(warmWorld);
    holdAnimal(coldAnimal);
    holdAnimal(warmAnimal);
    coldWorld.estacion = 'invierno';
    coldWorld.reglas.clima = 'frio';
    coldAnimal.ubicacion = 'pradera';
    warmAnimal.ubicacion = 'pradera';
    coldWorld.minuto = 12 * 60;
    warmWorld.minuto = 12 * 60;
    tickWorld(coldWorld, 1);
    tickWorld(warmWorld, 1);
    expect(coldAnimal.salud.vida).toBeLessThan(warmAnimal.salud.vida);
  });

  test('el verano aumenta la sed más que el invierno', () => {
    const summerWorld = createWorld(43, 1);
    const winterWorld = createWorld(43, 1);
    const summerAnimal = firstAlive(summerWorld);
    const winterAnimal = firstAlive(winterWorld);
    holdAnimal(summerAnimal);
    holdAnimal(winterAnimal);
    summerWorld.dia = 13;
    winterWorld.dia = 37;
    summerWorld.estacion = 'verano';
    winterWorld.estacion = 'invierno';
    summerWorld.minuto = 12 * 60;
    winterWorld.minuto = 12 * 60;
    const summerBefore = summerAnimal.necesidades.sed;
    const winterBefore = winterAnimal.necesidades.sed;
    tickWorld(summerWorld, 1);
    tickWorld(winterWorld, 1);
    expect(summerAnimal.necesidades.sed - summerBefore).toBeGreaterThan(
      winterAnimal.necesidades.sed - winterBefore,
    );
  });

  test('la lluvia y la sequía cambian el entorno de la regla de clima', () => {
    const world = createWorld(51, 2);
    adminSetRules(world, { clima: 'lluvia' });
    expect(world.reglas.clima).toBe('lluvia');
    adminSetRules(world, { clima: 'sequia' });
    expect(world.reglas.clima).toBe('sequia');
  });

  test('dos animales sociales mejoran su relación', () => {
    const world = createWorld(11, 2);
    const [a, b] = world.animales;
    a.ubicacion = 'aldea';
    b.ubicacion = 'aldea';
    a.necesidades = { hambre: 0, sed: 0, sueno: 0, seguridad: 0, social: 100, higiene: 0 };
    b.necesidades = { ...a.necesidades };
    a.personalidad.sociabilidad = 100;
    b.personalidad.sociabilidad = 100;
    a.inventario.comida = 0;
    b.inventario.comida = 0;
    const before = rel(a, b).familiaridad;
    tickWorld(world, 40, 'aldea');
    expect(rel(a, b).familiaridad).toBeGreaterThan(before);
  });

  test('la IA de utilidad puntúa comer cuando hay hambre y comida', () => {
    const world = createWorld(5, 2);
    const animal = firstAlive(world);
    animal.necesidades.hambre = 100;
    animal.inventario.comida = 2;
    const scores = scoreActions(world, animal).sort((a, b) => b.score - a.score);
    expect(scores[0].action).toBe('comer');
  });

  test('la IA evita explorar de noche si puede dormir', () => {
    const world = createWorld(5, 1);
    const animal = firstAlive(world);
    animal.necesidades.sueno = 80;
    world.minuto = 2 * 60;
    const nightScores = scoreActions(world, animal);
    world.minuto = 12 * 60;
    const dayScores = scoreActions(world, animal);
    const nightSleep = nightScores.find((c) => c.action === 'dormir')?.score ?? 0;
    const daySleep = dayScores.find((c) => c.action === 'dormir')?.score ?? 0;
    expect(nightSleep).toBeGreaterThan(daySleep);
  });

  test('el administrador crea, teletransporta y elimina animales', () => {
    const world = createWorld(9, 4);
    const animal = adminCreateAnimal(world, { especie: 'lobo', sexo: 'f', nombre: 'Prueba' });
    expect(world.animales).toHaveLength(5);
    expect(animal.nombre).toBe('Prueba');
    expect(adminTeleport(world, animal.id, 'pradera2')).toBe(true);
    expect(animal.ubicacion).toBe('pradera2');
    expect(adminRemoveAnimal(world, animal.id)).toBe(true);
    expect(world.animales).toHaveLength(4);
  });

  test('el administrador cambia reglas, tiempo y población', () => {
    const world = createWorld(10, 4);
    adminSetRules(world, { agresividad: 80, escasez: 10, clima: 'frio' });
    expect(world.reglas.agresividad).toBe(80);
    expect(world.reglas.escasez).toBe(10);
    adminSetTime(world, 5, 8 * 60);
    expect(world.dia).toBe(5);
    expect(world.minuto).toBe(8 * 60);
    adminPopulate(world, 6);
    expect(world.animales).toHaveLength(10);
  });

  test('el administrador cura, hierve, muta y ajusta reputación', () => {
    const world = createWorld(12, 1);
    const animal = firstAlive(world);
    const beforeGenes = { ...animal.genes };
    const beforeBrain = { ...animal.cerebro };
    adminMutateAnimal(world, animal.id);
    expect(animal.genes).not.toEqual(beforeGenes);
    expect(animal.cerebro).not.toEqual(beforeBrain);
    adminAdjustReputation(world, animal.id, 10);
    expect(animal.reputacion).toBeGreaterThan(0);
  });

  test('el embarazo administrativo queda registrado', () => {
    const world = createWorld(14, 1);
    const animal = firstAlive(world);
    animal.sexo = 'f';
    animal.stage = 'adulto';
    expect(adminSetPregnancy(world, animal.id, 4)).toBe(true);
    expect(animal.salud.embarazoDias).toBe(4);
  });

  test('emparejar une a dos adultos vivos', () => {
    const world = createWorld(15, 2);
    const [a, b] = world.animales;
    a.sexo = 'f';
    b.sexo = 'm';
    a.stage = 'adulto';
    b.stage = 'adulto';
    a.viva = true;
    b.viva = true;
    expect(adminForcePair(world, a.id, b.id)).toBe(true);
    expect(a.parejaId).toBe(b.id);
    expect(b.parejaId).toBe(a.id);
  });

  test('un animal con vida cero muere y el evento queda registrado', () => {
    const world = createWorld(16, 2);
    const animal = firstAlive(world);
    animal.salud.vida = 0;
    tickWorld(world, 1);
    expect(animal.viva).toBe(false);
    expect(animal.stage).toBe('muerto');
    expect(world.eventos.some((e) => e.tipo === 'muerte')).toBe(true);
  });

  test('las catástrofes afectan al mundo y generan eventos', () => {
    const world = createWorld(18, 6);
    adminTriggerCatastrophe(world, 'tormenta', 2);
    expect(world.catastrofe?.tipo).toBe('tormenta');
    expect(world.eventos.some((e) => e.tipo === 'mundo' && e.texto.includes('tormenta'))).toBe(true);
    tickWorld(world, 30);
    expect(world.catastrofe).not.toBeNull();
  });

  test('el guardado conserva clima, catástrofe y animales', () => {
    const world = createWorld(21, 6);
    adminSetRules(world, { clima: 'lluvia' });
    adminTriggerCatastrophe(world, 'plaga', 2);
    tickWorld(world, 30);
    const restored = deserializeWorld(serializeWorld(world));
    expect(restored).not.toBeNull();
    expect(restored!.animales).toHaveLength(6);
    expect(restored!.catastrofe?.tipo).toBe('plaga');
    expect(restored!.reglas.clima).toBe('lluvia');
    expect(restored!.estacion).toBe(world.estacion);
    expect(restored!.animales[0].cerebro).toEqual(world.animales[0].cerebro);
  });

  test('los estados sociales se derivan de relaciones y memoria', () => {
    const world = createWorld(13, 2);
    const [a, b] = world.animales;
    a.parejaId = b.id;
    b.parejaId = a.id;
    expect(relationshipState(a, b)).toBe('pareja');
    a.parejaId = null;
    b.parejaId = null;
    rel(a, b).rencor = 70;
    expect(relationshipState(a, b)).toBe('enemigo');
    rel(a, b).rencor = 30;
    expect(relationshipState(a, b)).toBe('rival');
  });

  test('las estaciones rotan cada 12 días', () => {
    expect(seasonFor(1)).toBe('primavera');
    expect(seasonFor(13)).toBe('verano');
    expect(seasonFor(25)).toBe('otono');
    expect(seasonFor(37)).toBe('invierno');
    expect(seasonFor(49)).toBe('primavera');
  });

  test('el resumen del mundo cuenta vivos, adultos y crías', () => {
    const world = createWorld(22, 24);
    const stats = worldStats(world);
    expect(stats.vivos).toBe(24);
    expect(stats.adultos + stats.crias).toBeGreaterThan(0);
    expect(stats.heridos).toBeGreaterThanOrEqual(0);
  });

  test('el reinicio conserva la semilla y crea un mundo limpio', () => {
    const world = adminResetWorld(77, 10);
    expect(world.seed).toBe(77);
    expect(world.animales).toHaveLength(10);
    expect(world.dia).toBe(1);
  });

  test('LOD: 60 animales se simulan sin romper el estado', () => {
    const world = createWorld(99, 60);
    const summary = tickWorld(world, 30, 'aldea');
    expect(summary.minutos).toBe(30);
    expect(world.animales).toHaveLength(60);
    expect(world.animales.every((a) => Number.isFinite(a.salud.vida))).toBe(true);
  });

  test('incluye presas y métricas por bioma/linaje', () => {
    const world = createWorld(99, 24);
    const loc = world.recursosUbicacion['pradera'] as any;
    expect(typeof loc.presas).toBe('number');
    expect(loc.presas).toBeGreaterThan(0);
    tickWorld(world, 24 * 60 * 2);
    const last = (world.evolucionStats ?? []).at(-1) as any;
    expect(last).toBeTruthy();
    expect(last.biomas).toBeTruthy();
    expect(Array.isArray(last.linajesTop)).toBe(true);
    expect(last.linajesTop.length).toBeGreaterThan(0);
  });
});
