# Plan base de mascotas autónomas — Spec de integración

Estado: **borrador para aprobación** · Fecha: 2026-12-03
Audiencia: product owner (Carlos) · Autor: sesión de diseño (Buffy)

---

## 1. Resumen de la petición

Integrar al plan existente las ideas base del producto:

- Una o varias redes neuronales por mascota que aprenden con el tiempo y
  actúan de forma autónoma, también sin el usuario presente si hay recursos.
- Las mascotas no compran recursos: solo consumen los existentes; el usuario
  provee alimento, agua, juegos y demás recursos.
- Crecimiento, reproducción y envejecimiento visibles (feedback).
- Cambios de ánimo, movimiento, acciones, salida al exterior y cambio de
  localización.
- Interacción entre mascotas (cooperación/competencia según vínculo).
- Mantener el plan actual y añadir estas ideas a la planificación existente.
- Una vez listo, iniciar la v0.3.0.

Esta spec **no implementa nada**: describe el mapeo, las decisiones y los
criterios para integrar las ideas en las versiones ya planificadas.

---

## 2. Contexto verificado

- v0.2.1 cerrada: 93 pruebas, build/lint OK, tag `v0.2.1`.
- Versiones planificadas: v0.3.0 (recompensa real, minijuegos, PWA),
  v0.4.0 (tienda, decoración, logros, Dexie), v0.5.0 (segunda mascota,
  vínculo), v0.6.0 (crianza, genética), v0.7.0 (comunidad), v0.8.0 (pulido).
- Red neuronal actual: 16-16-12-7, una instancia por partida (Brain), ε-greedy,
  imitación supervisada, replay buffer, entrenamiento cada 60 ticks.
- Motor de simulación: `simulate()` avanza por minutos, `applyPetAction`,
  `applyDecay`, `applyCareMinute` (v0.2.0).
- Una sola mascota activa hasta v0.5.0.

---

## 3. Decisiones de la entrevista (nuevas)

| # | Tema | Decisión |
|---|------|----------|
| N-01 | Autonomía offline | Híbrido configurable (default: catch-up protegido). |
| N-02 | Interacción entre mascotas | Ambas (cooperación/competencia) según vínculo. |
| N-03 | Recursos | Ambos: acciones directas del usuario + zona común opcional. |
| N-04 | Máx. mascotas activas | Ampliar a 3-4 (v0.5+). |
| N-05 | Localizaciones | Mapa libre con zonas nombradas. |
| N-06 | Movimiento | Sprite con pasos en grid (discreto, probabl). |
| N-07 | Salida al exterior | Autónoma con permiso (ajuste "salidas libres"). |
| N-08 | Efectos de ubicación | Varían según la localización (tabla por zona). |
| N-09 | Reproducción | Manual + autónoma (ambas). |
| N-10 | Visibilidad del envejecimiento | Tamaño, color, arrugas y detalles. |
| N-11 | Cerebros | Una red neuronal por mascota (aislamiento). |
| N-12 | Velocidad de vida | Fija: 60 días simulados = 24 h reales. |
| N-13 | Aprendizaje social | Los hijos aprenden de los padres; una mascota puede enseñar a otra con baja probabilidad si son muy cercanas. |
| N-14 | Herencia | Herencia parcial del cerebro (50 % + ruido), configurable 0-100 %. |
| N-15 | Versionado | Añadir ideas a versiones existentes (no crear hitos nuevos). |
| N-16 | v0.3.0 | Mantiene su alcance actual (recompensa real, minijuegos, PWA); ideas nuevas van a v0.4+. |
| N-17 | Default offline | Híbrido configurable. |

---

## 4. Mapeo de ideas a versiones existentes

| Idea | Versión | ID propuesto | Notas |
|------|---------|--------------|-------|
| Acciones autónomas sin usuario (si hay recursos) | v0.3.0+ | C-0.3-06 | La red ya decide; falta recompensa por resultado. |
| Zona común de recursos (comida/agua en el suelo) | v0.4.0 | C-0.4-07 | Requiere tienda/decoración base. |
| Movimiento en grid por zonas | v0.4.0 | C-0.4-08 | Sprite con pasos; zonas nombradas. |
| Salida autónoma al exterior (con permiso) | v0.4.0 | C-0.4-09 | Ajuste "salidas libres". |
| Efectos por localización | v0.4.0 | C-0.4-10 | Tabla de modificadores por zona. |
| Segunda+ mascota (3-4 activas) | v0.5.0 | C-0.5-05 | Ampliar límite de 2 a 3-4. |
| Vínculo cooperación/competencia | v0.5.0 | C-0.5-06 | Según vínculo. |
| Interacción social (enseñanza entre mascotas) | v0.5.0 | C-0.5-07 | Baja probabilidad, cercanía. |
| Crianza manual + autónoma | v0.6.0 | C-0.6-06 | Ambas modalidades. |
| Herencia del cerebro (50% + ruido, configurable) | v0.6.0 | C-0.6-07 | Ya planificado; confirmar configurable. |
| Visibilidad del envejecimiento (tamaño, color, arrugas) | v0.6.0 | C-0.6-08 | Sprite evolutivo. |
| Crecimiento visible por etapa | v0.2.0 (ya) | — | Etapas ya existen; falta escala visual. |

---

## 5. Requisitos funcionales (nuevos)

### 5.1 Autonomía

- RF-A1: La mascota actúa con su red neuronal cada minuto simulado si está
  viva y tiene recursos mínimos.
- RF-A2: Si no hay recursos, la mascota no puede consumir (acción falla) y
  pide atención.
- RF-A3: El modo offline es configurable (híbrido): catch-up protegido por
  defecto, opción de simulación completa o solo app abierta.
- RF-A4: El instinto cubre críticos; la red decide el resto; exploración
  ε-greedy decreciente con la edad.

### 5.2 Recursos

- RF-R1: El usuario provee alimento, agua, juegos y recursos.
- RF-R2: Las mascotas no compran recursos.
- RF-R3: Zona común opcional: recursos colocados en el hábitat consumibles
  autónomamente.
- RF-R4: Acciones directas del usuario (alimentar, dar agua) siguen
  funcionando.

### 5.3 Movimiento y localizaciones

- RF-M1: Mapa libre con zonas nombradas (casa, jardín, calle, parque, etc.).
- RF-M2: Movimiento por pasos en grid (sprite discreto).
- RF-M3: Salida al exterior autónoma con permiso del usuario (ajuste).
- RF-M4: Efectos por zona (tabla de modificadores de stats por localización).
- RF-M5: La ubicación afecta ánimo y decisiones de la red (input vector).

### 5.4 Interacción entre mascotas

- RF-I1: Hasta 3-4 mascotas activas simultáneas (v0.5+).
- RF-I2: Vínculo -100…+100; cooperación si alto, competencia si bajo.
- RF-I3: Interacciones: jugar juntas, cuidar, pelear, imitar.
- RF-I4: Enseñanza social: baja probabilidad, solo si cercanía alta; hijos
  aprenden de padres.
- RF-I5: Cerebros aislados bit a bit (una red por mascota).

### 5.5 Crecimiento, reproducción, envejecimiento

- RF-G1: Etapas existentes (bebé, joven, adulto, anciano, muerto).
- RF-G2: Visibilidad: tamaño, color, arrugas y detalles del sprite por etapa.
- RF-G3: Reproducción manual y autónoma (ambas).
- RF-G4: Herencia parcial del cerebro (50 % + ruido), configurable 0-100 %.
- RF-G5: Rasgos heredables con mutación.
- RF-G6: Árbol genealógico de 3 generaciones.
- RF-G7: Velocidad de vida fija (60 días = 24 h reales).

### 5.6 Feedback al usuario

- RF-F1: Cambios de ánimo visibles (sprite + estado).
- RF-F2: Acciones y movimiento visibles.
- RF-F3: Salida al exterior y cambio de localización visibles.
- RF-F4: Crecimiento/reproducción/envejecimiento visibles.
- RF-F5: Diario vago por plantillas (sin horas) incluye eventos sociales.

---

## 6. Cambios técnicos propuestos

### 6.1 Modelo de datos

- `Pet` ampliar con `ubicacion: string` (zona actual), `posicion: {x,y}` (grid).
- `Pet` ampliar con `padres: string[]` (genealogía) y `herencia: number`.
- `World`/`Habitat` nuevo módulo para zonas y recursos en el suelo.
- `Brain` ya es por mascota; mantener aislamiento.

### 6.2 Motor de simulación

- `simulate()` debe soportar múltiples pets y su interacción.
- `applyPetAction` debe considerar ubicación y recursos disponibles.
- `applyCareMinute` debe aplicar efectos por zona.
- Interacción social: nuevo módulo `src/game/social.ts`.

### 6.3 UI

- Mapa con zonas y sprites en grid.
- Sprite evolutivo (tamaño/color/arrugas).
- Panel de vínculo y genealogía.

### 6.4 Persistencia

- Migraciones v2→v3 (v0.3.0), v3→v4 (recursos/zonas), v4→v5 (colección), v5→v6 (herencia).

---

## 7. Aceptación (criterios de salida)

- 0 regresiones de v0.2.1.
- Pruebas de movimiento, zonas y efectos.
- Pruebas de interacción social (imitación, pelea, cooperación).
- Pruebas de herencia determinista por seed.
- Rendimiento: tick p95 < 1 ms con 3-4 mascotas.
- Documentación actualizada (guía, ADRs, versions).

---

## 8. Riesgos y mitigaciones

| Riesgo | Mitigación |
|--------|------------|
| Complejidad del mapa y movimiento | Empezar con 2-3 zonas, grid simple. |
| Rendimiento con 3-4 mascotas | Perf test en CI; optimizar tick. |
| Interacción social impredecible | Probabilidades acotadas y testeables. |
| Herencia inestable | Clipping + checkpoint anti-NaN (v0.3.0). |

---

## 9. Plan de inicio

1. Iniciar v0.3.0 con su alcance actual (recompensa real, minijuegos, PWA).
2. Añadir C-0.3-06 (autonomía con recursos) como parte de v0.3.0+.
3. Integrar el resto en v0.4.0–v0.6.0 según el mapeo de la sección 4.

---

## 10. Dudas abiertas

- Número exacto de zonas iniciales.
- Tamaño del grid y escala del sprite.
- Probabilidad exacta de enseñanza social.
- Configuración de herencia por defecto (50 %).
EOF
---

## 11. Diseño detallado v0.4.0+ (follow-ups)

### 11.1 Mapa de zonas y grid de movimiento

- Mundo: rejilla 16×12 celdas (casa 8×6, jardín 8×6, calle 16×3, parque 8×6).
- Zonas nombradas: `casa`, `jardin`, `calle`, `parque`, `dormitorio`.
- Mascota ocupa 1 celda; movimiento por pasos (1 celda/acción `deambular`).
- Colisiones: no se bloquea (varias mascotas por celda).
- Guardado: `ubicacion: string`, `posicion: {x,y}`.

### 11.2 Tabla de efectos por localización

| Zona | hambre | sed | energía | higiene | felicidad | salud |
|------|--------|-----|---------|---------|-----------|-------|
| casa | 0 | 0 | +0.5/min | 0 | 0 | 0 |
| jardin | 0 | -0.2/min | -0.5/min | -0.5/min | +1/min | 0 |
| calle | +0.2/min | -0.3/min | -1/min | -1/min | +0.5/min | -0.2/min |
| parque | 0 | -0.2/min | -1/min | -0.5/min | +2/min | +0.2/min |
| dormitorio | 0 | 0 | +1.5/min | 0 | 0 | 0 |

### 11.3 Modelo de vínculo e interacción social

- Vínculo: entero -100…+100 por par de mascotas.
- Cooperación si vínculo ≥ 30: compartir recursos, jugar juntas, imitar.
- Competencia si vínculo ≤ -30: peleas, robo de comida.
- Enseñanza social: probabilidad 0.05 por encuentro si cercanía ≥ 60.
- Hijos aprenden de padres (herencia cerebro 50% + ruido).
- Vínculo cambia por interacciones (+/-1 a +/-5).

### 11.4 Vector de entrada ampliado (16 → 20)

Se añaden al vector de 16:
- [16] ubicación (one-hot simplificado: 0 casa, 0.33 jardin, 0.66 calle, 1.0 parque)
- [17] otro_pet_presente (0/1)
- [18] vínculo normalizado (0-1)
- [19] careMistakes normalizado (0-1)

Migración: v3→v4 amplía inputSize a 20 (reinicializa pesos si no compatible).
