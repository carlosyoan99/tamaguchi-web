# Changelog

Formato basado en Keep a Changelog. Versionado SemVer con pre-releases `0.x.y`.

## [1.5.3] — 2026-12-16
### Añadido
- Comparador determinista de versiones (Fase 5): `scripts/compare-versions.mjs`
  + sonda `scripts/version-probe.test.ts`. Compara una versión base
  (`c7be225`/v1.5.1 por defecto) contra el árbol actual con dos escenarios
  fijos (natural y fertil) y reporta delta de vivos, nacimientos, gestaciones,
  aprendizaje y eventos. Comando: `npm run compare:versions`.
- Benchmark de simulación ampliado: reporta tiempo total, latencia media/p95/máx
  por tick y memoria (`heapUsed` delta / RSS) para 100/200/500/1000 animales.

### Cambiado
- `tests/sim/fase5-regression.test.ts`: el reporte distingue nacimientos reales
  (`Nació ...`) de anuncios de gestación (`espera una cría`).
- Documentación alineada con el Mundo 3D actual: `README.md`/`docs/README.md`
  actualizados a 1.5.3 y cerebro 28-32-22; `docs/ROADMAP.md` incluye 1.4/1.5;
  `docs/PLAN_RECONCILIACION.md` marca como histórico lo que era del producto
  clásico pre-1.0 y apunta al estado vigente.

## [1.5.2] — 2026-12-16

### Añadido/Corregido (cierre auditoría v1.5)
- P3: atribución TD de imitación social (`pendingImitation`), la imitación/seguir líder ahora inicia estado de aprendizaje (TD real), baseline de aprendizaje (`baselineAverageReward`), métrica aprendida vs inicial en evolución.
- P4: clima regional también en `movement.ts` (sequía/agua por ubicación); auditoría sin usos globales fuera del fallback del helper.
- P5: sin recálculo de score en decisión forzada; `findMate` prioriza el mismo lugar (menos ordenamientos globales).
- Reproducción real: impulso de cortejo por estación/bienestar/vínculo/fertilidad; antes el cortejo quedaba sepultado por necesidades básicas y casi no había nacimientos.
- Fase 5: `tests/sim/fase5-regression.test.ts` con corrida corta local (invariantes, gestación natural y nacimiento con herencia/generación) y corrida pesada opt-in (`FASE5_HEAVY=1`) para GitHub Actions.
- CI: `.github/workflows/tests.yml` (lint, Vitest, build y E2E Playwright+Firefox) y `.github/workflows/heavy.yml` (Fase 5 multi-semilla semanal/manual).
- Rendimiento: benchmark 100/200/500/1000 dentro de presupuesto (1000 animales, 60 min simulados: ~86.6 s) y pruebas pesadas B4/C6 separadas con `HEAVY_TESTS=1` (13 pruebas verdes también en local; B4 multi-generación ~482 s).
- Colisiones 3D: `resolveSceneStep` filtra obstáculos cercanos y resuelve con más iteraciones (4 pasadas x 10, salida temprana); la posición de aparición de animales nuevos se resuelve antes del primer frame. El smoke E2E real pasa con 100 animales, 0 penetraciones y 0 fuera de límites, también con WebGL por software.
- E2E Playwright+Firefox: ejecutado localmente con un Firefox de Playwright ya presente (`PLAYWRIGHT_FIREFOX_EXECUTABLE`) y en CI, donde `npx playwright install firefox` es estable. La descarga directa en la laptop falla por ETIMEDOUT. En CI el job fija `ubuntu-24.04` y usa Xvfb + Mesa llvmpipe (`--headed`) porque Firefox headless sin GPU no crea WebGL.

## [1.5.1] — 2026-12-15

### Corregido/Mejorado (v1.5.1, continuación auditoría)
- **P3:** replay determinista de experiencias en el ciclo TD (muestras del buffer de aprendizaje).
- **P5:** eliminado recálculo duplicado de `scoreActions` en decisión (reutiliza puntuaciones); benchmark 100/200/500/1000.
- **P4/P1:** consolidado clima regional (`climateForLocation`) y simulación desacoplada del foco.
- **Pruebas:** `tests/sim/v151.test.ts` (replay + estructura cerebro/learning).

## [1.4.1] — 2026-06-10

Auditoría y endurecimiento.

### Añadido
- Tests específicos para agua/vegetación, replanificación, señales, memoria episódica, observación social y balance inicial.
- UI de zona: Agua y Vegetación.

### Cambiado
- Saneo profundo de memoria episódica en guardados.
- Límite de escaneo en observación social (rendimiento).
- README actualizado con sistemas nuevos.

### Corregido (auditoría Evo2)
- **P3 (aprendizaje):** replay determinista de experiencias (2 muestras del buffer por actualización TD) para reutilizar memoria.
- **P5 (escala):** benchmark v1.5 ampliado a 100/200/500/1000 animales (60 min) con presupuesto.

- **Crítico:** la simulación ya no depende del foco de cámara/selección (eliminado LOD por foco en `tickWorld`; la selección no altera la evolución).
- **Bug herencia fitness:** corregida precedencia `??` en promedio de fitness neuronal padre/madre.
- **Clima regional:** `brainInputsFor` y regeneración de recursos usan clima por ubicación (`climateForLocation`); taiga asignada a `bosque2` y mapeo explícito de biomas.

### Añadido (evidencia de profundidad)
- `tests/sim/scene-realism.test.ts`: colisión 3D con hulls Three.js (`Box3`/`Sphere`) usando layout/constantes reales de escena (900 frames + estabilización, 0 penetraciones).
- C6: prueba determinista de preferencia de imitación aprendida (con líder útil) vs control sin líder en corrida semi-natural.
- B4: prueba multi-semilla/largo plazo (12 semillas x 4 días, frío+escasez) con ventaja agregada por linaje apto a bioma.

- `tests/sim/depth-final-stats.test.ts`: C6 multi-semilla no forzado (líder útil vs control sin líder, adopción/imitación agregada) y B4 10 semillas x 5 días con ventaja agregada de supervivencia/descendencia por linaje apto.
- `tests/e2e/scene.spec.ts` (Playwright + Firefox): smoke E2E DOM/navegador real de `WorldScene3D`; valida sin penetraciones/fuera de límites tras frames reales. Hook debug `window.__tamaScene`.
- `playwright.config.ts` + dependencia `@playwright/test` para E2E Firefox.

### Verificación
- `npm run build` OK.
- `npm test` OK (11 archivos, 82 tests).

## [1.4.0] — 2026-06-10

Supervivencia, adaptación y evolución visible (fases A-C completas funcionales).

### Añadido

- Memoria episódica explícita (qué/dónde/resultado/minuto) con retención por relevancia.
- Recursos dinámicos por zona: agua y vegetación además de comida/materiales/medicina.
- Planificación de supervivencia (agua > comida > refugio/descanso > salud), rutas e interrupción/replanificación.
- Adaptación ambiental por rasgos y clima/bioma (necesidades, reproducción y crías).
- Señales locales de comida/peligro y aprendizaje por observación de individuos exitosos.
- Registro con tendencia evolutiva, causas acumuladas y supervivencia por especie/zona.
- Colisión runtime de animales contra objetos/props y mejor separación.

### Cambiado

- Montañas como telón de fondo rectangular más cercano, fuera del área jugable.
- Saneo/migración de guardados para recursos `agua/vegetacion`.

### Verificación

- `npm run build` OK.
- `npm test` OK (9 archivos, 74 tests).

## [1.3.4] — 2026-12-13

Historial completo, audio real, UI compacta y mejoras de diseño, SEO, seguridad y
accesibilidad.

### Añadido

- Filtros de historial alineados con los tipos reales de eventos, hasta 300 registros.
- Sonidos reales para conejo, lobo, búho, zorro, ciervo y oso; sintetizado para
  castor y mapache; sonido ambiental periódico.
- Navbar compacto con menú "Más" y selects para vista, cámara y velocidad.
- Tokens de diseño y responsive para móvil.
- Skip link y foco visible.
- Meta tags, Open Graph, JSON-LD, robots.txt y sitemap.xml.

### Cambiado

- Panel de opciones lateral con botón de cierre.
- Distribución inicial uniforme y dispersión al saturarse una ubicación.

## [1.3.3] — 2026-12-13

Validación y optimización: 200 animales, determinismo y migración.

### Añadido

- Pruebas de migración, determinismo y 200 animales.
- Evitar amontonamiento en ubicaciones saturadas.

### Cambiado

- Distribución inicial uniforme por ubicación.

## [1.3.2] — 2026-12-13

Fitness normalizado, recombinación por bloques y mutación acotada.

### Añadido

- Fitness normalizado por componentes separados.
- Recombinación por bloques de filas.
- Mutación acotada y generaciones.

## [1.3.1] — 2026-12-13

Cerebro 20-24-22, recompensas y entrenamiento individual.

### Añadido

- Arquitectura 20-24-22 en `src/sim/neural.ts`.
- Migración v1→v2 con copia de seguridad conceptual.
- TD con factor de descuento, buffer circular y pesos configurables.
- `BrainLearningState`, `generacion`, `aprendizaje`.

## [1.3.0] — 2026-12-13

Infraestructura 3D: ocho modelos GLB propios, animaciones básicas, LOD de tres
niveles y pantalla completa.

### Añadido

- Ocho modelos GLB propios, uno por especie.
- Manifiesto de recursos en `public/assets/animals/manifest.json`.
- Cargador GLB con caché, clon por animal y respaldo procedural.
- Materiales propios por animal para salud, embarazo y muerte.
- Animaciones `idle`, `walk`, `run` y `sleep` con transiciones suaves.
- LOD visual de tres niveles por distancia 3D, más selección y seguimiento
  siempre en detalle completo.
- Métricas de modelos GLB y reparto por LOD en modo administrar.
- Botón de pantalla completa para la simulación.
- 11 pruebas nuevas de modelos, materiales, animación y LOD.

### Cambiado

- La escena 3D crea cada animal con una vista propia, fuera de la simulación.
- Las ocho especies usan GLB; el modelo procedural queda como respaldo.
- La selección funciona con mallas GLB.

### Corregido

- La documentación ya no describe una red 16-16-12-7: la red real es 10-8-8.
- `docs/PRUEBAS.md` refleja la suite real.

## [1.2.3] — 2026-12-12

Mundo ampliado, clima visible y menú de mascotas. Se elimina el código clásico.

### Añadido

- 15 locaciones con zonas duplicadas y conexiones nuevas.
- Clima, noche y catástrofes aplicados al mapa 2D y a la escena 3D.
- Lluvia y nieve en 3D.
- Lista de animales con estadísticas y acciones individuales o conjuntas.
- Red neuronal local por animal, con herencia y mutación.
- Pestaña «red» en el inspector con las 8 salidas.
- Control de sonido persistente.
- Cámaras Órbita, Seguir, Libre y Cine; la libre usa WASD, Q/E y arrastre.
- Colisión simple de cámara con el terreno.
- Contratos tipados `Snapshot`, `Intent`, `PublicState` y `Command`.
- Percepción 3D con línea de visión, oído, olfato y memoria con posición.
- Navmesh 3D con pendientes, agua, vuelo y saltos.
- LOD de render por distancia 3D y contador de llamadas de dibujo.
- Grafo social en canvas con filtros para 100+ animales.
- Guardado espejo en IndexedDB y CSP local.
- Aspecto 3D según especie, edad, salud, muerte y embarazo.
- Reparto de animales para reducir el amontonamiento.
- Ajustes de interfaz persistentes.

### Eliminado

- Código y pruebas del Tamaguchi clásico.
- Service workers y cachés antiguas al arrancar.

### Pruebas

- 28 pruebas de simulación, todas correctas.

## [1.2.2] — 2026-12-11

Pathfinding entre locaciones, planes de varios pasos, rumores y reputación local.

### Añadido

- Grafo de locaciones y rutas por BFS.
- Planes de varios pasos para viajar antes de actuar.
- Rumores propagados entre animales de la misma locación.
- Reputación local por animal observado.
- Acción de intercambio en el mercado con almacén central.
- Riesgos por locación: emboscadas, ahogamiento e infección por hacinamiento.
- Mutación administrativa de genes y personalidad.

## [1.2.1] — 2026-12-11

Versión estable intermedia del modo Mundo.

## [1.2.0] — 2026-12-11

Modo Mundo: simulación local de animales con IA de utilidad y usuario
administrador.

### Añadido

- Mundo determinista con 24 animales iniciales, 8 especies y 9 locaciones.
- Necesidades, salud, heridas, infección, fatiga, memoria, reputación y roles.
- Relaciones con afecto, confianza, miedo, atracción, rencor y familiaridad.
- Acciones autónomas: comer, beber, dormir, recolectar, cazar, construir,
  socializar, jugar, cuidar, curar, enseñar, cortejar, pelear, robar y explorar.
- Parejas, embarazo, nacimiento, herencia genética y de personalidad, etapas
  vitales y muerte por edad, heridas, infección o hambre.
- Estaciones, clima, catástrofes (sequía, tormenta, plaga, incendio) y reglas
  globales de agresividad, escasez y natalidad.
- LOD para poblaciones de 100+ animales y botones de población masiva.
- Vista 3D real con Three.js, terreno low-poly, árboles, rocas, chozas, escuela,
  clínica, mercado, animales animados y cámara orbital (arrastrar para girar,
  rueda para acercar). Vista 2D conservada como alternativa.
- Movimiento real con velocidad por especie, giro hacia el destino, patas
  animadas, sombra de contacto y balanceo del cuerpo.
- Interfaz de locación: clic en una locación (2D/3D) muestra descripción, tareas,
  recursos, riesgo y animales presentes; permite traer al animal seleccionado.
- Medidor de FPS y calidad adaptativa: baja la resolución interna si el FPS cae.
- Estados sociales legibles: pareja, familia, amigo, mejor amigo, rival, enemigo,
  mentor y aprendiz.
- Acción de intercambio en el mercado.
- Tick del mundo en un Web Worker: el hilo principal no se bloquea y el Worker
  devuelve el mundo actualizado.
- Guardado unificado en un solo archivo exportable con mascotas, cerebros,
  ajustes y mundo; checksum y compatibilidad con saves antiguos de mascotas.
- Panel de administrador: pausa, velocidades, reloj, crear/eliminar, curar,
  herir, recursos, teletransporte, roles, embarazo, reputación, catástrofes,
  export/import, guardado y reinicio.

### Verificado

- `npm test`: 195 pruebas en 41 archivos.
- `npm run lint`: 0 warnings, 0 errors.
- `npm run build`: correcto.
- Benchmark: 24 animales × 720 min en ~424 ms; 120 animales × 720 min en
  ~4,2 s con LOD.

### Límite conocido

- El render 3D no se verificó visualmente en un navegador en este entorno; el
  build y los tipos sí pasan. La vista 2D queda como respaldo.

## [1.1.0] — 2026-12-11

Autonomía social entre mascotas.

### Añadido

- Interacción autónoma para N mascotas, peso de imitación por vínculo,
  recompensa social y cuidado adulto-cría.
- Toggle de autonomía y límite configurable de mascotas activas.
- Animación de movimiento en el hábitat y 3 pruebas nuevas.

## [1.0.0] — 2026-12-04

Versión estable: mascota virtual con cerebro neuronal local, sin LLM ni backend
obligatorio.

### Añadido

- Cierre de beta: documentación, roadmap y specs alineados con el estado real.
- E2E en Firefox de los flujos críticos.

### Verificado

- `npm test`: 176 pruebas en 38 archivos.
- `npm run lint`: 0 warnings, 0 errors.
- `npm run build`: correcto.

## [0.9.0-beta] — 2026-12-04

Candidata a 1.0: estabilidad, fuzzing de importación y concurrencia de pestañas.

### Añadido

- Coordinación de pestañas con elección de líder y modo solo lectura.
- Fuzzing de importación con fast-check e invariantes del guardado.
- Validación estricta de cerebros importados y normalización de ids duplicados.
- Simulación de balance de rasgos, peleas y perfiles de cuidado.
- Verificación E2E real en Firefox de hábitat, familia, tienda y persistencia.

### Corregido

- `parseSave`/`migrate`/`parseSaveEnvelope` no rompen ante entrada arbitraria.
- Dos pestañas ya no pisan el guardado cada pocos segundos.

### Pruebas

- 176 pruebas verdes en 38 archivos.
- E2E en Firefox sin errores de consola.

## [0.6.2] — 2026-12-04

Cierre de la deuda funcional barata y de la visibilidad de la vida autónoma.

### Añadido

- Comida, snacks y medicina consumibles con validación de muerte, huevo,
  enfermedad e inventario.
- Juguetes que pierden durabilidad al usarse desde la tienda.
- Rasgos con efecto real en hambre, felicidad, energía y exploración.
- Export/import del save completo con sobre versionado, checksum SHA-256
  (fallback FNV-1a) y copia de la partida anterior antes de reemplazarla.
- Hábitat 16×12 con todas las mascotas, zona, posición, vínculo y últimas
  entradas del diario.
- Interacciones autónomas entre mascotas: jugar, pelear por escasez y cuidar,
  ejecutadas también durante catch-up.

### Corregido

- La tienda consume inventario de forma atómica y no gasta items si el efecto
  no aplica.
- La cercanía entre mascotas usa distancia Manhattan en la rejilla.
- Lint de nombres `useItem`/`useShopItem` que disparaban reglas de hooks.

### Pruebas

- 159 pruebas verdes en 35 archivos; cobertura statements 81,65 %, branches
  70,39 %, funciones 89,41 % y líneas 83,4 %.
- Nuevas pruebas de flujos de tienda, familia y persistencia.
- E2E/visual pendiente: el entorno no tiene Chrome y el CDN de Playwright
  devolvió 403.

## [0.6.1] — 2026-12-04

Cierre de reconciliación de v0.4–v0.6: los sistemas dejan de ser módulos
aislados y pasan a participar en la partida.

### Añadido

- Identidad estable `Pet.id`, `activePetId` y cerebros por `PetId`
  (`Record<PetId, Brain>`), sin acoplamiento por índice.
- Esquema de guardado 7 con migración v6 → v7.
- Dexie normalizado con `saves`, `brains`, `replay`, `diary`, `settings` y
  `memorial`, además de copia rotativa `backup`.
- Arranque que hidrata desde Dexie y migra localStorage con verificación previa
  al borrado.
- Modo vacaciones conectado al decaimiento real (30 %).
- Bono pasivo de decoración aplicado en el motor, con techo.
- Evaluación de logros tras tick, catch-up, acciones, compra y adopción, con
  +20 monedas por logro.
- Compra atómica desde el store (`buyShopItem`).
- Acción “Jugar juntas” (+5 de vínculo).
- Requisitos de cría: adultas, vínculo ≥ 60, salud ≥ 70 y recursos ≥ 20.
- Herencia de hasta 10 % del replay con peso 0.3 y ruido gaussiano σ = 0.02.

### Corregido

- El vínculo ya no depende de un índice fijo de mascota.
- La cría no puede ejecutarse con bebés, enfermos, hambrientos o sin vínculo.
- La tienda ya no muta el estado directamente desde la UI.
- El save conserva la mascota activa por id aunque cambie el orden.

### Pruebas

- 143 pruebas verdes; Dexie probado con `fake-indexeddb`.
- Nuevas pruebas de requisitos de cría, herencia de replay, vacaciones y bono
  pasivo.

## [0.6.0] — 2026-12-03

Crianza, herencia de cerebro y rasgos, y árbol genealógico base.

### Añadido

- Herencia configurable del cerebro (0–100 %, por defecto 50 %) con ruido y
  mutación acotada; resultados reproducibles por semilla.
- Rasgos heredables (`jugueton`, `tranquilo`, `gloton`, `curioso`, `valiente`)
  con mutación y construcción de nodos de genealogía.
- Reproducción de dos mascotas vivas con `padres`, `progenitores`, `rasgos` y
  `herencia` en la cría; cerebro hijo independiente.
- Etapa de huevo de 60 minutos simulados antes de eclosionar.
- Árbol genealógico de hasta 3 generaciones (`genealogia`).
- Guardado v6 con migración v5 → v6 y saneamiento de los campos nuevos.
- Pestaña **Familia** para adoptar, cambiar de mascota, ajustar la herencia y
  criar; muestra padres, rasgos y vínculo.
- Pruebas de genética, crianza, especies, social, calendario, decoración,
  memorial, mapa, sonido, Dexie y API pública.

### Corregido

- La cría elige especie de forma determinista a partir de la semilla.
- La proximidad entre mascotas (`otroPetCerca`) se actualiza antes de simular y
  al aplicar acciones del dueño.
- Los minijuegos sincronizan su contador con la colección de mascotas.
- La tienda persiste monedas, inventario y decoración al comprar.
- Las posiciones del mapa se recortan a la rejilla 16×12 al cargar un save.

## [0.5.0] — 2026-12-03

Segunda mascota activa y vínculo entre mascotas.

### Añadido

- Colección de hasta 2 mascotas activas, índice de mascota activa y un cerebro
  independiente por mascota.
- Especie **Gato** por datos, además del perro/Blob original.
- Vínculo compartido en el rango −100…+100, cooperación/competencia e
  interacción de juego conjunto.
- Imitación entre mascotas con peso 0.3.
- Guardado v5 con migración v4 → v5 y compatibilidad con saves de una mascota.
- Pruebas de cerebros aislados, vínculo acotado y proximidad.

## [0.4.0] — 2026-12-03

Tienda, decoración, logros y Dexie.

### Añadido

- Tienda con durabilidad de juguetes y compras atómicas (precios aún en código).
- Decoración con bono pasivo.
- 14 logros declarativos con evaluación positiva/negativa.
- Calendario de cuidado y modo vacaciones.
- Memorial base con entradas y recorte a 20.
- Fundación Dexie + migración localStorage→IndexedDB (espejo) y migración
  v3→v4.
- UI de tienda.

### Cambiado

- Esquema de guardado v3 → v4 con inventario, decoración, logros, vacaciones y
  memorial.

## [0.2.1] — 2026-12-03

Correcciones y completado de la v0.2.0.

### Corregido

- El azar de la enfermedad pasa por el PRNG semillado (reproducibilidad).
- El estado de ánimo refleja la enfermedad.
- `responder_llamada` usa el tope del diario.
- Eliminados emojis del aviso de muerte.
- Snacks se reinician cada día.

### Añadido

- Mendigar cuando hay 3 o más care mistakes.
- Pistas ambientales de popó y enfermedad en modo misterio.
- Pruebas de llamadas de cuidado, diario y popó (92 pruebas en total).

## [0.2.0] — 2026-12-03

Sistemas clásicos de cuidado y pistas ambientales.

### Añadido

- Popó, luz on/off, enfermedad, snacks, peso y disciplina.
- Care mistakes y llamadas de cuidado con ventana de 15 min.
- Rutina circadiana y siestas por tipo.
- Pistas ambientales (plato, popó, llamadas) y diario vago por plantillas.
- Peticiones del pet con icono y `aria-label`.
- 6 estados de ánimo para el sprite (CSS).
- Accesibilidad base: `prefers-reduced-motion`.

### Cambiado

- El instinto ahora cubre popó y enfermedad.
- La simulación aplica cuidado clásico por minuto.

## [0.1.1] — 2026-12-03

Estabilización: correcciones de la auditoría sobre v0.1.0 y base de pruebas.
Además se adelantan el laboratorio del cerebro, el panel «lo que he aprendido»
y el onboarding (C-0.1-01…03).

### Añadido

- PRNG semillado `mulberry32` inyectado en la red y en la simulación; mismo
  seed, misma partida.
- Motor de simulación aislado (`game/engine.ts`) con agente inyectable.
- Persistencia versionada (`schemaVersion: 1`) con migración desde v0.1 y
  guardado programado (10 s + eventos).
- 83 pruebas: unitarias, de propiedades (fast-check), gradient check y
  simulación de 100 semillas × 54 días.
- Documentación de diseño (`docs/DISENO.md`) y este changelog.

### Corregido

- **F-01** La pestaña en segundo plano ya no pierde tiempo: `dt` sale de
  `Date.now()` con acumulador de resto.
- **F-02** Backprop calcula los gradientes con los pesos previos al paso
  (gradient check < 1e-5).
- **F-03** El bonus de emergencia se evalúa sobre el stat previo.
- **F-04** El entrenamiento se dispara con un contador de ticks, no con
  `edadMinutos % 60`.
- **F-05** No se imita una acción del dueño que no tuvo efecto.
- **F-06** El panel de debug importa `getBrain()` y no depende de `window`.
- **F-07** Muerte por negligencia: 720 min con salud < 10 (antes, salud ≤ 0).
- **F-08** Los ancianos decaen al doble y ε depende de la edad.
- **F-09** `deambular` y `buscar_dueno` tienen efectos.
- **F-10** Vector de entrada de 16 valores conforme al diseño; topología
  16-16-12-7.
- **F-11** Se guarda cada 10 s, no en cada `set` (≤ 7 escrituras/minuto).
- **F-12** El replay buffer se persiste (máx. 500).
- **F-13** Migración de guardados: un save v0.1 carga sin excepción.
- **F-14** Todo el azar del juego pasa por el PRNG semillado.
- **F-15** `durmiendo` es un estado explícito, no un umbral de energía.
- **F-16** El catch-up entrena cada 60 ticks (24 h → 24 entrenamientos).
- **E-04** Protección offline: la salud no baja de 12 y la muerte por
  negligencia no ocurre sin reacción del jugador.

### Añadido

- Laboratorio del cerebro: ver/exportar/importar pesos JSON validados, forzar
  acciones, reiniciar cerebro sin borrar la partida, velocidad ×1/×10/×60 y
  comparación A/B.
- Panel «lo que he aprendido»: hábitos (contexto → acción, hits, confianza) y
  métricas (pérdida, entropía, top-1, contadores, latencia, estabilidad).
- Onboarding «¿Números o misterio?» guardado por partida; modo misterio oculta
  barras y muestra pistas.
- Iconos SVG en toda la interfaz (sin emojis).
- Visualización del comedero y el bebedero en modo números.
- Despliegue en GitHub Pages con `base` relativo y workflow.
- Documentación por versión y ADRs 0001–0010.
- Esquema de guardado v2 con `settings.display` y migración v1 → v2.

### Cambiado

- La simulación vive en `game/engine.ts` y las acciones en `actions/`; el store
  solo orquesta.
- El lint del proyecto es oxlint (el scaffold de Vite 8 no incluye ESLint).
- La comida y el agua iniciales suben a 100.
- Alimentar y dar agua ahora rellenan el comedero/bebedero (antes fallaban con
  el plato vacío, lo que hacía que las acciones «no funcionaran»).

## [0.1.0] — 2026-12-03

Primer esqueleto jugable.

### Añadido

- Blob con 6 stats, ciclo de vida y muerte.
- Red neuronal 14-16-12-7 en TypeScript puro, con imitación del dueño.
- Instinto, ε-greedy y modo debug (`Ctrl+Shift+D`).
- Monedas por cuidado, guardado en localStorage y catch-up offline.

## [0.3.1] — 2026-12-03

Auditoría de v0.3.0: iconos PWA 192/512, caché de runtime en el service worker,
ADR 0012 alineado al peso 0.1, versión bump.
