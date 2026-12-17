# Pruebas

## Comandos

```bash
npm test               # Vitest (suite completa, corrida corta de Fase 5 incluida)
npm run test:coverage  # pruebas + cobertura
npm run build          # tipos + build de producción
npm run lint           # oxlint
npx playwright test --project=firefox   # smoke E2E 3D (requiere Firefox de Playwright)
```

## Integración continua

- `.github/workflows/tests.yml`: `npm run lint`, `npm test`, `npm run build` y smoke E2E
  Playwright+Firefox en cada push/PR. El job E2E fija `ubuntu-24.04` (Playwright 1.56
  no soporta `ubuntu-26.04`) e instala Mesa + Xvfb: Firefox se ejecuta con
  `xvfb-run` y `--headed` usando `LIBGL_ALWAYS_SOFTWARE=1` y `PLAYWRIGHT_SOFTWARE_WEBGL=1`,
  porque Firefox headless sin GPU no crea un contexto WebGL.
- `.github/workflows/heavy.yml`: corrida pesada de Fase 5 (multi-semilla, nacimientos,
  generación e invariantes) semanal (lunes 03:00 UTC) o manual con `workflow_dispatch`.
  La laptop local solo ejecuta la versión corta; la pesada se lanza en GitHub:

  ```bash
  FASE5_HEAVY=1 FASE5_SEEDS=501,502,503 FASE5_DAYS=6 FASE5_COUNT=50 \
    npx vitest run tests/sim/fase5-regression.test.ts
  ```
- `.github/workflows/benchmark.yml`: benchmark 100/200/500/1000 + comparador
  determinista entre versiones (manual `workflow_dispatch`). Sube `benchmark.txt`,
  `compare-versions.md` y `compare-versions.json` como artefacto.

- `.github/workflows/deploy.yml`: build y publicación en GitHub Pages.

## Cobertura actual

La suite vive en `tests/sim/` y cubre la simulación y contratos principales:

- `world.test.ts`: reglas base del mundo, necesidades, relaciones, reproducción,
  herencia, catástrofes, LOD/administración y persistencia.
- `phase1-engine.test.ts`: reloj de simulación, contratos y pathfinding/navmesh.
- `biomes.test.ts`: biomas y condiciones del terreno/mundo.
- `contracts.test.ts`: contratos de datos/snapshot.
- `determinism.test.ts`: determinismo por semilla.
- `migration.test.ts`: migración de guardados/cerebros.
- `storage.test.ts` / `storage-memory.test.ts`: saneo/validación de importación y memoria.
- `benchmark.test.ts`: benchmarks de simulación 100/200/500/1000 (tiempo total,
  latencia media/p95/máx por tick y memoria heap delta/RSS).
- `audit-fixes.test.ts`: regresiones de auditoría (foco desacoplado, fitness heredado, taiga).
- `v151.test.ts`: replay TD y estructura de aprendizaje.
- `fase5-regression.test.ts`: cortejo competitivo, gestación natural, nacimiento con
  herencia/fenotipo/linaje/generación e invariantes sin NaN; corrida pesada opt-in.
- `scene-harness.test.ts`, `three-runtime.test.ts`, `scene-realism.test.ts`,
  `collision.test.ts`: colisión/layout 3D con Three.js headless y constantes reales.
- `depth*.test.ts`, `final-depth.test.ts`, `integration-depth.test.ts`,
  `longrun-depth.test.ts`, `depth-final-stats.test.ts`: profundidad de IA,
  adaptación, aprendizaje social, biomas y estabilidad multi-semilla.
- `tests/e2e/scene.spec.ts` (Playwright + Firefox): smoke E2E de escena 3D real en
  navegador; muestrea varios instantes y verifica posiciones dentro de límites y
  0 penetraciones con 100 animales. En CI se instala Firefox; en una laptop con la
  descarga bloqueada se puede reutilizar un binario local:
  `PLAYWRIGHT_FIREFOX_EXECUTABLE=/ruta/a/firefox npx playwright test --project=firefox`.

Estado verificado localmente (2026-12-16): `npm test` pasa con **25 archivos,
116 pruebas OK y 5 pesadas omitidas** (`HEAVY_TESTS=1` las activa) en ~5,8 min.
`npm run build` y `npm run lint` pasan (solo warnings preexistentes de hooks en
`WorldPanel.tsx`). Benchmark: 100/200/500/1000 dentro de presupuesto (1000
animales, 60 min simulados: ~86,6 s; ahora reporta latencia media/p95/máx por
tick y memoria heap delta/RSS). El smoke E2E se ejecutó con Firefox local:
`count: 100`, `maxPenetraciones: 0`, `maxFuera: 0` (3/3 repeticiones con WebGL
por software). La evidencia pesada B4/C6
también se ejecutó en local con `HEAVY_TESTS=1` (13 pruebas en verde; la más
costosa, B4 multi-generación, ~482 s) y se repite semanalmente en GitHub Actions.

## Comparador de versiones (Fase 5)

`scripts/compare-versions.mjs` ejecuta la misma sonda determinista en una versión
base (por defecto `c7be225`, v1.5.1) y en el árbol actual, y reporta métricas
con delta:

```bash
npm run compare:versions
npm run compare:versions -- --base c7be225 --label head --seed 501 --count 24 --days 2
```

La sonda mide dos escenarios fijos: natural (semilla 501, 24 animales, 2 días)
y fertil (semilla 910, 32 animales, 2 días con bienestar inicial). Reporta vivos,
muertes, nacidos, nacimientos reales, anuncios de gestación, gestantes, generación
máxima, actualizaciones de aprendizaje y eventos.

## Notas

- El entorno de Vitest es Node. La escena 3D completa no se monta en pruebas automáticas;
  el smoke real de navegador corre con Playwright+Firefox en CI.
- Los modelos GLB se validan por manifiesto/contratos y por revisión manual en la UI.
- Para cambios de simulación, prioriza pruebas deterministas por semilla.
- `fase5-regression.test.ts` usa `FASE5_HEAVY`, `FASE5_SEEDS`, `FASE5_DAYS` y
  `FASE5_COUNT` para separar la corrida local corta de la pesada de CI. Su reporte
  distingue nacimientos reales de anuncios de gestación.
- Las pruebas B4/C6 multi-semilla más costosas están marcadas con `HEAVY_TESTS=1`;
  en local se omiten y en GitHub las ejecuta `.github/workflows/heavy.yml`.
