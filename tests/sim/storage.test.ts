import { describe, expect, it } from 'vitest';
import { createWorld } from '../../src/sim/world';
import { deserializeWorld, serializeWorld } from '../../src/sim/storage';

describe('storage deserialize hardening', () => {
  it('sanea datos corruptos y mantiene un mundo válido', () => {
    const world = createWorld(123, 4);
    const raw = JSON.parse(serializeWorld(world));

    raw.version = 2;
    raw.velocidad = 999;
    raw.minuto = -20;
    raw.dia = 0;
    raw.reglas = { agresividad: 999, escasez: -5, natalidad: 'x', clima: 'marciano', evolucion: 'si' };
    raw.recursosUbicacion = {
      pradera: { comida: -5, materiales: 999999, medicina: 'bad' },
      inventada: { comida: 10, materiales: 10, medicina: 10 },
    };
    raw.eventos = [{ tipo: 'ok', dia: -1, minuto: 9999, texto: 'hola' }, null, 123];
    raw.animales[0].ubicacion = 'lugar-falso';
    raw.animales[0].relaciones = { a: 999, b: 'x' };
    raw.animales[0].plan = { accion: 'volar', objetivoId: 5, ruta: ['pradera', 'inexistente', 'rio'] };
    raw.animales[0].memoriaTrabajo = { foco: 'volar', objetivoId: 7, ubicacionObjetivo: 'marte', amenaza: 9, recurso: -1, nota: 'x'.repeat(200), hastaMinuto: -5 };
    raw.animales[0].accion = 'accion-falsa';
    raw.animales[1] = { ...raw.animales[0], id: raw.animales[0].id }; // duplicado

    const migrated = deserializeWorld(JSON.stringify(raw));
    expect(migrated).not.toBeNull();
    expect(migrated!.velocidad).toBe(1);
    expect(migrated!.minuto).toBe(0);
    expect(migrated!.dia).toBe(1);
    expect(migrated!.reglas.agresividad).toBe(100);
    expect(migrated!.reglas.escasez).toBe(0);
    expect(migrated!.reglas.clima).toBe('templado');
    expect(migrated!.reglas.evolucion).toBe(true);
    expect(migrated!.recursosUbicacion.pradera.comida).toBe(0);
    expect(migrated!.recursosUbicacion.pradera.materiales).toBe(9999);
    expect((migrated!.recursosUbicacion as any).inventada).toBeUndefined();
    expect(migrated!.eventos.length).toBe(1);
    expect(migrated!.animales.length).toBe(3); // duplicado descartado
    expect(migrated!.animales[0].ubicacion).toBe('pradera');
    expect(migrated!.animales[0].relaciones.a).toBe(100);
    expect(migrated!.animales[0].relaciones.b).toBeUndefined();
    expect(migrated!.animales[0].plan?.accion).toBe('explorar');
    expect(migrated!.animales[0].plan?.ruta).toEqual(['pradera', 'rio']);
    expect(migrated!.animales[0].memoriaTrabajo?.foco).toBeNull();
    expect(migrated!.animales[0].memoriaTrabajo?.objetivoId).toBeNull();
    expect(migrated!.animales[0].memoriaTrabajo?.ubicacionObjetivo).toBeNull();
    expect(migrated!.animales[0].memoriaTrabajo?.amenaza).toBe(1);
    expect(migrated!.animales[0].memoriaTrabajo?.recurso).toBe(0);
    expect(migrated!.animales[0].memoriaTrabajo?.nota.length).toBe(80);
    expect(migrated!.animales[0].memoriaTrabajo?.hastaMinuto).toBe(0);
    expect(migrated!.animales[0].accion).toBeNull();
  });

  it('rechaza payload inválido', () => {
    expect(deserializeWorld('{"version":2,"animales":[]}')).toBeNull();
    expect(deserializeWorld('not json')).toBeNull();
  });
});
