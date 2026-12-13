import { describe, it, expect } from 'vitest';
import { BIOMES, biomeForLocation } from '../../src/sim/biomes';

describe('biomes', () => {
  it('define seis biomas', () => {
    expect(Object.keys(BIOMES).length).toBe(6);
  });
  it('asigna un bioma a cada ubicación conocida', () => {
    const b = biomeForLocation('bosque');
    expect(b.id).toBe('bosque-templado');
  });
  it('devuelve pradera por defecto', () => {
    const b = biomeForLocation('aldea' as any);
    expect(b.id).toBe('pradera');
  });
});