# Tamaguchi Mundo

Simulación local de animales en 3D. No hay backend, LLM ni telemetría. Tú eres
administrador y observador: los animales deciden solos con IA de utilidad.

Estado actual: **v1.5.3** (línea Mundo 3D).

## Qué incluye

- 100 animales iniciales (configurable), 8 especies y 15 locaciones.
- IA de utilidad + red neuronal + aprendizaje (feedback/TD), decisiones explicables.
- Memoria episódica (qué/dónde/resultado), planificación por objetivos y replanificación ante fallos/emergencias.
- Recursos dinámicos por zona: comida, agua, vegetación, materiales y medicina (regeneran y se agotan).
- Adaptación por clima/bioma/rasgos, herencia visible (genes/fenotipo/cerebro) y evolución con métricas.
- Señales locales de comida/peligro y aprendizaje por observación social.
- Contratos tipados `Snapshot`, `Intent`, `PublicState` y `Command`.
- Percepción 3D con vista, oído y olfato. La vista usa línea de visión.
- Navmesh 3D con coste por pendiente, agua, vuelo y saltos.
- Pathfinding entre locaciones y planes de varios pasos.
- Rumores, reputación local y Riesgos por locación.
- Clima, estaciones, día/noche y catástrofes que cambian el mundo.
- Hacinamiento reducido con zonas duplicadas y reparto de animales.
- Vista 3D con Three.js, cámaras órbita, seguimiento, libre y cine, y terreno con altura.
- La cámara libre usa WASD, Q/E para subir o bajar y arrastre para mirar.
- La cámara no atraviesa el terreno.
- Ocho modelos GLB propios, uno por especie; el modelo procedural queda como respaldo.
- Animaciones `idle`, `walk`, `run` y `sleep` ligadas a la acción simulada.
- LOD visual de tres niveles por distancia 3D.
- Botón de pantalla completa para la simulación. En modo administrar se ven las llamadas de dibujo, los animales visibles, los que usan GLB y el reparto por LOD.
- Grafo social en canvas con filtro de especie y fuerza mínima.
- Vista 2D de respaldo con las mismas locaciones.
- Tick en Web Worker, LOD y guardado determinista por semilla.
- Inspector con resumen, relaciones, memoria, habilidades, red neuronal, linaje y decisión.
- Lista de animales con estadísticas y acciones por animal o para todos.
- Modos observar/inspeccionar/administrar, atajos, sonido y opciones de accesibilidad.
- Guardado en localStorage y copia en IndexedDB. Sin datos que salgan del equipo.
- CSP local en la compilación: solo recursos del mismo origen.
- Importación/exportación JSON con validación básica de estructura.

## Stack

- Vite 8 + React 19 + TypeScript estricto.
- Zustand 5 para el estado.
- Three.js para la escena 3D y `GLTFLoader` para los modelos.
- Modelos propios en `public/assets/animals/` con su `manifest.json`.
- Web Worker para el tick del mundo.
- Vitest para las pruebas.
- Sin backend, sin LLM y sin telemetría.

## Comandos

```bash
npm install
npm run dev            # servidor de desarrollo
npm test               # pruebas
npm run build          # comprueba tipos y construye
npm run lint           # oxlint
npm run compare:versions                # comparador determinista entre versiones (Fase 5)
npx playwright test --project=firefox   # smoke E2E de la escena 3D (requiere Firefox de Playwright)
```

## Integración continua

- `.github/workflows/tests.yml`: lint, suite Vitest, build y smoke E2E Playwright+Firefox en cada push/PR.
  Si la descarga de Firefox falla en tu equipo, reutiliza un binario local:
  `PLAYWRIGHT_FIREFOX_EXECUTABLE=/ruta/a/firefox npx playwright test --project=firefox`.
- `.github/workflows/heavy.yml`: corrida pesada semanal o manual (Fase 5 multi-semilla,
  evidencia B4/C6 multi-semilla y benchmark). Las pruebas pesadas se omiten en local
  salvo `HEAVY_TESTS=1`; la Fase 5 pesada usa `FASE5_HEAVY=1 FASE5_SEEDS=... FASE5_DAYS=... FASE5_COUNT=...`.
- `.github/workflows/deploy.yml`: publica en GitHub Pages.

## Cómo usarlo

- **Mundo**: observa la simulación, pausa, cambia velocidad y salta de día.
- **Animales**: abre la lista, revisa estadísticas y alimenta o cura a un animal
  o a todos.
- **Inspeccionar**: selecciona un animal en el mapa o en la lista para ver sus
  necesidades, salud, relaciones, memoria, habilidades, linaje y última decisión.
- **Administrar**: crea, cura, hiere, muta, teletransporta, empareja, embaraza,
  elimina, cambia reglas, desata catástrofes y ajusta la población.
- **Clima y hora**: cambia el clima, usa Amanecer/Noche y observa el mapa y la
  escena 3D.
- **Guardar/Exportar/Importar**: conserva la simulación en el navegador o en un
  archivo local.

## Atajos

- `Espacio`: pausar o reanudar.
- `Tab`: cambiar modo de interfaz.
- `M`: cambiar entre vista 3D y 2D.
- `F`: seguir al animal seleccionado.
- `V`: activar la cámara libre.
- `S`: guardar.
- `1`, `2`, `3`: velocidad x1, x10, x60.
- `Esc`: quitar la selección.

## Estructura

```text
src/
├── sim/    tipos, catálogo, mundo, IA, tick, guardado, store y worker
├── ui/     panel del mundo, escena 3D y sonidos
├── App.tsx
└── main.tsx
tests/
└── sim/    pruebas de la simulación actual
docs/       diseño, guías, versiones y changelog
```

## Documentación

- [`docs/README.md`](docs/README.md) — índice de documentación.
- [`docs/CHANGELOG.md`](docs/CHANGELOG.md) — historial de versiones.
- [`docs/versions/1.5.3.md`](docs/versions/1.5.3.md) — notas de la versión actual.
- [`docs/versions/1.6.0.md`](docs/versions/1.6.0.md) — alcance planificado de 1.6.0.
- [`docs/ROADMAP.md`](docs/ROADMAP.md) — roadmap y estado por versión.
