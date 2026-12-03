# Changelog

Formato basado en Keep a Changelog. Versionado SemVer con pre-releases `0.x.y`.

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

## [0.4.0] — 2026-12-03

Tienda, decoración, logros y Dexie.

### Añadido

- Tienda data-driven con durabilidad de juguetes.
- Decoración con bono pasivo.
- 14 logros declarativos con evaluación positiva/negativa.
- Calendario de cuidado y modo vacaciones.
- Memorial base con entradas.
- Fundación Dexie + migración localStorage→IndexedDB (espejo) y migración v3→v4.
- UI de tienda.

### Cambiado

- Esquema de guardado v3 → v4 con campos de inventario, decoración, logros, vacaciones y memorial.

## [0.3.1] — 2026-12-03

Auditoría de v0.3.0: iconos PWA 192/512, caché de runtime en el service worker,
ADR 0012 alineado al peso 0.1, versión bump.
