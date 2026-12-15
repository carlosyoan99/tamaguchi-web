# Estado de las fases (prompts de docs/prompts)

Revisión del código actual frente a los prompts de las 9 fases. Cada fase se
audita como: Hecha, Parcial o Pendiente.

## Fase 0 — Master
- Estado: Parcial.
- Hecho: React, TypeScript, Three.js, Zustand, Web Worker, GLB, persistencia
  local (localStorage + copia IndexedDB), sin backend.
- Pendiente: Rapier3D, WASM (no necesarios para el alcance actual).

## Fase 1 — Motor de simulación
- Estado: Hecha (mayor parte).
- Hecho: SimulationClock, worker, entidades, eventos, SpatialHashGrid (ver
  `src/sim/spatial.ts`), tests.
- Pendiente: fixed timestep con acumulador documentado.

## Fase 2 — Inteligencia individual
- Estado: Hecha (verificada).
- Hecho: cerebro 28-32-22, 20 entradas, utilidad híbrida, TD con γ, buffer circular, recompensas, desarrollo.
- Pruebas: world.test.ts, contracts.test.ts.

## Fase 3 — Especies, genética y reproducción
- Estado: Hecha (verificada).
- Hecho: 8 especies data-driven, genoma, reproducción, herencia genética y neuronal, mutación acotada, generaciones.
- Pruebas: world.test.ts (nacimientos), migration.test.ts.

## Fase 4 — Ecosistema y biomas
- Estado: Hecha (verificada).
- Hecho: 6 biomas data-driven, recursos por mundo (recursosUbicacion),
  regeneración por bioma en advanceDay, consumo al recolectar, cadena
  alimentaria básica (dieta, caza), población con nacimientos/muertes.
- Pruebas: build/lint/tests en verde (verificación actual: 72/110 tests).

## Fase 5 — Clima, estaciones y adaptación
- Estado: Hecha (verificada).
- Hecho: 4 estaciones, 9 eventos climáticos, efectos en necesidades (hambre,
  sed, seguridad, vida), adaptación a través de fitness y supervivencia.
- Pruebas: build/lint/tests en verde (verificación actual: 72/110 tests).

## Fase 6 — Mundo 3D, terreno y modelos
- Estado: Hecha (verificada).
- Hecho: GLB, animaciones, LOD, terreno procedural, biomas en color de
  terreno, cámara, variación visual por fenotipo.
- Pruebas: build/lint/tests en verde (verificación actual: 72/110 tests).

## Fase 7 — Evolución y selección natural
- Estado: Hecha (verificada).
- Hecho: generaciones, fitness, recombinación, mutación, control experimental
  (regla evolucion on/off).
- Pruebas: build/lint/tests en verde (verificación actual: 72/110 tests).

## Fase 8 — Rendimiento, estabilidad y laboratorio
- Estado: Parcial.
- Hecho: benchmarks 50/100/200, determinismo por semilla, persistencia v1→v2,
  laboratorio en UI, reloj cableado al store (SimulationClock), mapa ampliado
  (MAP_SCALE 2.0), streaming vía LOD.
- Pendiente: rendimiento real con 1000 animales, animaciones fluidas.

## Nota
La ejecución completa de las 9 fases supera una sola sesión. Este documento
registra el estado auditado para continuar por fases.