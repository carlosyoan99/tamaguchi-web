# Spec — Autonomía de mascotas y red neuronal local

## 1. Objetivo

Hacer que las mascotas sean más autónomas tanto en decisiones individuales como en
interacción social, manteniendo la red neuronal local como eje de aprendizaje y
demostrando al juez hábito reproducible e interacción aprendida.

## 2. Contexto

- Proyecto: Tamaguchi Web, versión actual 1.0.0.
- Núcleo: red neuronal local 16-16-12-7, instinto + red + ε-greedy, sin LLM.
- Ya existe interacción autónoma básica (`autonomousSocialMinute`), imitación entre
  mascotas (peso 0.3), proximidad en grid y hábitat multi-mascota.
- El juez se centra en la red neuronal local y la interacción entre mascotas.
- Se permite migración de guardado si aporta valor.

## 3. Decisiones tomadas (entrevista)

- Alcance: **ambas** (decisiones individuales + interacción social autónoma).
- Criterio del juez: **ambas** (hábito reproducible ≥80/100 semillas e
  interacción aprendida).
- Compatibilidad: **migración permitida**.
- Performance: **medir primero**; no degradar el arnés actual sin evidencia.
- Frecuencia de interacción: **híbrida** (chequeo ligero cada minuto, acción por
  probabilidad/eventos).
- Imitación: **peso dinámico** según vínculo.
- Cuidado adulto-bebé: **ambas** (cuidado mutuo + imitación fuerte).
- Trazabilidad: **solo diario** (no logros automáticos por autonomía).
- Determinismo: **sí, seed fijo** para tests.
- UI: **animar** interacciones en el hábitat.
- Límite de mascotas: **configurable** (`maxActivePets`).
- Aprendizaje: la red **sí** aprende de interacción social.
- Control: **toggle** para activar/desactivar autonomía social.

## 4. Requisitos funcionales

### 4.1 Autonomía individual

- Cada mascota debe cubrir necesidades críticas por instinto antes de consultar la
  red.
- La red debe decidir acciones no críticas (`jugar`, `deambular`,
  `buscar_dueno`) según estado y rasgos.
- El hábito reproducible debe mantenerse: ≥80 de 100 semillas eligen `comer` a
  las 08:00 tras 10 días de rutina.
- La autonomía individual debe funcionar durante tick y catch-up.

### 4.2 Interacción social autónoma

- Las mascotas deben acercarse entre sí con probabilidad baja y determinista.
- Interacciones por vínculo:
  - Bajo vínculo + escasez → pelea (impacto negativo en stats y diario).
  - Vínculo alto → juego cooperativo (impacto positivo).
  - Adulto + bebé → cuidado mutuo e imitación fuerte.
- Conflicto por recursos: política compuesta según vínculo:
  - vínculo bajo → pelea;
  - vínculo alto → compartir/turnos;
  - intermedio → turnos por energía/edad.
- Debe funcionar con 2+ mascotas (hasta `maxActivePets`).

### 4.3 Aprendizaje cruzado

- La imitación entre mascotas usa peso dinámico: `peso = base + (vinculo/100)*delta`.
- La red recibe recompensa por cooperación y penalización por conflicto, además de
  las acciones del dueño.
- El aprendizaje social debe ser opcional por bandera de laboratorio y toggle de
  autonomía.

### 4.4 Control y configuración

- Toggle de autonomía social en settings/laboratorio.
- `maxActivePets` configurable (por defecto 2, permitir hasta N).
- Modo seguro: desactiva interacción autónoma pero mantiene decisiones
  individuales.

## 5. Requisitos no funcionales

- Determinismo por seed para tests.
- Performance: medir antes y después; mantener p95 < 5 ms en el arnés actual salvo
  justificación documentada.
- Sin telemetría ni backend obligatorio.
- Compatibilidad de saves: migración permitida; documentar cambios de esquema.
- UI animada debe respetar `prefers-reduced-motion`.

## 6. Cambios técnicos previstos

- `src/game/social.ts`: ampliar `autonomousSocialMinute` para N mascotas, política
  de conflicto compuesta, peso dinámico.
- `src/ai/brain.ts`: soporte de recompensa social y ajuste de imitación por
  vínculo.
- `src/game/engine.ts`: ejecutar interacción social para todos los pares activos.
- `src/store.ts`: añadir settings (`autonomiaSocial`, `maxActivePets`), toggle y
  persistencia.
- `src/types.ts`: nuevos campos de settings si aplica.
- `src/storage/save.ts`: migración si cambia esquema.
- `src/ui/Habitat.tsx` y `src/App.css`: animaciones de encuentro/pelea/juego.
- `src/ui/Family.tsx`: control de `maxActivePets`.

## 7. Migraciones

- Si se añaden settings, migrar saves v7 → v8.
- Mantener fallback para saves antiguos (autonomía desactivada por defecto si no
  existe el campo).

## 8. Pruebas

- Extender `tests/sim/balance.test.ts` con perfiles de autonomía.
- Añadir tests de interacción para N mascotas.
- Mantener `tests/sim/habit.test.ts` (≥80/100).
- Añadir tests de determinismo por seed.
- Añadir tests de toggle de autonomía.
- Mantener lint/build verdes.

## 9. Edge cases

- Una sola mascota activa: sin interacción social, sin errores.
- Mascota muerta o huevo: excluida de interacción.
- `maxActivePets` menor que mascotas existentes: no borrar; solo limitar nuevas
  adopciones.
- Autonomía desactivada: no se generan eventos ni recompensas sociales.
- Recursos extremos (0 comida/agua): pelea solo si vínculo bajo; si no, turnos.
- Catch-up largo: interacción proporcional a minutos, sin bloquear la pestaña.

## 10. Criterios de salida

- [ ] Hábito reproducible ≥80/100 semillas.
- [ ] Interacción autónoma visible y probada para 2+ mascotas.
- [ ] Imitación con peso dinámico por vínculo.
- [ ] Toggle de autonomía funcional.
- [ ] `maxActivePets` configurable.
- [ ] Tests, lint y build verdes.
- [ ] Performance medida y documentada.

## 11. Riesgos

- Mayor coste en catch-up con N mascotas.
- Posible inestabilidad si la recompensa social distorsiona el hábito.
- Animaciones pueden afectar rendimiento en móviles.

## 12. Preguntas abiertas

- Valor por defecto de `maxActivePets`.
- Umbral exacto de vínculo para pelea vs cooperación.
- Si la recompensa social debe persistir en replay con peso distinto.