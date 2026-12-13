# Pruebas

## Comandos

```bash
npm test               # vitest run (50 pruebas)
npm run test:watch     # modo watch
npm run test:coverage  # pruebas + cobertura (umbral global)
npm run build          # tsc -b && vite build
npm run lint           # oxlint
```

## Estructura

- `tests/sim/world.test.ts` — simulación: necesidades, salud, acciones,
  genética, herencia, catástrofes, LOD y administración (30 pruebas).
- `tests/sim/contracts.test.ts` — contratos `Snapshot`/`Intent`, percepción 3D y
  navmesh (9 pruebas).
- `tests/ui/animal-models.test.ts` — catálogo visual, manifiesto, carga de los
  ocho GLB, materiales por animal, animación y LOD (11 pruebas).
- `tests/fixtures/` — partidas reales antiguas.

El entorno de Vitest es Node. La escena 3D completa no se monta en las pruebas:
se prueban sus módulos (cargador, fábrica, animador, LOD y materiales) y la
escena se revisa en el navegador.

## Cobertura

La cobertura se mide sobre `src/**` y excluye `src/main.tsx`, `src/App.tsx` y
`src/ui/**`, porque la UI depende del navegador.

Umbrales vigentes en `vitest.config.ts`:

- líneas ≥ 65 %
- statements ≥ 65 %
- funciones ≥ 55 %
- ramas ≥ 60 %

Estado actual de v1.3.0: `npm test` pasa con 50 pruebas en 3 archivos.
`npm run lint` da 0 errores y 0 avisos. `npm run build` termina correcto.

## Modelos 3D

Las pruebas de `tests/ui/animal-models.test.ts` comprueban:

- las ocho especies tienen configuración visual;
- el manifiesto declara las ocho especies;
- los ocho GLB se parsean con `GLTFLoader` y traen `idle`, `walk`, `run` y
  `sleep`;
- el tinte de un animal no altera a otro de la misma especie;
- la tabla de acción simulada a animación;
- los umbrales de LOD y su visibilidad;
- la vista de animal conserva el anillo de selección y la escala por etapa.

## Revisión en navegador

Se usa Firefox headless con geckodriver. En v1.3.0 se comprobó:

- los ocho GLB se descargan una sola vez (entre 100 y 131 KB cada uno);
- la escena usa el GLB en todos los animales de la especie;
- el reparto por LOD cambia con la distancia;
- no aparecen errores de consola.

La medición de FPS es por software y no representa un navegador normal.

## Notas

- El linter oficial es oxlint.
- No hay Chrome en el entorno de desarrollo.
