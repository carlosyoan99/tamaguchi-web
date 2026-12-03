# ADR 0007 — PRNG semillado (mulberry32) para reproducibilidad

- **Estado**: aceptado.
- **Contexto**: las pruebas de aprendizaje y simulación deben ser reproducibles.
- **Decisión**: todo RNG viene de `mulberry32(seed)`; el cerebro y el motor
  reciben su RNG inyectado. fast-check para propiedades.
- **Consecuencias**: tests deterministas por seed; la simulación de 100 semillas
  es reproducible.
EOF