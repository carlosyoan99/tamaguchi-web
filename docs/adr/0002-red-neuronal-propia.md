# ADR 0002 — Red neuronal propia (sin librerías ML)

- **Estado**: aceptado.
- **Contexto**: se necesita un cerebro inspeccionable, exportable y testeable.
- **Decisión**: implementar una MLP propia, con pesos en JSON y PRNG semillado.
  Sin TensorFlow/ONNX. La topología original era 16-16-12-7; el código actual
  usa **10-8-8** en `src/sim/neural.ts`, con una red por animal.
- **Consecuencias**: control total, bundle pequeño, reproducibilidad por seed.
  El coste es mantener el código de entrenamiento propio.
- **Actualización 1.3.0**: la red no elige la acción. Da un sesgo a la IA de
  utilidad, que sigue protegiendo las necesidades. La migración a 20-24-22 está
  planificada para v1.3.1 y conservará los pesos antiguos.
