# 0011 — Sistemas clásicos de cuidado (v0.2.0)

- **Estado:** aceptado
- **Fecha:** 2026-12-03

## Contexto

La v0.2.0 añade popó, luz, enfermedad, snacks, peso, disciplina, care
mistakes, llamadas de cuidado con ventana de 15 min, rutina circadiana,
diario vago y pistas ambientales.

## Decisión

- El cuidado clásico se aplica en `src/game/care.ts` por minuto simulado,
  con PRNG semillado para la enfermedad.
- Las llamadas de cuidado se generan cuando un stat cruza umbral; expiran a
  los 15 min simulados y cuentan un care mistake.
- El diario usa plantillas sin horas (regex `^[a-z_]+$`).
- El estado de ánimo se deriva de `getMood` considerando el flag `enfermo`.
- El sonido base es un beep de Web Audio, respetando `prefers-reduced-motion`.
- El memorial se muestra al morir con resumen y exportación del cerebro.

## Consecuencias

- Mayor fidelidad al Tamagotchi clásico sin añadir LLM.
- Reproducibilidad de simulaciones mantenida (PRNG semillado).
- Cobertura y arneses añadidos (V8, umbral 80 %).
EOF