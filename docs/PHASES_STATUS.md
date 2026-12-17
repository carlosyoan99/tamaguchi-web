# Estado de las fases (prompts de docs/prompts)

Revisión del código actual frente a los prompts de las 9 fases. Cada fase se
audita como: Hecha, Parcial o Pendiente.

## Fase 0 — Master
- Estado: Parcial.
- Hecho: React, TypeScript, Three.js, Zustand, Web Worker, GLB, persistencia
  local (localStorage + copia IndexedDB), sin backend.
- Pendiente: Rapier3D, WASM (no necesarios para el alcance actual).

## Fase 1 — Motor de simulación
- Estado: Hecha.
- Hecho: SimulationClock con paso fijo y acumulador (`src/sim/clock.ts`),
  worker, entidades, eventos, SpatialHashGrid (`src/sim/spatial.ts`), tests.
- Pendiente: ninguno crítico para el alcance actual.

## Fase 2 — Inteligencia individual
- Estado: Hecha (verificada).
- Hecho: cerebro 28-32-22 (28 entradas, 32 ocultas, 22 salidas), utilidad híbrida, TD con γ, buffer circular, recompensas, desarrollo.
- Pruebas: world.test.ts, contracts.test.ts.

## Fase 3 — Especies, genética y reproducción
- Estado: Hecha (verificada).
- Hecho: 8 especies data-driven, genoma, reproducción, herencia genética y neuronal, mutación acotada, generaciones.
- Reproducción real: impulso de cortejo por estación/bienestar/vínculo/fertilidad; nacimiento con herencia de genes, fenotipo, linaje y generación verificada en `fase5-regression.test.ts`.
- Pruebas: world.test.ts (nacimientos), migration.test.ts, fase5-regression.test.ts.

## Fase 4 — Ecosistema y biomas
- Estado: Hecha (verificada).
- Hecho: 6 biomas data-driven, recursos por mundo (recursosUbicacion),
  regeneración por bioma en advanceDay, consumo al recolectar, cadena
  alimentaria básica (dieta, caza), población con nacimientos/muertes.
- Pruebas: suite completa en verde (`npm test`), benchmarks y regresiones de bioma.

## Fase 5 — Clima, estaciones y adaptación
- Estado: Hecha (verificada).
- Hecho: 4 estaciones, 9 eventos climáticos, clima regional por ubicación
  (`climateForLocation`), efectos en necesidades (hambre, sed, seguridad, vida),
  adaptación a través de fitness y supervivencia; la reproducción considera clima local.
- Pruebas: suite completa en verde (`npm test`), regresiones de clima/bioma y
  `fase5-regression.test.ts`.
- Comparación entre versiones: `scripts/compare-versions.mjs` (base `c7be225`/v1.5.1 vs árbol actual).

## Fase 6 — Mundo 3D, terreno y modelos
- Estado: Hecha (verificada).
- Hecho: GLB, animaciones, LOD, terreno procedural, biomas en color de
  terreno, cámara, variación visual por fenotipo.
- Pruebas: suite completa en verde (`npm test`), benchmarks y regresiones de bioma.

## Fase 7 — Evolución y selección natural
- Estado: Hecha (verificada).
- Hecho: generaciones, fitness, recombinación, mutación, control experimental
  (regla evolucion on/off).
- Pruebas: suite completa en verde (`npm test`), benchmarks y regresiones de bioma.

## Fase 8 — Rendimiento, estabilidad y laboratorio
- Estado: Parcial (mejorado).
- Hecho: benchmarks 100/200/500/1000 con latencia por tick (media/p95/máx) y
  memoria (heap delta/RSS), comparador determinista entre versiones
  (`scripts/compare-versions.mjs`), determinismo por semilla, persistencia v1→v2,
  laboratorio en UI, reloj cableado al store (SimulationClock), mapa ampliado
  (MAP_SCALE 2.0), streaming vía LOD, E2E Playwright+Firefox en CI y corrida
  pesada multi-semilla en GitHub Actions.
- Pendiente: validar fluidez de animaciones en hardware real y perfilado de 1000
  animales en navegador (el benchmark mide simulación, no render).

## Nota
La ejecución completa de las 9 fases supera una sola sesión. Este documento
registra el estado auditado para continuar por fases.