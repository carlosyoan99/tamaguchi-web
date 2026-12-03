import { describe, expect, test } from 'vitest';
import { migrate, SCHEMA_VERSION, createDefaultSave } from '../../src/storage/save';

describe('migración v3 → v4', () => {
  test('un save v3 migra a v4 con campos nuevos', () => {
    const base = createDefaultSave(123);
    const v3 = { ...base, schemaVersion: 3 };
    const { save } = migrate(v3 as any);
    expect(save.schemaVersion).toBe(SCHEMA_VERSION);
    expect(save.schemaVersion).toBe(4);
    expect(Array.isArray(save.inventario)).toBe(true);
    expect(Array.isArray(save.decoracion)).toBe(true);
    expect(Array.isArray(save.logros)).toBe(true);
    expect(Array.isArray(save.memorial)).toBe(true);
    expect(typeof save.vacacionesHasta).toBe('number');
  });

  test('un save v3 conserva monedas y pet', () => {
    const base = createDefaultSave(1);
    const v3 = { ...base, schemaVersion: 3, monedas: 42 };
    const { save } = migrate(v3 as any);
    expect(save.monedas).toBe(42);
    expect(save.pet.nombre).toBe(base.pet.nombre);
  });

  test('import corrupto crea partida nueva', () => {
    const { save, warnings } = migrate({ schemaVersion: 3, pet: 'bad' } as any);
    // migrate v3 path sanitizes pet via sanitizePet? Actually v3 path uses sanitizePet(data.pet) => base pet.
    expect(save.schemaVersion).toBe(4);
    expect(save.pet).toBeDefined();
  });
});
