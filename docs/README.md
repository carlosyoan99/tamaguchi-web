# Tamaguchi Web — Documentación

Tamaguchi Web es una simulación de animales que corre enteramente en el
navegador. Cada animal tiene su propia red neuronal local (28-32-22, migrada desde
versiones anteriores) que sesga sus decisiones, y elige la acción con IA de utilidad.
Tú observas y administras. No hay backend, no hay LLM, no hay telemetría: todo es local.

## Cómo leer esta documentación

1. [`ROADMAP.md`](./ROADMAP.md) — estado de cada versión y enlaces.
2. [`PLAN_RECONCILIACION.md`](./PLAN_RECONCILIACION.md) — registro histórico de
   la reconciliación clásica hasta 1.0 (las brechas del producto anterior no
   aplican al Mundo 3D actual).
3. [`versions/x.y.z.md`](./versions/) — fuente de verdad de una versión
   (objetivo, alcance, features, pruebas, criterios de salida).
4. [`GUIA_USUARIO.md`](./GUIA_USUARIO.md) y [`GUIA_LABORATORIO.md`](./GUIA_LABORATORIO.md)
   — cómo jugar y cómo usar el panel del cerebro.
5. [`ADR/`](./adr/) — decisiones técnicas y por qué.
6. [`PRUEBAS.md`](./PRUEBAS.md), [`REFERENCIAS.md`](./REFERENCIAS.md),
   [`GLOSARIO.md`](./GLOSARIO.md).

## Estado global

- Versión actual del código: **1.5.3** (simulación de animales con vista 3D
  Three.js, modelos GLB con respaldo procedural, animaciones, LOD de tres niveles,
  cámaras orbital/seguimiento/libre/cine, tick en Web Worker, IA de utilidad,
  15 locaciones, clima regional y noche, menú de mascotas, guardado local en
  localStorage + IndexedDB, cerebro 28-32-22 con migración, aprendizaje TD y social,
  fitness, recombinación, mutación, evolución con métricas, audio, historial de
  300 eventos, modo pantalla completa, CI con E2E Playwright+Firefox, corrida
  pesada multi-semilla en GitHub Actions, comparador determinista entre versiones
  y benchmark con latencia por tick y memoria).
- v0.1.0: esqueleto inicial.
- v0.1.1: correcciones de auditoría, laboratorio, hábitos y onboarding.
- v0.2.x: sistemas clásicos de cuidado, pistas, minijuegos y PWA.
- v0.3.x: recompensa real, minijuegos y avisos locales.
- v0.4.0: tienda, decoración, logros, calendario, memorial y Dexie.
- v0.5.0: segunda mascota, vínculo e imitación entre mascotas.
- v0.6.0: crianza, herencia de cerebro/rasgos y familia.
- v0.6.2: deuda funcional implementada (items, rasgos, export completo, hábitat
  y vida autónoma); E2E verificado posteriormente en 1.5.2.
- v0.9.0-beta: estabilidad, E2E y accesibilidad.
- v1.0.0: versión estable de la mascota.
- v1.1.0: autonomía social para N mascotas, peso de imitación y toggle.
- v1.2.0: modo Mundo (8 especies, 9 locaciones, IA de utilidad, relaciones,
  roles, clima, catástrofes, LOD, vista 3D animada, Worker y administrador).
- v1.2.1: versión estable intermedia.
- v1.2.2: pathfinding entre locaciones, planes de varios pasos, rumores y
  reputación local.
- v1.2.3: mundo de 15 locaciones, clima visible, menú de mascotas y eliminación
  del código clásico.
- v1.3.0: modelos GLB propios con respaldo procedural, animaciones básicas y
  LOD de tres niveles.
- v1.3.1: cerebro 20-24-22, recompensas y entrenamiento.
- v1.3.2: fitness, recombinación y mutación.
- v1.3.3: 200 animales, optimización y validación.
- v1.3.4: historial completo, audio real y UI a pantalla completa.
- v1.4.0: memoria episódica, recursos dinámicos, planificación/replanificación,
  adaptación, señales locales y colisiones 3D.
- v1.4.1: auditoría de profundidad (agua/vegetación, memoria, observación social,
  balance inicial y saneo de storage).
- v1.5.1: consolidación auditoría Evo2 (foco desacoplado, fitness heredado,
  replay TD, clima regional, relaciones dispersas, métricas honestas).
- v1.5.2: cierre auditoría v1.5 (TD social, reproducción real, colisiones en
  zonas densas, benchmark, CI/E2E y evidencia pesada multi-semilla).
- v1.5.3: comparador determinista v1.5.1→actual (Fase 5), benchmark con memoria
  y latencia por tick, y documentación alineada con el Mundo 3D actual.
- v1.6.0: planificada (rendimiento real 3D, ecosistema/presas/migración, memoria
  de trabajo, evaluación aprendida-vs-baseline y limpieza de calidad).
- v0.7.0/v0.8.0: nube/social opt-in, i18n y audio, **posteriores a 1.0**.

## Reglas del proyecto

- Español como fuente de verdad; inglés como espejo a partir de v0.2.0.
- Un archivo por versión; `ROADMAP.md` solo resume y enlaza.
- Una versión solo se cierra cuando las seis condiciones de
  `docs/versions/x.y.z.md` §8 están verdes.
- Sin LLM en ningún punto hasta 1.0.
- La red del código actual es 28-32-22 (`src/sim/neural.ts`), migrada desde
  20-24-22 y 10-8-8 con preservación de pesos. Los documentos que describen
  16-16-12-7 o 10-8-8 son históricos del producto anterior.
