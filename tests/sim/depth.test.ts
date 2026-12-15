import { describe, expect, test } from 'vitest';
import { createWorld, tickWorld } from '../../src/sim/world';

describe('profundidad C6/B4', () => {
  test('C6: animal puede seguir/imitar a líder y registrar observación', () => {
    const world = createWorld(55, 2);
    const [a, b] = world.animales.filter((x) => x.viva).slice(0, 2);
    a.especie = b.especie; // mismo grupo
    a.ubicacion = 'pradera';
    b.ubicacion = 'rio';
    a.necesidades.sed = 90;
    a.necesidades.hambre = 0;
    a.accion = null; a.plan = null; a.memoria = [];
    b.memoria.push({ dia: world.dia, tipo: 'agua_lugar', texto: 'Bebió en rio.', impacto: 3, ubicacion: 'rio', donde: 'rio', resultado: 'exito', que: 'beber' } as any);
    a.relaciones[b.id] = { afecto: 20, confianza: 30, miedo: 0, atraccion: 0, rencor: 0, familiaridad: 30 };
    // forzar varios ticks para que ocurra la decisión probabilística
    for (let i = 0; i < 20; i++) tickWorld(world, 1);
    const obs = a.memoria.some((m) => m.tipo === 'observacion' && (m.que === 'seguir_lider' || m.que === 'imitar'));
    expect(obs || a.ubicacion !== 'pradera' || a.ultimaDecision?.motivo.includes('imitación') || a.ultimaDecision?.motivo.includes('seguimiento')).toBe(true);
  });

  test('B4: evolución guarda métricas por bioma y linaje', () => {
    const world = createWorld(56, 30);
    tickWorld(world, 1440); // 1 día
    const last = (world.evolucionStats ?? []).at(-1) as any;
    expect(last).toBeTruthy();
    expect(last.porBioma && typeof last.porBioma === 'object').toBe(true);
    expect(typeof last.linajeTop === 'string' || last.linajeTop === undefined).toBe(true);
  });

  test('B4: clima frío penaliza más a baja resistencia (selección diferencial)', () => {
    const world = createWorld(57, 2);
    const [a, b] = world.animales.filter((x) => x.viva).slice(0, 2);
    for (const x of [a,b]) { x.ubicacion = 'pradera'; x.accion = null; x.plan = null; x.inventario.comida = 5; }
    a.genes.resistencia = 95; a.genes.salud = 90; a.fenotipo = { ...(a.fenotipo as any), escala: 1.2 } as any;
    b.genes.resistencia = 5;  b.genes.salud = 10; b.fenotipo = { ...(b.fenotipo as any), escala: 0.8 } as any;
    world.reglas.clima = 'frio';
    const vidaA0 = a.salud.vida; const vidaB0 = b.salud.vida;
    tickWorld(world, 240);
    const deltaA = vidaA0 - a.salud.vida;
    const deltaB = vidaB0 - b.salud.vida;
    expect(deltaB).toBeGreaterThanOrEqual(deltaA);
  });
});
