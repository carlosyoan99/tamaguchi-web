# ADR 0002 — Red neuronal propia (sin librerías ML)

- **Estado**: aceptado.
- **Contexto**: se necesita un cerebro inspeccionable, exportable y testeable.
- **Decisión**: implementar una MLP 16-16-12-7 con backprop por SGD, PRNG
  semillado y serialización JSON. Sin TensorFlow/ONNX.
- **Consecuencias**: control total, bundle pequeño, reproducibilidad por seed.
  El coste es mantener el código de entrenamiento propio.
EOF