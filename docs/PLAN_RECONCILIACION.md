# Plan de reconciliación — del diseño original a 1.0

Estado: histórico · Fecha: 2026-12-04 · Actualizado: 2026-12-16 (alcance Mundo 3D) · Base: código v0.6.2

> Este plan describe la reconciliación histórica hasta 1.0 de la mascota
> clásica. El producto actual es Tamaguchi Mundo (simulación 3D local-first con
> 8 especies y 15 locaciones). La red 16-16-12-7 y la 10-8-8 de este texto ya no
> existen: el código actual usa 28-32-22 en `src/sim/neural.ts`.
>
> Las brechas marcadas como **Pendiente** pertenecen al diseño clásico previo a
> 1.0, no al Mundo 3D actual: spritesheets, minijuegos, tienda y mascota única
> fueron sustituidos por la escena Three.js/GLB animada y la simulación de
> animales. Se conservan como registro histórico; el estado vigente está en
> [`PHASES_STATUS.md`](./PHASES_STATUS.md), [`PRUEBAS.md`](./PRUEBAS.md) y
> [`versions/1.5.3.md`](./versions/1.5.3.md).

Este documento reconcilia el **diseño de fases hasta 1.0** con lo que realmente
está construido. No sustituye a las specs de versión: fija qué se cierra, qué se
acepta como desviación y qué queda para después de 1.0.

## 1. Veredicto

El proyecto conserva el núcleo del diseño original:

- red local 16-16-12-7 (histórica; actual 28-32-22), sin LLM;
- tiempo acelerado con catch-up;
- instinto + red + ε-greedy;
- persistencia versionada y sin telemetría;
- muerte con avisos y protección offline.

La desviación estaba en **alcance de producto**, no en los principios. Muchos
sistemas de v0.2–v0.6 existían como módulos aislados y no participaban en la
partida. v0.6.1 cerró las brechas críticas de v0.4–v0.6 y v0.6.2 implementó la
deuda funcional barata (items, rasgos, export completo y vida autónoma visible);
las brechas de v0.2 y v0.3 se aceptan total o parcialmente y se listan abajo.

## 2. Cambios de reconciliación aplicados en v0.6.1–v0.6.2

| Área | Antes | Ahora |
| --- | --- | --- |
| Identidad de mascota | `pets: Pet[]` + índice; cerebros por índice | `Pet.id` estable, `activePetId` y `brains: Record<PetId, Brain>` |
| Guardado | localStorage principal; Dexie con solo `saves` | Esquema 7; Dexie con `saves`, `brains`, `replay`, `diary`, `settings`, `memorial` |
| Arranque | Store cargaba solo localStorage | Bootstrap hidrata desde Dexie y migra localStorage con verificación |
| Copia de seguridad | No había | Copia `backup` rotativa en Dexie |
| Vacaciones | Módulo sin efecto en la simulación | Multiplicador real de decaimiento (30 %) |
| Decoración | Bono calculado pero no aplicado | Bono pasivo por minuto, con techo, aplicado en el motor |
| Logros | Evaluador sin llamadas | Evaluación tras tick, catch-up, acciones, compra y adopción; +20 monedas |
| Compra | UI mutaba el store directamente | Acción atómica `buyShopItem` en el store |
| Vínculo | Solo `jugar_con` | Acción “Jugar juntas” (+5) y requisitos de cría |
| Crianza | Dos mascotas vivas | Adultas, vínculo ≥ 60, salud ≥ 70 y recursos ≥ 20 |
| Herencia | Cerebro mezclado; replay vacío | Ruido gaussiano σ = 0.02 y hasta 10 % del replay con peso 0.3 |
| Items | Compra sin consumo real | Comida, snack, medicina y juguetes con efecto y durabilidad atómicos |
| Rasgos | Etiquetas sin mecánica | Modificadores de hambre, felicidad, energía y exploración |
| Partida completa | Solo se exportaba el cerebro | Sobre con checksum, copia previa e importación validada |
| Vida entre mascotas | Solo acciones del dueño | Interacción autónoma en tick/catch-up y hábitat multi-mascota |

## 3. Matriz de brechas

Leyenda histórica: **Cerrada** = cumple el criterio original; **Aceptada** = se
aparta a propósito y queda documentado; **Pendiente** = debía cerrarse antes de
1.0 en el producto clásico; **Histórico** = brecha del producto clásico que no
aplica al Tamaguchi Mundo 3D actual.

### v0.2.0 — Pistas, diario y sprites

| Brecha | Estado | Decisión |
| --- | --- | --- |
| `environment.ts` y eventos `PetEvent` | Aceptada | Las pistas viven en `care.ts` y la escena; no se añade una capa de eventos sin necesidad |
| Diario de 200 entradas y 6 variantes/evento | Aceptada | Límite actual 20 y plantillas fijas; suficiente para caja negra, menor riqueza narrativa |
| Spritesheet 32×32 animado a 60 fps | Histórico | Sustituido en Mundo 3D por modelos GLB con animaciones y respaldo procedural |
| `Scene.tsx`/`Diary.tsx` dedicados | Aceptada | La información está integrada en `Pet`, `Needs` y el diario existente |

### v0.3.0 — Recompensa, minijuegos y PWA

| Brecha | Estado | Decisión |
| --- | --- | --- |
| Tabla de recompensa +0.8 / −0.4 / −0.3 | Aceptada | Se mantiene recompensa binaria con peso 0.1; no hay evidencia de que la tabla mejore el hábito |
| Minijuegos canvas de 45 s y RPS al mejor de 5 | Histórico | No aplica al modo Mundo 3D |
| Tope de 40 monedas/día por minijuegos | Aceptada | Tope de 3 partidas/día |
| `vite-plugin-pwa` | Aceptada | Service worker y manifest manuales; cumplen instalación/offline |
| Export/import de partida con checksum | Cerrada | Save completo con sobre versionado y checksum (v0.6.2) |
| Notificaciones cada 30 min | Aceptada | Throttle actual de 10 min |

### v0.4.0 — Tienda, decoración, logros y Dexie

| Brecha | Estado | Decisión |
| --- | --- | --- |
| Dexie con 6 tablas | Cerrada | Implementado y probado con `fake-indexeddb` |
| Migración localStorage→Dexie verificada | Cerrada | Escritura, verificación y borrado solo si coincide |
| Copia rotativa | Cerrada | Registro `backup` en `saves` |
| Calendario/vacaciones integrados | Cerrada | Multiplicador 0.3 en el motor |
| Decoración aplicada | Cerrada | Bono pasivo con techo |
| Logros evaluados y recompensados | Cerrada | Evaluación centralizada y +20 monedas |
| Tienda en `shop.json` validado | Histórico | La tienda clásica no forma parte de Mundo 3D (código clásico eliminado en 1.2.3) |
| Manuales y durabilidad de juguetes usada en juego | Histórico | Ídem; en Mundo 3D los recursos del mundo se consumen en la simulación |
| Balance por perfiles | Cerrada | `tests/sim/balance.test.ts` (6 pruebas) |

### v0.5.0 — Segunda mascota

| Brecha | Estado | Decisión |
| --- | --- | --- |
| `Record<PetId, Pet>` | Aceptada | Se usa `Pet[]` con `id` + `activePetId`; `brains` sí es `Record<PetId, Brain>` |
| Cerebro por `PetId` | Cerrada | Sin acoplamiento por índice |
| Vínculo y proximidad | Cerrada | `playTogether`, `playWithPets`, `updateProximity` |
| Peleas por escasez | Cerrada | `autonomousSocialMinute` dispara peleas cuando falta comida/agua (v0.6.2) |
| Cuidado mutuo e imitación | Cerrada | Imitación (0.3) y cuidado autónomo entre adulto y bebé |
| Gato por datos | Histórico | Mundo 3D usa 8 especies data-driven con modelos GLB y red neuronal individual |

### v0.6.0 — Crianza y herencia

| Brecha | Estado | Decisión |
| --- | --- | --- |
| Requisitos de cría | Cerrada | Adultas, vínculo, salud y recursos |
| Herencia de replay (10 %, peso 0.3) | Cerrada | Implementada y probada |
| Ruido gaussiano σ = 0.02 | Cerrada | Sustituye al ruido uniforme |
| Rasgos con efecto real | Cerrada | Modifican decaimiento, recompensa y exploración (v0.6.2); el color sigue pendiente |
| Árbol de 3 generaciones | Cerrada | Persistido en `genealogia` |
| Simulación de 5 generaciones | Cubierta en Mundo 3D | Evidencia multi-generación en `depth-final-stats.test.ts` y Fase 5 pesada (`FASE5_HEAVY=1`) |

### Transversal

| Brecha | Estado | Decisión |
| --- | --- | --- |
| E2E con Playwright | Cerrada | Ejecutado en Firefox (Playwright 1.59.0): hábitat, familia, tienda, persistencia |
| Cobertura 90 % en `ai`/`game` y 80 % global | Parcial | La cobertura lógica supera 80 %; la UI queda excluida |
| Accesibilidad AA y revisión móvil | Pendiente | Requiere navegador/dispositivo |
| Build determinista | Pendiente | Falta verificación de reproducibilidad |
| Bloqueo entre pestañas | Cerrada | `BroadcastChannel` con líder por menor tabId y seguidoras en solo lectura |

## 4. Orden de trabajo recomendado

### Etapa A — Cerrar v0.6.1 (hecho)

- Identidad de mascota y cerebros por `PetId`.
- Dexie normalizado, copia rotativa y arranque hidratado.
- Vacaciones, decoración y logros integrados.
- Requisitos de cría y herencia de replay.
- Pruebas de todo lo anterior.

### Etapa B — v0.6.2, deuda funcional barata (hecho)

1. Consumir durabilidad de juguetes y aplicar medicina desde la tienda.
2. Evaluar peleas por escasez y cuidado mutuo.
3. Efectos mínimos de rasgos (hambre/sed, energía, aprendizaje).
4. Export/import del save completo con checksum.
5. Hábitat multi-mascota e interacción autónoma visible.

### Etapa C — v0.9.0-beta, estabilidad

1. E2E de flujos críticos en navegador real.
2. Fuzzing de importación y concurrencia de pestañas.
3. Presupuestos de rendimiento y memoria.
4. Revisión de accesibilidad y balance.

### Etapa D — 1.0.0

1. Congelar alcance.
2. Regresión completa y build reproducible.
3. Documentación de usuario y privacidad.

## 5. Reubicación del roadmap

El diseño original coloca nube/social, más tipos de mascota, i18n y LLM
**después de 1.0**. El roadmap actual tenía v0.7.0 (nube/social) y v0.8.0
(i18n/a11y/audio) antes de 1.0. Para reconciliar:

- **v0.7.0 y v0.8.0 se consideran líneas posteriores a 1.0** o trabajo opt-in
  paralelo; no bloquean el release.
- El camino crítico a 1.0 es: v0.6.2 (hecho) → v0.9.0-beta → 1.0.0.
- La nube sigue siendo opt-in y nunca requisito para jugar.

## 6. Criterios de salida de la reconciliación

- [x] `Pet.id` estable y `activePetId` en el save.
- [x] `brains: Record<PetId, Brain>`.
- [x] Esquema 7 con migración desde v6.
- [x] Dexie con seis tablas y copia rotativa.
- [x] Migración localStorage→Dexie verificada.
- [x] Vacaciones, decoración y logros con efecto real.
- [x] Compra atómica desde el store.
- [x] Cría con requisitos completos.
- [x] Herencia de replay y ruido gaussiano.
- [x] Items consumibles, rasgos con efecto y export/import completo.
- [x] Hábitat multi-mascota e interacción autónoma.
- [x] Pruebas, lint y build verdes.

## 7. Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Dexie y localStorage divergen | Dexie hidrata al arrancar; localStorage es caché |
| Migración borra datos | Se verifica igualdad antes de borrar el origen |
| La cría reemplaza a un progenitor | Límite de 2 activas; la cría ocupa el hueco no activo y queda documentado |
| Logros dan monedas inesperadas | +20 por logro, tope 99 999 y evaluación idempotente |
| Cambio de esquema rompe saves | Migración v6→v7 probada y saneamiento defensivo |
