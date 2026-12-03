# Tamaguchi Web — Spec de documentación y roadmap por versión

Estado: **borrador para aprobación** · Fecha: 2026-12-03 · Versión objetivo: **v0.1.1**
Autor: sesión de diseño (Buffy) · Audiencia: product owner (Carlos)

---

## 1. Resumen de la petición

Investigar juegos similares, tomar el plan de fases hasta 1.0 ya acordado y
producir **documentación completa versión a versión**, con todas las
características que cada versión debe cumplir y **cómo cerrarla dándola por
válida**, además de sugerir características faltantes, mejoras y resolver dudas
antes de cerrar la v0.1.1.

Entrevista realizada en cuatro rondas (12 preguntas). Decisiones registradas en
la sección 4. Esta spec **no implementa nada**: describe qué hay que escribir,
qué falta y qué debe cumplirse para cerrar cada versión.

> Conflicto detectado: el plan original definía v0.1.1 como «cero funciones
> nuevas visibles». La entrevista pidió un **laboratorio del cerebro** en v0.1.1.
> La sección 6.1 lo incorpora como decisión explícita y ofrece la alternativa
> de reetiquetarlo como v0.2.0 si se prefiere conservar la definición original.

---

## 2. Estado actual verificado

| Elemento                     | Estado                                                   |
| ---------------------------- | -------------------------------------------------------- |
| v0.1.0                       | Commit `92f255d`, tag `v0.1.0`                           |
| Correcciones F-01…F-16, E-04 | Implementadas en el árbol de trabajo                     |
| Pruebas                      | 50 pruebas / 11 archivos, todas verdes (~4,3 s)          |
| Build                        | `tsc -b` + Vite OK; 75,34 kB gzip JS, 0,91 kB gzip CSS   |
| Lint                         | oxlint OK (el scaffold no trae ESLint)                   |
| Documentación                | `docs/DISENO.md` y `docs/CHANGELOG.md` (v0.1.0 y v0.1.1) |
| Persistencia                 | `schemaVersion: 1`, migración v0.1, guardado cada 10 s   |
| Simulación                   | 100 semillas × 54 días en ~0,35 s; red 16-16-12-7        |
| Git                          | v0.1.1 **sin commit ni tag todavía**                     |
| Cobertura                    | No configurada (sin proveedor ni umbral)                 |
| Demo pública                 | No existe                                                |
| Laboratorio                  | No existe (solo panel debug)                             |
| Panel «lo que he aprendido»  | No existe (solo debug técnico)                           |
| Onboarding números/misterio  | No existe (stats siempre visibles)                       |
| Ventanas de cuidado (15 min) | No existen (acciones instantáneas)                       |

Evidencia de comandos:

```text
npm test     → 11 archivos, 50 pruebas, 0 fallos
npm run build → dist 75,34 kB gzip JS, 0,91 kB gzip CSS
npm run lint  → sin avisos
git log       → 92f255d (HEAD, tag: v0.1.0)
```

---

## 3. Investigación: qué hacen bien los juegos similares

Fuentes consultadas y lecciones que se incorporan al diseño.

### 3.1 Tamagotchi (Bandai)

- Llamadas de cuidado con **ventana de respuesta de ~15 minutos**; fallar la
  llamada cuenta como _care mistake_. Los errores acortan la vida o cambian la
  evolución; la muerte llega por descuido prolongado (p. ej. 12 h sin comer o
  enfermo) o por vejez. Tras la muerte se empieza un huevo nuevo.
  ([guía P2](https://thaao.net/tama/p2?p=guide),
  [guía Plus](https://curlour.neocities.org/en/tmgc/plus/cuidados))
- Las versiones modernas son **mucho menos exigentes**: algunas casi no mueren,
  otras permiten que la mascota **se marche sola** como final feliz
  ([Paradise, Engadget](https://www.engadget.com/gaming/tamagotchi-paradise-trades-stressful-virtual-pet-parenting-for-nature-and-tranquility-130049511.html),
  [Tamagotchi Pix](https://tamagotchipet.com/dead-tamagotchi)).
- **Conexión y generaciones**: etapas huevo → bebé → niño → adolescente →
  adulto, amistad, disciplina, puntos y _matchmaker_ / árbol de padres
  ([manual oficial](https://tamagotchi-official.com/manual/toy/connection/connection_web_manual_IS_EN.pdf)).
- `tama96` demuestra que **tiempo real ≠ tiempo de juego** se puede resolver
  con «1 día real = 1 año de la mascota», ticks por minuto y plazo de cuidado
  de 15 min ([docs tama96](https://www.tama96.com/docs)).

**Lecciones para Tamaguchi Web**

1. Las llamadas con plazo crean tensión sana y hacen legible el cuidado.
2. La muerte debe ser anunciada y comprensible, nunca sorpresiva.
3. Un final feliz (marcharse) gusta más que la muerte; con muerte permanente
   hay que ofrecer memorial y una nueva mascota sin fricción.
4. Las generaciones y el _matchmaker_ son el gancho de largo plazo.

### 3.2 Creatures (1996) — Norns con red neuronal

- Los Norns usan **percepción sintética, aprendizaje por red neuronal y una
  bioquímica simulada**; los drives (hambre, dolor, aburrimiento) compiten por
  la atención ([Grand et al., AAAI 2000](https://cdn.aaai.org/AAAI/2000/AAAI00-038.pdf),
  [Creature Smarts](https://characters.media.mit.edu/Papers/gdc01.pdf)).
- El aprendizaje ocurre en capas: percepción, comportamiento, mapa del entorno y
  motricidad, no solo «acción A → recompensa R».

**Lecciones**

1. Un cerebro con _drives_ + instinto es más creíble que una red sola.
2. La explicabilidad importa: el jugador debe poder ver **por qué** actúa.
3. Un cerebro pequeño y modular es depurable; uno grande es una caja negra.

### 3.3 Black & White (2001) — la criatura que aprende de ti

- La criatura se moldea **premiando y castigando** (acariciar/abofetear), con
  creencias, deseos e intenciones; el jugador la educa sin controlarla
  directamente ([Eurogamer, 25 aniversario](https://www.eurogamer.net/black-and-white-lionhead-peter-moylneux-retrospective-google-deepmind-gemini-ai)).
- El reto técnico fue **aprender con muy pocos ejemplos**, no con millones;
  por eso el refuerzo tuvo que ser rápido y legible.
- La relación se define con tres preguntas: ¿amigo o enemigo?, ¿competencia?,
  ¿sorpresas no guionizadas? ([Meta Beast Pets](https://developers.meta.com/horizon/blog/developer-perspective-lessons-learned-from-building-a-dragon-friendly-vr-sandbox)).

**Lecciones**

1. El dueño debe poder **enseñar**, no solo cuidar: repetir una acción en un
   contexto es entrenamiento.
2. La desobediencia controlada da personalidad; la obediencia total es aburrida.
3. Con datos escasos, la imitación + instinto es más estable que RL puro.
4. Hace falta un **puente visual** entre lo que el jugador hace y lo que la
   mascota aprende (panel de hábitos).

### 3.4 Diseño de compañeros y retención

- «Sufre pero se recupera»: un ser que sufre crea apego; uno que se recupera
  crea esperanza ([Yu-kai Chou](https://yukaichou.com/advanced-gamification/the-pet-companion-design-in-gamification)).
- La mascota convierte propiedad en **significado** porque «te necesita».
- El exceso de complejidad es el mayor riesgo del género: más sistemas no es
  más diversión.

**Lecciones**

1. El cuidado debe ser corto y frecuente, no una obligación larga.
2. Cada sistema nuevo debe reforzar el vínculo, no añadir burocracia.
3. La caja negra solo funciona si el jugador **intuye** patrones; con público
   técnico, además hay que poder **verificarlos**.

### 3.5 Síntesis para este proyecto

| Riesgo del género            | Decisión en Tamaguchi Web                                    |
| ---------------------------- | ------------------------------------------------------------ |
| Muerte injusta o silenciosa  | Muerte anunciada, memorial y protección offline configurable |
| Caja negra frustrante        | Modo misterio opt-in + laboratorio y panel de hábitos        |
| Demasiados sistemas          | Un cerebro pequeño, una mascota activa (2 desde v0.5)        |
| Aburrimiento por obediencia  | Instinto + red + exploración; desobediencia controlada       |
| Poca retención a largo plazo | Generaciones, genética y árbol genealógico en v0.6           |
| Ansiedad por notificaciones  | Avisos locales limitados, opt-in, sin push hasta v0.7        |

---

## 4. Decisiones de la entrevista

| #    | Tema                 | Decisión                                                                                                                        |
| ---- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| D-01 | Audiencia            | **Público técnico/IA**: quieren ver y entender la red                                                                           |
| D-02 | Consecuencias        | **Muerte permanente + memorial**                                                                                                |
| D-03 | Visibilidad          | **Híbrido configurable**                                                                                                        |
| D-04 | Cierre v0.1.1        | Commit + tag + demo pública + diario/pistas… (aclarado)                                                                         |
| D-05 | Aprendizaje          | **Panel «lo que he aprendido»**                                                                                                 |
| D-06 | Cerebro en v0.1.1    | **Laboratorio avanzado** de primera clase                                                                                       |
| D-07 | Alcance v0.1.1       | Cerrar **como está** en cuanto a pistas/diario; pistas completas en v0.2.0                                                      |
| D-08 | Panel de aprendizaje | **Ambas vistas**: hábitos y métricas                                                                                            |
| D-09 | Modo de fábrica      | **Preguntar al empezar**; elección guardada por partida                                                                         |
| D-10 | Memorial             | **Los cuatro**: memorial, cerebro exportable, árbol y snapshot del replay                                                       |
| D-11 | Documentación        | **Índice + un archivo por versión**                                                                                             |
| D-12 | Definición de cierre | Las **seis** condiciones: tests/build/lint, cobertura y simulación, rendimiento, demo y changelog, guía y ADRs, revisión manual |
| D-13 | Features faltantes   | **Todas** las propuestas entran en la hoja de ruta (sección 8)                                                                  |
| D-14 | Vejez                | **Se mantiene** la muerte por edad (55–60 días) además de la negligencia                                                        |
| D-15 | Offline              | **Configurable** por partida                                                                                                    |
| D-16 | Laboratorio          | Ver/exportar pesos, importar, forzar acciones, reiniciar, acelerar, comparar A/B                                                |
| D-17 | Métricas             | Acierto imitando, pérdida/entropía, test de hábito, instinto vs red, supervivencia comparada, estabilidad/latencia              |
| D-18 | Export/import        | **JSON validado** (schema, topología, seed) y rechazo de lo inválido                                                            |
| D-19 | Despliegue           | **GitHub Pages**                                                                                                                |
| D-20 | Idioma               | **Bilingüe i18n** (app y docs)                                                                                                  |
| D-21 | Tiempo y avisos      | **1 s real = 1 min sim**, avisos de cuidado **15 min**                                                                          |

### 4.1 Aclaración sobre D-04 y D-07

La respuesta «todo lo anterior + diario/pistas» se interpreta como **criterio de
cierre de la fase**, no como traslado de la v0.2.0 a la v0.1.1. Se mantiene:

- v0.1.1 cierra con lo construido + laboratorio + panel + onboarding + docs +
  demo.
- Pistas ambientales completas, diario vago y sprites siguen en v0.2.0.

Si el product owner prefiere lo contrario, se mueve a la sección 6.1 sin tocar
el resto.

### 4.2 Dudas derivadas de las respuestas

1. **D-21 y la ventana de 15 min**: ¿la ventana es de 15 minutos **reales**
   (reacción del jugador) o 15 minutos **simulados**? Con 1 s = 1 min, 15 min
   reales equivalen a 15 horas simuladas. Propuesta: **15 min reales**,
   independientes de la velocidad, porque mide la reacción humana.
2. **D-01 + D-02**: un público técnico tolera experimentos que mueren, pero la
   muerte permanente exige ciclos de partida cortos. Con 1 s = 1 min, la vejez a
   los 60 días llega en **24 h reales**. ¿Es la vida útil deseada o debe ser
   configurable (p. ej. ×1/×2/×4)?
3. **D-04**: ¿GitHub Pages con el repositorio actual (subruta) o dominio
   propio? Afecta a `base` de Vite y a las rutas de la PWA.

---

## 5. Documentación a producir

### 5.1 Estructura

```
docs/
├── README.md                 # índice, cómo leer y estado global
├── ROADMAP.md                # tabla de versiones, estado y enlaces
├── GUIA_USUARIO.md           # cómo jugar (ES + EN)
├── GUIA_LABORATORIO.md       # panel cerebro: pesos, A/B, forzar, reset
├── PRUEBAS.md                # estrategia, comandos, umbrales y fixtures
├── REFERENCIAS.md            # juegos similares y fuentes de la sección 3
├── GLOSARIO.md               # términos (stats, care mistake, replay…)
├── ADR/
│   ├── 0001-stack.md
│   ├── 0002-red-neuronal-propia.md
│   ├── 0003-tiempo-y-catchup.md
│   ├── 0004-caja-negra-y-laboratorio.md
│   ├── 0005-muerte-permanente.md
│   ├── 0006-persistencia.md
│   ├── 0007-prng-y-pruebas.md
│   ├── 0008-i18n.md
│   ├── 0009-github-pages-y-pwa.md
│   └── 0010-sin-telemetria.md
└── versions/
    ├── 0.1.1.md
    ├── 0.2.0.md
    ├── 0.3.0.md
    ├── 0.4.0.md
    ├── 0.5.0.md
    ├── 0.6.0.md
    ├── 0.7.0.md
    ├── 0.8.0.md
    ├── 0.9.0-beta.md
    └── 1.0.0.md
```

Regla: **un archivo por versión** con el mismo esqueleto; `ROADMAP.md` solo
resume y enlaza. Nada de duplicar criterios: la fuente de verdad es el archivo
de la versión.

### 5.2 Plantilla obligatoria de `docs/versions/x.y.z.md`

1. **Objetivo** en una frase.
2. **Alcance**: incluye / no incluye.
3. **Características**: checklist con ID (`C-0.2-01`…).
4. **Cambios técnicos**: módulos, APIs, esquema de datos.
5. **Migraciones**: de qué versión a cuál y qué se conserva.
6. **Pruebas**: unitarias, propiedades, simulación, E2E, accesibilidad.
7. **Presupuestos**: bundle, tick, memoria, batería.
8. **Criterios de salida**: checklist verificable (la sección 7).
9. **Demo**: URL y guion de 3 pasos para probarla.
10. **Changelog**: entrada exacta.
11. **Riesgos y dudas abiertas**.
12. **ADRs afectados**.

### 5.3 Regla de idioma

D-20 pide bilingüe. Propuesta: **español como fuente de verdad** (código,
comentarios y docs base) e **inglés como espejo** en `docs/en/` a partir de
v0.2.0, cuando entre i18n en la app. En v0.1.1: README y guía en español;
`docs/ROADMAP.md` bilingüe mínimo. La traducción no bloquea el cierre de v0.1.1.

---

## 6. v0.1.1 — alcance completo y cierre

### 6.1 Alcance

Ya implementado (auditoría):

- [x] F-01 tiempo real con resto · F-02 backprop correcto
- [x] F-03 bonus previo · F-04 entrenamiento por ticks
- [x] F-05 imitación solo con éxito · F-06 `getBrain()` sin `window`
- [x] F-07 negligencia 720 min · F-08 anciano 2× y ε por edad
- [x] F-09 `deambular`/`buscar_dueno` · F-10 vector de 16
- [x] F-11 guardado ≤ 7/min · F-12 replay persistido
- [x] F-13 migración v0.1 · F-14 PRNG semillado
- [x] F-15 sueño explícito · F-16 catch-up entrena
- [x] E-04 protección offline · 50 pruebas

Pendiente para cerrar v0.1.1 (nuevo alcance acordado):

- [ ] **C-0.1-01 Laboratorio del cerebro**:
  - ver/exportar pesos JSON (schema, topología, seed);
  - importar pesos validados y rechazar NaN/formas incompatibles;
  - forzar acciones concretas;
  - reiniciar cerebro sin borrar la partida;
  - acelerar ×1/×10/×60;
  - comparar A/B dos cerebros con la misma situación.
- [ ] **C-0.1-02 Panel «lo que he aprendido»** con dos vistas:
  - hábitos: contexto → acción, hits y confianza;
  - métricas: pérdida, entropía, top-1 imitando, instinto vs red,
    estabilidad (NaN) y latencia por decisión.
- [ ] **C-0.1-03 Onboarding**: pregunta inicial «¿Números o misterio?»,
      guardada por partida; modo misterio oculta barras salvo peticiones.
- [ ] **C-0.1-04 Snapshot del replay y memorial** al morir (D-10).
- [ ] **C-0.1-05 Documentación**: índice, ROADMAP, guía de usuario, guía del
      laboratorio, PRUEBAS, REFERENCIAS, GLOSARIO y ADRs 0001–0010.
- [ ] **C-0.1-06 Changelog y notas de release** de v0.1.1.
- [ ] **C-0.1-07 Despliegue en GitHub Pages** con `base` correcto y workflow.
- [ ] **C-0.1-08 Cobertura configurada** (proveedor V8, umbrales 4.13).
- [ ] **C-0.1-09 Arneses de rendimiento y estabilidad** (script `npm run sim`
      con seeds, medición de tick y memoria).
- [ ] **C-0.1-10 Revisión manual guiada** en escritorio y móvil.

> Decisión: C-0.1-01…03 son funciones visibles nuevas que el plan original
> reservaba a v0.2.0; se adelantan porque la audiencia técnica las pidió para
> v0.1.1. Alternativa registrada: reetiquetar v0.1.1 como `v0.2.0-laboratorio`
> y cerrar 0.1.1 solo con correcciones + docs + demo. **Requiere confirmación
> del product owner.**

### 6.2 Qué NO entra en v0.1.1

- Pistas ambientales completas, diario vago y sprites (v0.2.0).
- Peticiones del pet con ventana de 15 min (v0.2.0; D-21 define el diseño,
  no la implementación de 0.1.1).
- Sistemas clásicos (luz, popó, enfermedad, snacks, peso, disciplina)
  (v0.2.0).
- Recompensa real de la red, minijuegos, PWA (v0.3.0).
- Tienda, decoración, logros, Dexie (v0.4.0).
- Segunda mascota (v0.5.0), crianza (v0.6.0), nube/social (v0.7.0).
- i18n de la app y a11y AA (v0.8.0; en 0.1.1 solo base y docs bilingües).
- Cualquier LLM: **fuera de 1.0**.

---

## 7. Criterio de «versión cerrada»

Una versión solo se cierra cuando **las seis** condiciones están verdes y
documentadas. Se aplica igual a v0.1.1 y a todas las siguientes.

### 7.1 Checklist global de cierre

1. **Tests, build y lint**
   - [ ] `npm test` con 0 fallos y 0 pruebas saltadas en beta/RC.
   - [ ] `npm run build` sin errores de TypeScript `strict`.
   - [ ] `npm run lint` (oxlint) sin avisos.
   - [ ] Suite en ≤ 65 s en CI (hoy 4,3 s).
2. **Cobertura y simulación**
   - [ ] Cobertura de líneas ≥ 90 % en `src/ai` y `src/game`; ≥ 80 % global.
   - [ ] Gate de simulación: 100 semillas × 54 días sin muerte por negligencia
         con recursos, sin NaN.
   - [ ] Test de hábito reproducible por semilla (ver 10.4).
3. **Presupuesto de rendimiento**
   - [ ] Bundle inicial ≤ 250 kB gzip (hoy 75,34 kB).
   - [ ] Tick p95 < 1 ms con 2 mascotas.
   - [ ] Deriva de memoria < 10 % en 24 h simuladas continuas.
   - [ ] Pestaña oculta: sin ticks de 1 s (solo catch-up al volver).
4. **Demo desplegada y changelog**
   - [ ] URL de GitHub Pages responde y ejecuta la versión.
   - [ ] Entrada de changelog con fecha y enlaces.
   - [ ] Notas de release publicadas.
5. **Guía de usuario y ADRs**
   - [ ] `docs/versions/x.y.z.md` completo.
   - [ ] Guía actualizada con lo nuevo.
   - [ ] ADR nueva o actualizada para cada decisión técnica.
   - [ ] `ROADMAP.md` marca la versión como cerrada.
6. **Revisión manual guiada**
   - [ ] Escritorio: Chrome/Firefox/Safari/Edge.
   - [ ] Móvil: Chrome Android y Safari iOS.
   - [ ] Teclado completo, foco visible, `prefers-reduced-motion`.
   - [ ] Import/export de partida y cerebro probados a mano.
   - [ ] 0 errores S1/S2 abiertos.

### 7.2 Estado de v0.1.1 frente al criterio

| Condición              | Estado hoy | Falta                                 |
| ---------------------- | ---------- | ------------------------------------- |
| Tests/build/lint       | Verde      | Nada                                  |
| Cobertura y simulación | Parcial    | Configurar cobertura y gate de hábito |
| Rendimiento            | Parcial    | Medir tick y memoria en CI            |
| Demo y changelog       | Parcial    | Desplegar, notas, tag                 |
| Guía y ADRs            | Parcial    | Escribir guía, ADRs y versión         |
| Revisión manual        | Pendiente  | Guiarse por la lista 7.1              |

**v0.1.1 no se puede cerrar todavía**: faltan laboratorio, panel, onboarding,
memorial, docs, despliegue y gates de calidad.

### 7.3 Proceso de cierre (git)

1. Rama de release `release/0.1.1` (o commit directo si se autoriza).
2. `npm test && npm run build && npm run lint`.
3. Actualizar `docs/versions/0.1.1.md`, `CHANGELOG.md`, guía y ADRs.
4. Commit «v0.1.1: …» y tag anotado `v0.1.1`.
5. Desplegar en GitHub Pages desde el tag.
6. Verificar la URL y completar la revisión manual.
7. Publicar notas de release enlazando changelog y demo.

---

## 8. Características faltantes y mejoras (D-13)

Todas entran en la hoja de ruta. Se marcan las que **no estaban** en el plan
original con ★.

### 8.1 Simulación y cuidado

| ID       | Característica                                | Versión |
| -------- | --------------------------------------------- | ------- |
| C-0.2-01 | Popó, luz on/off, enfermedad, snacks, peso    | 0.2.0   |
| C-0.2-02 | Disciplina/premio (reprender/acariciar)       | 0.2.0   |
| C-0.2-03 | Llamadas de cuidado con plazo 15 min          | 0.2.0   |
| C-0.2-04 | 3 care mistakes → mendigar; afectan evolución | 0.2.0   |
| C-0.2-05 | Rutina circadiana y siestas por tipo          | 0.2.0   |
| C-0.3-01 | Prueba de hábito reproducible (★)             | 0.3.0   |
| C-0.4-01 | Calendario de cuidado y «modo vacaciones» (★) | 0.4.0   |
| C-0.8-01 | Curva de olvido de hábitos (★)                | 0.8.0   |

### 8.2 Aprendizaje y laboratorio

| ID       | Característica                                   | Versión |
| -------- | ------------------------------------------------ | ------- |
| C-0.1-01 | Laboratorio: export/import/forzar/reset/A-B      | 0.1.1   |
| C-0.1-02 | Panel de hábitos + métricas                      | 0.1.1   |
| C-0.3-02 | Recompensa real + clipping + checkpoint anti-NaN | 0.3.0   |
| C-0.3-03 | Curva de pérdida y entropía en la UI             | 0.3.0   |
| C-0.5-01 | Imitación entre mascotas (peso 0.3)              | 0.5.0   |
| C-0.6-01 | Herencia parcial del cerebro (50 % + ruido)      | 0.6.0   |
| C-0.6-02 | Rasgos heredables con mutación                   | 0.6.0   |
| C-0.8-02 | Inspector de decisiones con contra factuales (★) | 0.8.0   |
| C-0.8-03 | Visor de diferencias de cerebros A/B (★)         | 0.8.0   |

### 8.3 Presentación, mundo y progresión

| ID       | Característica                               | Versión |
| -------- | -------------------------------------------- | ------- |
| C-0.2-06 | Pistas ambientales (plato, huellas, juguete) | 0.2.0   |
| C-0.2-07 | Diario vago por plantillas, sin horas        | 0.2.0   |
| C-0.2-08 | Sprites pixel art 32×32, 6 estados           | 0.2.0   |
| C-0.2-09 | Peticiones del pet con icono y `aria-label`  | 0.2.0   |
| C-0.2-10 | Sonido y accesibilidad base (★)              | 0.2.0   |
| C-0.3-04 | Atrapa el snack y piedra-papel-tijera        | 0.3.0   |
| C-0.3-05 | PWA instalable + avisos locales              | 0.3.0   |
| C-0.4-02 | Tienda con datos, juguetes y durabilidad     | 0.4.0   |
| C-0.4-03 | Decoración con bono pasivo                   | 0.4.0   |
| C-0.4-04 | 12+ logros declarativos                      | 0.4.0   |
| C-0.4-05 | Dexie + migración desde localStorage         | 0.4.0   |
| C-0.4-06 | Memorial y árbol (base)                      | 0.4.0   |
| C-0.5-02 | Segundo tipo (Gato) por datos                | 0.5.0   |
| C-0.5-03 | Vínculo -100…+100 e interacciones            | 0.5.0   |
| C-0.5-04 | Máx. 2 mascotas activas + memorial           | 0.5.0   |
| C-0.6-03 | Reproducción, huevo y cría                   | 0.6.0   |
| C-0.6-04 | Árbol genealógico 3 generaciones             | 0.6.0   |
| C-0.6-05 | Configurar herencia (0–100 %)                | 0.6.0   |
| C-0.7-01 | Sincronización nube opt-in                   | 0.7.0   |
| C-0.7-02 | Visitas entre jugadores                      | 0.7.0   |
| C-0.7-03 | Push real (solo si opt-in)                   | 0.7.0   |
| C-0.8-04 | i18n ES/EN completo                          | 0.8.0   |
| C-0.8-05 | A11y AA y compatibilidad                     | 0.8.0   |
| C-0.8-06 | Música y efectos                             | 0.8.0   |
| C-0.8-07 | Tutorial de 3 pasos (★)                      | 0.8.0   |

★ = propuesta nueva que no estaba en el plan original.

### 8.4 Mejoras técnicas sin versión asignada (candidatas a 1.1)

- Exportar «tarjeta» de la mascota como imagen compartible.
- Modo foto y fondo del hábitat.
- Comparación de cerebros con métrica de similitud.
- Currículo de enseñanza guiado («escuela»): el dueño demuestra acciones.
- Panel de sesión: «mientras no estabas» con líneas del diario y stats.
- Modo desarrollador con timeline de decisiones.
- Selector de paleta accesible para daltonismo.
- Analítica local opcional, sin red, para ver hábitos.

---

## 9. Roadmap por versión

Cada entrada es un resumen; el detalle y los criterios viven en
`docs/versions/x.y.z.md`.

### 9.1 v0.2.0 — «La vida clásica y la caja negra»

- Sistemas clásicos: popó, luz, enfermedad, snacks, peso, disciplina.
- Llamadas con plazo de 15 min reales (D-21) y care mistakes.
- Pistas ambientales y diario vago; sprites pixel art y peticiones.
- Sonido/accesibilidad base; métricas de care mistakes en el panel.
- Migración de save v1 a v2.

**Salida**: cada acción autónoma deja rastro visible y probado; el diario no
contiene horas (regex); 6 estados de sprite; ventana de cuidado probada con
reloj falso; 0 regresiones de v0.1.1; guía y ADR actualizadas.

### 9.2 v0.3.0 — «Recompensa real, minijuegos y PWA»

- Recompensa por resultado (éxito/fracaso) con clipping y checkpoint.
- Minijuegos con tope diario; PWA y avisos locales opt-in.
- Curva de aprendizaje visible; test de hábito reproducible.
- Migración v2 a v3.

**Salida**: la red mejora una métrica medible frente a la red sin entrenar
(≥ 80 % de semillas); 0 NaN en 100 semillas × 60 días; Lighthouse instalable
y offline; notificaciones con _throttle_ y permiso; ADR de recompensa.

### 9.3 v0.4.0 — «Tienda, decoración, logros y Dexie»

- Tienda data-driven, durabilidad de juguetes, decoración pasiva.
- 12 logros; memorial; migración a Dexie; export/import de partida con hash.
- Migración v3 a v4.

**Salida**: 0 pérdida de datos en migraciones con fixtures; compras atómicas;
balance por perfiles; logros con prueba positiva y negativa; import corrupto
rechazado sin tocar la partida.

### 9.4 v0.5.0 — «Segunda mascota y vínculo»

- Colección de pets, un cerebro por mascota, Gato por datos.
- Vínculo -100…+100, jugar juntos, competir, imitar, cuidar.
- Máximo 2 activas; memorial de fallecidas.
- Migración v4 a v5.

**Salida**: cerebros aislados bit a bit; vínculo acotado; escasez aumenta
peleas; migración de una mascota a la colección; sin NaN.

### 9.5 v0.6.0 — «Crianza, genética y legado»

- Reproducción, huevo y cría; árbol de 3 generaciones.
- Herencia del cerebro 50 % + ruido; replay 10 %; rasgos con mutación.
- Migración v5 a v6; feature freeze.

**Salida**: misma semilla → misma cría; pesos finitos; 5 generaciones sin
explosión; árbol consistente tras export/import; todas las funciones de 0.2–0.6
verificadas.

### 9.6 v0.7.0 — «Comunidad» (extensión del plan)

- Sincronización cloud opt-in (sin cuentas obligatorias), visitas, push real.
- Resolución de conflictos offline-first; nada de telemetría.

**Salida**: conflicto resuelto sin pérdida; la app funciona 100 % sin nube;
push solo opt-in y con permiso; revisión de privacidad firmada.

> Riesgo: añade backend (Node + Fastify + PostgreSQL + WebSockets). Si no hay
> apetito, 1.0 puede lanzarse sin esta versión y aplazarla a 1.1.

### 9.7 v0.8.0 — «Pulido y hardening»

- i18n ES/EN completo; a11y AA; música; tutorial.
- Optimización de rendimiento y soak de 7 días; compatibilidad total.

**Salida**: 0 S1/S2; AA verificado; claves i18n al 100 %; presupuestos
cumplidos; soak sin fugas; documentación completa.

### 9.8 v0.9.0-beta.1…4 — solo errores

- Congelado de funciones; triage; integridad de datos; rendimiento; a11y y
  balance. Sin funciones nuevas.

**Salida**: 0 S1, S2 ≤ 2, sin regresiones respecto a la beta anterior.

### 9.9 v1.0.0-rc y v1.0.0

- RC solo bloqueantes; regresión completa y revisión manual.
- 1.0 estable, instalable, documentada y desplegada.

---

## 10. Pruebas y métricas de aprendizaje

### 10.1 Estrategia

| Nivel         | Herramienta         | Qué cubre                                             |
| ------------- | ------------------- | ----------------------------------------------------- |
| Unitarias     | Vitest              | stats, ciclo de vida, instinto, economía, migraciones |
| Numéricas     | Vitest              | gradient check de la red                              |
| Propiedades   | fast-check          | stats acotados, pesos finitos, sin NaN                |
| Simulación    | Vitest + PRNG       | 100 semillas × 54 días, supervivencia                 |
| Integración   | Vitest              | persistencia, migraciones, export/import              |
| E2E           | Playwright (0.3+)   | UI, PWA offline, reloj acelerado                      |
| Accesibilidad | axe (0.2+)          | teclado, contraste, `aria-live`                       |
| Rendimiento   | Playwright + trazas | bundle, tick, memoria                                 |

Regla: **todo el azar del juego pasa por un PRNG semillado**. Sin esto las
simulaciones no son reproducibles y el test de hábito no vale.

### 10.2 Gate de simulación

- 100 semillas × 54 días con comida y agua: 0 muertes por negligencia.
- 5 semillas × 30 días con la red real: 0 NaN, stats en rango.
- Escasez de recursos: las peleas aumentan de forma significativa (v0.5).

### 10.3 Gate de aprendizaje (D-17)

Señales que la documentación debe reportar por versión:

1. **Top-1 imitando**: % de veces que la acción de la red coincide con la del
   dueño en el mismo contexto.
2. **Pérdida y entropía**: tendencia descendente/estable en la curva.
3. **Test de hábito reproducible**: una rutina (p. ej. alimentar a la misma hora
   durante 10 días) produce una acción autónoma correcta en ≥ 80 % de semillas.
4. **Instinto vs red**: proporción de decisiones de cada fuente.
5. **Supervivencia comparada**: red entrenada vs red aleatoria en simulación.
6. **Estabilidad y latencia**: 0 NaN y tiempo por decisión.

> Umbral propuesto para cerrar v0.1.1: el test de hábito debe estar
> **definido y ejecutándose**, aunque el umbral de mejora se exija en v0.3.0.
> Así el laboratorio de 0.1.1 sirve para verificar, no para prometer.

### 10.4 Ejemplo de test de hábito

```text
Semilla S:
  10 días simulados: el dueño alimenta a las 08:00 (contexto C)
  → se registran 10 experiencias de imitación
  → se entrena
  Día 11 sin dueño:
    a las 08:00 con hambre, ¿la red elige comer?
  Repetir en 100 semillas → ≥ 80 deben comer.
```

Hoy no existe: **es un requisito de v0.1.1 (C-0.3-01)** para que el cierre
pueda afirmar «aprende de forma demostrable».

---

## 11. Riesgos y mitigaciones

| Riesgo                                    | Impacto               | Mitigación                                               |
| ----------------------------------------- | --------------------- | -------------------------------------------------------- |
| Muerte permanente con vida de 24 h reales | Apego frustrado       | Vida configurable y aviso; revisar en revisión manual    |
| La red no aprende de forma visible        | Decepción técnica     | Test de hábito y métricas; recompensa real en 0.3        |
| Caja negra + público técnico              | Frustración           | Laboratorio y panel de hábitos en 0.1.1                  |
| Complejidad de sistemas clásicos          | Retraso de v0.2       | Entrar por datos y pruebas de cue; feature freeze en 0.6 |
| Migración localStorage → Dexie            | Pérdida de datos      | Copia previa, checksum, fixtures de todas las versiones  |
| i18n tardía                               | Retrabajo             | Claves desde v0.2; docs bilingües desde el inicio        |
| GitHub Pages con subruta                  | Enlaces roto          | `base` de Vite y prueba de la URL desplegada             |
| Notificaciones push en 0.7                | Privacidad y permisos | Opt-in, sin telemetría, ADR de privacidad                |
| Nube obligatoria                          | Rompe offline-first   | Nube opcional; 1.0 sin backend                           |
| Nombre «Tamaguchi»                        | Marca registrada      | Decidir nombre final antes de 1.0                        |

---

## 12. Entregables de esta spec

Al aprobarse, se crearán **solo documentos**:

1. `docs/README.md`, `docs/ROADMAP.md`, `docs/GUIA_USUARIO.md`,
   `docs/GUIA_LABORATORIO.md`, `docs/PRUEBAS.md`, `docs/REFERENCIAS.md`,
   `docs/GLOSARIO.md`.
2. `docs/ADR/0001`…`0010` con las decisiones de la sección 4.
3. `docs/versions/0.1.1.md` … `1.0.0.md` con la plantilla 5.2.
4. Actualización de `docs/CHANGELOG.md` y `README.md` para enlazar el índice.

Cada archivo de versión llevará los criterios de salida de la sección 7 y la
tabla de características de la sección 8.

---

## 13. Dudas abiertas para aprobar

1. **Alcance de v0.1.1**: ¿se adelanta el laboratorio (D-06) o se reetiqueta
   como v0.2.0 y se cierra 0.1.1 solo con correcciones + docs + demo?
2. **Vida útil**: ¿60 días simulados = 24 h reales es la duración deseada, o
   debe ser configurable (multiplicador de vida)?
3. **Ventana de cuidado**: ¿15 min reales (recomendado) o 15 min simulados?
4. **Nube/social en 0.7**: ¿entra en 1.0 o se aplaza a 1.1 si no hay backend?
5. **Nombre**: ¿«Tamaguchi» es definitivo? Hay riesgo de marca frente a
   Tamagotchi antes de publicar.
6. **Idioma de la documentación**: ¿español fuente + inglés espejo, o al revés?
7. **Linter**: el proyecto usa oxlint; ¿se acepta como linter oficial o se
   instala ESLint (requiere dependencias nuevas)?
8. **Umbral de aprendizaje para 0.1.1**: ¿basta con definir y ejecutar el test
   de hábito, o se exige ya un top-1 mínimo?
9. **A/B en 0.1.1**: ¿dos cerebros comparados en el mismo panel es bloqueante
   del cierre o «nice to have»?

Con estas respuestas se actualiza la spec, se escribe la documentación y recién
después se toca código para cerrar la v0.1.1.
