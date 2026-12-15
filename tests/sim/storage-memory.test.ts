import { describe, expect, test } from 'vitest';
import { loadWorld, saveWorld } from '../../src/sim/storage';
import { createWorld } from '../../src/sim/world';

describe('storage memoria episodica', () => {
  test('sanea memoria y conserva campos episodicos válidos', () => {
    const world = createWorld(7, 1);
    const a = world.animales[0];
    a.memoria = [
      { dia: 1, tipo: 'comida_lugar', texto: 'Encontró comida en pradera.', impacto: 2, ubicacion: 'pradera', donde: 'pradera', resultado: 'exito', que: 'comer', minuto: 10 } as any,
      { bad: true } as any,
    ];
    saveWorld(world);
    const loaded = loadWorld();
    expect(loaded).toBeTruthy();
    const m = loaded!.animales[0].memoria[0] as any;
    expect(m.tipo).toBe('comida_lugar');
    expect(m.ubicacion).toBe('pradera');
    expect(m.resultado).toBe('exito');
    expect(m.que).toBe('comer');
  });
});
