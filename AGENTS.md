# AGENTS.md

Guía para agentes/IA que trabajen en este repositorio.

## Proyecto

- **Tamaguchi Mundo**: simulación local de animales en 3D (Vite + React + TypeScript).
- Sin backend, sin LLM, sin telemetría, sin llamadas de red en `src/`.
- Estado local-first: el mundo se guarda en `localStorage` y copia en IndexedDB.
- Versión actual del paquete: ver `package.json` (línea Mundo 3D).

## Comandos

```bash
npm install
npm run dev
npm run lint
npm test
npm run build
```

Antes de dar un cambio por listo, ejecutar al menos `npm run lint`, `npm test` y `npm run build`.

## Estructura

- `src/sim/`: lógica de simulación (tipos, mundo, IA, movimiento, percepción, storage, store, worker).
- `src/ui/`: UI React, escena 3D (`WorldScene3D.tsx`) y componentes 3D en `src/ui/3d/`.
- `tests/sim/`: pruebas Vitest de simulación/contratos.
- `public/assets/animals/`: modelos GLB y `manifest.json`.
- `docs/`: roadmap, changelog, versiones y guías.

## Reglas de implementación

- Mantén la simulación **determinista** cuando aplique (semillas/RNG). No introduzcas aleatoriedad no controlada en lógica de mundo.
- No agregues backend, telemetría ni dependencias de red para features del núcleo.
- Cambios en `src/sim/types.ts` o contratos deben reflejarse en almacenamiento/migración (`storage.ts`) y pruebas.
- `storage.ts` debe importar/exportar mundos de forma tolerante: validar y sanear datos externos; no confiar en JSON importado.
- `store.ts` coordina Worker/tick/estado UI; al resetear/importar mundo, mantener coherencia de reloj (`simClock`) y estado pendiente del worker.
- `tick.worker.ts` ejecuta ticks; no metas lógica de UI/DOM ahí.
- Mantén compatibilidad con guardados previos cuando sea posible (migración/saneo).

## UI/3D

- La escena 3D usa Three.js; evita regresiones de rendimiento (LOD, instancing, cargas de modelos).
- `WorldScene3D.tsx` se carga lazy desde `WorldPanel.tsx`; conserva el code-splitting.
- Los modelos GLB tienen fallback procedural; no rompas la carga por manifiesto.

## Pruebas

- Añade/actualiza tests en `tests/sim/` para bugs de simulación, migración o importación.
- Prefiere tests deterministas con semillas.
- Las corridas multi-semilla/multi-día más pesadas se activan con `HEAVY_TESTS=1` y se ejecutan en `.github/workflows/heavy.yml`; no las fuerces en local si la laptop es limitada.
- El smoke E2E real es `npx playwright test --project=firefox` (CI instala Firefox; en local puedes usar `PLAYWRIGHT_FIREFOX_EXECUTABLE`).
- Si cambias conteos/estado de docs, actualiza `README.md`, `docs/PRUEBAS.md` y versión correspondiente.

## Estilo

- TypeScript estricto; sigue patrones existentes.
- Nombres y UI en español (coherente con el proyecto).
- Cambios pequeños y verificables; evita refactors masivos sin cobertura.

## Deploy

- GitHub Pages se despliega con `.github/workflows/deploy.yml` (GitHub Actions).
- `vite.config.ts` usa `base: './'` para compatibilidad con Pages.
