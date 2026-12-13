import { describe, expect, test } from 'vitest';
import { SimulationClock, SimulationScheduler } from '../../src/sim/clock';
import { SpatialHashGrid } from '../../src/sim/spatial';
import { createWorld, tickWorld } from '../../src/sim/world';
import { buildPerceptionIndex, countPerceived } from '../../src/sim/perception';

describe('SimulationClock', () => {
  test('acumula tiempo y emite ticks fijos', () => {
    const clock = new SimulationClock({ fixedDtMs: 100, maxCatchUpSteps: 10 });
    expect(clock.consume(0)).toBe(0);
    expect(clock.consume(50)).toBe(0);
    expect(clock.consume(60)).toBe(1);
    expect(clock.tick).toBe(1);
    expect(clock.accumulator).toBe(10);
    expect(clock.consume(190)).toBe(2);
    expect(clock.tick).toBe(3);
  });

  test('limita catch-up para evitar espiral de muerte', () => {
    const clock = new SimulationClock({ fixedDtMs: 100, maxCatchUpSteps: 5 });
    const steps = clock.consume(10_000);
    expect(steps).toBe(5);
    expect(clock.tick).toBe(5);
    expect(clock.accumulator).toBe(0);
  });
});

describe('SimulationScheduler', () => {
  test('ejecuta tareas por intervalo de ticks', () => {
    const scheduler = new SimulationScheduler();
    const ran: string[] = [];
    scheduler.register('a', 2, () => ran.push('a'));
    scheduler.register('b', 3, () => ran.push('b'));
    scheduler.runDue(0);
    scheduler.runDue(1);
    scheduler.runDue(2);
    scheduler.runDue(3);
    expect(ran).toEqual(['a', 'b', 'a', 'b']);
  });
});

describe('SpatialHashGrid', () => {
  test('encuentra vecinos por radio y por locación', () => {
    const grid = new SpatialHashGrid(4);
    grid.insert({ id: 'a', locationId: 'pradera', x: 0, y: 0, z: 0 });
    grid.insert({ id: 'b', locationId: 'pradera', x: 2, y: 0, z: 1 });
    grid.insert({ id: 'c', locationId: 'rio', x: 20, y: 0, z: 20 });

    const near = grid.queryRadius(0, 0, 0, 3).map((i) => i.id).sort();
    expect(near).toEqual(['a', 'b']);
    expect(grid.queryLocation('pradera').map((i) => i.id).sort()).toEqual(['a', 'b']);
    expect(grid.size()).toBe(3);

    grid.remove('b');
    expect(grid.queryRadius(0, 0, 0, 3).map((i) => i.id)).toEqual(['a']);
  });

  test('soporta reconstrucción', () => {
    const grid = new SpatialHashGrid(5);
    grid.rebuild([
      { id: 'x', locationId: 'aldea', x: 1, y: 0, z: 1 },
      { id: 'y', locationId: 'cueva', x: 9, y: 0, z: 9 },
    ]);
    expect(grid.get('x')?.locationId).toBe('aldea');
    expect(grid.queryRadius(1, 0, 1, 1).map((i) => i.id)).toEqual(['x']);
  });
});

describe('integración percepción + índice espacial', () => {
  test('el índice produce el mismo conteo que el escaneo completo', () => {
    const world = createWorld(42, 40);
    const observer = world.animales[0];
    const index = buildPerceptionIndex(world.animales);
    const full = countPerceived(observer, world.animales);
    const indexed = countPerceived(observer, world.animales, index);
    expect(indexed).toEqual(full);
  });

  test('la simulación sigue siendo reproducible con seed fija', () => {
    const a = createWorld(99, 30);
    const b = createWorld(99, 30);
    tickWorld(a, 120);
    tickWorld(b, 120);
    expect(a.dia).toBe(b.dia);
    expect(a.minuto).toBe(b.minuto);
    expect(a.animales.map((x) => [x.id, x.ubicacion, Math.round(x.necesidades.hambre), x.viva])).toEqual(
      b.animales.map((x) => [x.id, x.ubicacion, Math.round(x.necesidades.hambre), x.viva]),
    );
  });
});
