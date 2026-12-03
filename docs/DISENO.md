# Tamaguchi Web — Diseño y arquitectura (fase 0.1.x)

Estado: **v0.1.1** · Última actualización: 2026-12-03

Este documento describe lo que está construido hoy, no lo que se planea. El plan
de fases hasta 1.0 vive en el documento de ingeniería del proyecto; aquí se
registra la implementación real y sus decisiones.

---

## 1. Qué es

Una mascota virtual para navegador. El jugador cuida a un Blob (comer, beber,
jugar, limpiar, acariciar, dormir) y el Blob **vive solo** entre visitas: la
simulación continúa con la pestaña cerrada y una red neuronal pequeña aprende
hábitos imitando al dueño. El jugador no ve las decisiones de la red; solo ve el
resultado (caja negra), con todas las tripas en un panel de debug oculto.

## 2. Stack

| Capa         | Decisión                                                 |
| ------------ | -------------------------------------------------------- |
| Build        | Vite 8 + React 19 + TypeScript (strict)                  |
| Estado       | Zustand 5, sin middleware `persist` (guardado explícito) |
| Red neuronal | TypeScript puro, sin dependencias                        |
| Persistencia | localStorage con `schemaVersion` y migraciones           |
| Pruebas      | Vitest + fast-check                                      |
| Estilo       | CSS (pixel art llega en v0.2)                            |

## 3. Estructura

```
src/
├── ai/
│   ├── neural-net.ts   # 16-16-12-7, forward, loss, backprop
│   ├── brain.ts        # codificación, política, replay, entrenamiento
│   ├── instinct.ts     # reglas duras previas a la red
│   └── rng.ts          # mulberry32 (todo el azar es reproducible)
├── game/
│   ├── engine.ts       # simulación de 1 minuto por paso
│   ├── state.ts        # fábrica y clonado del Pet
│   ├── stats.ts        # decaimiento, salud, etapas
│   ├── lifecycle.ts    # etapas, muerte, ε por edad
│   ├── mood.ts         # estado de ánimo para el sprite
│   └── time.ts         # tiempo real → minutos simulados
├── actions/
│   ├── owner.ts        # acciones del jugador (puras)
│   └── pet.ts          # acciones autónomas (puras)
├── storage/
│   └── save.ts         # esquema, migraciones y programador de guardado
├── ui/                 # Pet, Stats, Actions, DebugPanel
├── store.ts            # orquestación: reloj, catch-up, guardado
└── types.ts
tests/
├── unit/ property/ sim/ fixtures/
```

Regla de dependencias: `actions` y `game` son puros y no conocen React ni
Zustand; `store.ts` es la única capa que mezcla reloj, persistencia y UI.

## 4. Tiempo

- **1 tick = 1 minuto simulado.**
- Por defecto **1 segundo real = 1 minuto simulado** (1 minuto real ≈ 1 hora de
  la mascota; un día entero ≈ 24 minutos reales).
- El store no asume que el temporizador dispare cada segundo: mide el tiempo
  real desde `lastRealTs` y acumula la fracción sobrante, de modo que una
  pestaña en segundo plano no pierde tiempo.
- Al volver se simula el tiempo transcurrido en bloque, **hasta 72 h simuladas**,
  y se muestra un aviso con lo ocurrido.

## 5. Stats, etapas y muerte

Decaimiento por hora simulada del Blob:

| Stat      | Variación                    | Crítico |
| --------- | ---------------------------- | ------- |
| Hambre    | +4                           | > 85    |
| Sed       | +6                           | > 85    |
| Energía   | −3 (despierto)               | < 10    |
| Higiene   | −2                           | < 20    |
| Felicidad | −1,5                         | —       |
| Salud     | −0,5/h por cada stat crítico | < 10    |

La salud se recupera a +0,3/h si no hay stats críticos. Un anciano decae al
doble; un bebé, un 50 % más rápido.

| Etapa   | Días de la mascota |
| ------- | ------------------ |
| Bebé    | 0–5                |
| Joven   | 5–15               |
| Adulto  | 15–40              |
| Anciano | 40–59              |

**Muerte por negligencia:** 12 h simuladas seguidas con salud < 10.
**Muerte natural:** riesgo diario creciente a partir del día 55; segura a los 60.
Nunca hay muerte silenciosa: el estado se anuncia en la interfaz.

**Protección offline:** durante el catch-up la salud no baja de 12 y la muerte
por negligencia no se dispara; el jugador recibe un aviso al volver y decide.

## 6. Economía

| Acción           | Monedas                                     |
| ---------------- | ------------------------------------------- |
| Alimentar        | +2 (+5 si el hambre previo era > 80 o < 10) |
| Dar agua         | +1 (+5 en emergencia)                       |
| Jugar con el pet | +3                                          |
| Limpiar          | +2                                          |
| Acariciar        | +1                                          |
| Dormir           | 0                                           |

El bonus se calcula sobre el stat **antes** de la acción. Las monedas se acotan
a `[0, 99999]`.

## 7. La red neuronal

### 7.1 Topología

`16 → 16 (ReLU) → 12 (ReLU) → 7 (softmax)`, ≈ 532 pesos, ~0,1 ms por decisión en
un móvil. Implementación propia en `src/ai/neural-net.ts`.

Entradas (todas en `[0, 1]`):

| #     | Entrada                                                |
| ----- | ------------------------------------------------------ |
| 0–5   | hambre, sed, energía, higiene, felicidad, salud (÷100) |
| 6–7   | hora del día codificada como `sin` y `cos`             |
| 8     | edad normalizada (55 días = 1)                         |
| 9–11  | última acción one-hot: comer, jugar, dormir            |
| 12    | otro pet presente (0 hasta v0.5)                       |
| 13–14 | comida y agua disponibles (÷100)                       |
| 15    | juguete disponible                                     |

Salidas: comer, beber, dormir, limpiarse, jugar, deambular, buscar dueño.

### 7.2 Decisión híbrida

1. **Instinto** (`checkInstinct`): energía < 10 → dormir; hambre > 90 → comer (o
   buscar dueño si no hay comida); sed > 90 → beber; salud < 15 → buscar dueño;
   higiene < 15 → limpiarse. Si hay instinto, la red no decide.
2. **Red**: `argmax` de la salida.
3. **Exploración ε-greedy**: ε cae de 0,30 al nacer a 0,05 a los 30 días.

Así la mascota nunca muere por una decisión mala de la red mientras haya
recursos; solo la negligencia real del dueño la mata.

### 7.3 Aprendizaje

Solo _behavior cloning_ en esta fase:

- Cada acción exitosa del dueño se guarda como experiencia `(estado, acción
equivalente del pet)`, con peso 1,0.
- Replay buffer de 500 experiencias, persistido.
- Cada 60 ticks (1 h simulada) se hace SGD con 32 muestras, `lr = 0,01`.
- Los pesos se guardan con la partida y sobreviven a recargas.

La recompensa por acierto/error de las acciones autónomas llega en v0.3.

### 7.4 Debug

`Ctrl+Shift+D` o `?debug=1`. Muestra la última decisión (instinto/red/
exploración), las 7 probabilidades, el vector de estado de 16 entradas, el
tamaño del replay, los entrenamientos acumulados y el total de pesos. No expone
objetos globales: la UI importa `getBrain()` del store.

## 8. Persistencia

Un único guardado automático en `tamaguchi-save` (`schemaVersion: 1`).

- Escritura como máximo cada 10 s reales; forzada tras una acción del dueño, al
  ocultar la pestaña y al cerrarla.
- Migración desde v0.1 (zustand `persist`, red de 14 entradas): se conserva la
  partida y se descartan los pesos incompatibles, con aviso.
- JSON inválido o versión desconocida → partida nueva con aviso; nunca una
  excepción que deje la app inservible.

## 9. Correcciones de la auditoría aplicadas en v0.1.1

| ID   | Corrección                                            | Dónde                            |
| ---- | ----------------------------------------------------- | -------------------------------- |
| F-01 | El tick mide tiempo real y acumula el resto           | `game/time.ts`                   |
| F-02 | Backprop calcula todos los deltas antes de actualizar | `ai/neural-net.ts`               |
| F-03 | Bonus de monedas sobre el stat previo                 | `actions/owner.ts`               |
| F-04 | Entrenamiento cada 60 ticks con contador propio       | `ai/brain.ts`                    |
| F-05 | Solo se imita una acción que tuvo efecto              | `store.ts`                       |
| F-06 | `getBrain()` exportado; el debug no usa `window`      | `store.ts`, `ui/DebugPanel.tsx`  |
| F-07 | Muerte por negligencia a los 720 min con salud < 10   | `game/lifecycle.ts`              |
| F-08 | Anciano 2×, ε función monótona de la edad             | `game/stats.ts`, `lifecycle.ts`  |
| F-09 | `deambular` y `buscar_dueno` tienen efecto            | `actions/pet.ts`                 |
| F-10 | Vector de 16 entradas conforme al diseño              | `ai/brain.ts`                    |
| F-11 | Guardado cada 10 s + eventos, no cada segundo         | `storage/save.ts`                |
| F-12 | Replay persistido (máx. 500)                          | `ai/brain.ts`, `storage/save.ts` |
| F-13 | `schemaVersion` + migración v0 → v1                   | `storage/save.ts`                |
| F-14 | PRNG semillado inyectado en red y simulación          | `ai/rng.ts`                      |
| F-15 | `durmiendo` es estado explícito                       | `types.ts`, `game/mood.ts`       |
| F-16 | El catch-up también entrena cada 60 ticks             | `game/engine.ts`                 |
| E-04 | Protección offline: salud ≥ 12 y aviso al volver      | `game/stats.ts`, `store.ts`      |

Desviaciones conscientes respecto al plan:

- La invariante de supervivencia se ejecuta **54 días** (no 60) para no mezclar
  la muerte natural programada a partir del día 55. Se añadió el instinto de
  higiene, sin el cual la salud acaba cayendo aunque haya comida y agua.
- No se usa ESLint: el scaffold de Vite 8 trae **oxlint**, que es el linter del
  proyecto (`npm run lint`). Prettier se aplica con `npx prettier --write .`.

## 10. Pruebas

```bash
npm test          # 50 pruebas
npm run build     # tsc strict + build de producción
npm run lint      # oxlint
```

| Grupo                            | Qué cubre                                           |
| -------------------------------- | --------------------------------------------------- |
| `tests/unit/neural-net.test.ts`  | Gradient check (error relativo < 1e-5), estabilidad |
| `tests/unit/time.test.ts`        | Reloj real, acumulador de resto                     |
| `tests/unit/economy.test.ts`     | Bonus, acciones sin efecto, pet muerto              |
| `tests/unit/training.test.ts`    | 600 ticks → 10 entrenamientos; 24 h → 24            |
| `tests/unit/lifecycle.test.ts`   | Muerte 719/720, edad, decaimiento 2×, ε             |
| `tests/unit/encoding.test.ts`    | 16 entradas en rango, hora con sin/cos              |
| `tests/unit/pet-actions.test.ts` | `deambular`, `buscar_dueno`, sueño                  |
| `tests/unit/persistence.test.ts` | ≤ 7 escrituras/min, replay, migración real          |
| `tests/unit/store.test.ts`       | La imitación solo ocurre con éxito                  |
| `tests/property/stats.test.ts`   | Invariantes de stats y pesos con fast-check         |
| `tests/sim/survival.test.ts`     | 100 semillas × 54 días + red real                   |

## 11. Siguiente fase (v0.2.0)

Pistas ambientales, diario vago, sprites pixel art y peticiones del pet. Ver el
documento de fases para los criterios de salida.

## 12. v0.2.0 — sistemas clásicos

- `src/game/care.ts`: popó, peso, enfermedad, circadiano, care calls, diario.
- `src/actions/owner.ts`: snacks, reprender, luz, responder llamada.
- `src/actions/pet.ts`: comer +popó, limpiarse -popó.
- `Pet` ampliado con luz, popó, peso, enfermedad, llamadaActiva, careMistakes,
  disciplina, snacksHoy, diario, estadoAnimo.
- Guardado v2 ampliado con los nuevos campos y migración.
