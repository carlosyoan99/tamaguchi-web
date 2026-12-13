import { describe, expect, test } from 'vitest';
import { createWorld, remember } from '../../src/sim/world';
import { buildPublicState, buildSnapshot, type Command } from '../../src/sim/contracts';
import { perceive } from '../../src/sim/perception';
import { findRoute3D } from '../../src/sim/navmesh';

describe('contratos 3D', () => {
  test('el snapshot incluye posición, locomoción y 15 locaciones', () => {
    const world = createWorld(3, 12);
    const snapshot = buildSnapshot(world, [world.animales[0].id], world.animales[0].id);
    expect(snapshot.entities).toHaveLength(12);
    expect(snapshot.entities[0].pos).toHaveLength(3);
    expect(snapshot.entities[0].vel).toHaveLength(3);
    expect(snapshot.entities[0].locomotion).toBeDefined();
    expect(snapshot.entities[0].visible).toBe(true);
    expect(snapshot.locations).toHaveLength(15);
    expect(snapshot.followId).toBe(world.animales[0].id);
  });

  test('el estado público no expone la red ni la memoria', () => {
    const world = createWorld(5, 8);
    const state = buildPublicState(world, world.animales[0].id);
    expect(state.animals).toHaveLength(8);
    expect(state.animals[0].pos).toHaveLength(3);
    expect(state.selectedId).toBe(world.animales[0].id);
    expect(state.stats.alive).toBe(8);
    expect('cerebro' in state.animals[0]).toBe(false);
    expect('memoria' in state.animals[0]).toBe(false);
  });

  test('los comandos son tipos cerrados', () => {
    const commands: Command[] = [
      { type: 'pause', paused: true },
      { type: 'speed', speed: 10 },
      { type: 'heal', id: 'a1' },
      { type: 'teleport', id: 'a1', locationId: 'rio' },
      { type: 'spawn', species: 'lobo', targetPos3D: [1, 2, 3] },
    ];
    expect(commands).toHaveLength(5);
  });
});

describe('percepción 3D', () => {
  test('un animal ve a otro en la misma locación', () => {
    const world = createWorld(11, 6);
    world.animales[1].ubicacion = world.animales[0].ubicacion;
    expect(perceive(world.animales[0], world.animales[1]).visible).toBe(true);
  });

  test('la distancia y la cueva bloquean la vista', () => {
    const world = createWorld(12, 6);
    const observer = world.animales[0];
    const target = world.animales[1];
    observer.ubicacion = 'cueva';
    target.ubicacion = 'mercado';
    const perception = perceive(observer, target);
    expect(perception.visible).toBe(false);
    expect(perception.distancia).toBeGreaterThan(0);
  });

  test('la memoria guarda una posición 3D', () => {
    const world = createWorld(13, 4);
    const animal = world.animales[0];
    remember(animal, world, { tipo: 'test', texto: 'recuerdo', impacto: 0 });
    expect(animal.memoria.at(-1)?.posicion).toHaveLength(3);
  });
});

describe('navmesh 3D', () => {
  test('encuentra ruta y respeta origen y destino', () => {
    const route = findRoute3D('pradera', 'mercado', 'lobo');
    expect(route[0]).toBe('pradera');
    expect(route.at(-1)).toBe('mercado');
    expect(route.length).toBeGreaterThan(1);
  });

  test('el búho vuela directo', () => {
    expect(findRoute3D('pradera', 'mercado', 'buho')).toEqual(['pradera', 'mercado']);
  });

  test('sin viaje devuelve la misma locación', () => {
    expect(findRoute3D('rio', 'rio', 'castor')).toEqual(['rio']);
  });
});
