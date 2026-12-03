# 0012 — Recompensa real, clipping y checkpoint anti-NaN

- **Estado:** aceptado
- **Fecha:** 2026-12-03

## Contexto

La v0.3.0 introduce recompensa por resultado (éxito/fracaso) sobre las
acciones autónomas del pet, además de clipping de pesos y checkpoint
anti-NaN para garantizar estabilidad en 100 semillas × 60 días.

## Decisión

- `applyPetAction` devuelve si la acción tuvo efecto real.
- El motor llama a `agent.reward(prev, accion, efectiva)` tras cada acción.
- `Brain.reward` registra la experiencia con peso 1.0 si fue efectiva y 0.0
  si no (las inefectivas no se añaden).
- El SGD usa el peso recortado a [-1, 1].
- Tras cada paso se recortan los pesos a [-5, 5].
- Antes de entrenar se guarda un checkpoint; si el resultado no es finito se
  revierte al checkpoint anterior.
- Se conserva el mejor checkpoint por pérdida media.

## Consecuencias

- La red aprende de resultados, no solo de imitación.
- Estabilidad numérica garantizada en simulaciones largas.
- Migración v2 → v3 conserva cerebros (checkpoint opcional).
