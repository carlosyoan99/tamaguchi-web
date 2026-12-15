# Pruebas

## Comandos

```bash
npm test               # Vitest (suite completa)
npm run test:coverage  # pruebas + cobertura
npm run build          # tipos + build de producción
npm run lint           # oxlint
```

## Cobertura actual

La suite vive en `tests/sim/` y cubre la simulación y contratos principales:

- `world.test.ts`: reglas base del mundo, necesidades, relaciones, reproducción,
  herencia, catástrofes, LOD/administración y persistencia.
- `phase1-engine.test.ts`: reloj de simulación, contratos y pathfinding/navmesh.
- `biomes.test.ts`: biomas y condiciones del terreno/mundo.
- `contracts.test.ts`: contratos de datos/snapshot.
- `determinism.test.ts`: determinismo por semilla.
- `migration.test.ts`: migración de guardados/cerebros.
- `storage.test.ts`: saneo/validación de importación JSON.
- `benchmark.test.ts`: benchmarks de simulación.

Estado verificado localmente (2026-12-14): `npm test` pasa con **74 pruebas en 9 archivos**.
`npm run build` y `npm run lint` pasan.

## Notas

- El entorno de Vitest es Node. La escena 3D completa no se monta en pruebas automáticas.
- Los modelos GLB se validan por manifiesto/contratos y por revisión manual en la UI.
- Para cambios de simulación, prioriza pruebas deterministas por semilla.

- `tests/sim/scene-realism.test.ts`: evidencia de colisión 3D con hulls Three.js (Box3/Sphere) usando layout/constantes reales de escena (0 penetraciones), preferencia de imitación aprendida vs control sin líder, y selección por bioma-linaje (12 semillas x 4 días, ventaja agregada).

- `tests/sim/depth-final-stats.test.ts`: C6 multi-semilla no forzado (líder útil vs control sin líder) y B4 multi-semilla/multi-generación (10 semillas x 5 días) con ventaja agregada de linaje apto a bioma.
- `tests/e2e/scene.spec.ts` (Playwright + Firefox): smoke E2E de escena 3D real en navegador; verifica posiciones dentro de límites y 0 penetraciones tras frames reales.
