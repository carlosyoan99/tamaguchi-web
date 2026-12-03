# Guía de usuario

## Cómo jugar

1. Abre la demo. La primera vez te preguntará **Números o Misterio**.
2. Cuida a tu Blob: hambre, sed, energía, higiene, felicidad y salud.
3. Acciones: alimentar, dar agua, jugar, limpiar, acariciar, dormir/despertar.
4. El tiempo pasa aunque cierres la pestaña: al volver se simula el catch-up
   (máx. 72 h simuladas, con protección de salud).
5. Si descuidas a tu mascota durante 12 h simuladas, muere por negligencia.
   A los 55–60 días muere por vejez. La muerte es permanente.

## Modos de visualización

- **Números**: barras y cifras para todos los stats y el comedero/bebedero.
- **Misterio**: sin cifras; interpreta gestos, peticiones y el entorno.
- Cambia cuando quieras con el botón del encabezado.

## Panel «Cerebro»

Tres pestañas:

- **Lo que he aprendido**: hábitos observados (contexto → acción, hits y confianza).
- **Métricas**: pérdida, acierto imitando, entropía, contadores, latencia,
  estabilidad.
- **Laboratorio**: pesos, export/import JSON, forzar acciones, reiniciar
  cerebro, velocidad ×1/×10/×60 y comparación A/B.

## Atajos

- `Ctrl + Shift + D` alterna el modo debug (muestra el vector de estado).

## Import/export

- **Cerebro**: botón «Exportar JSON» / «Importar JSON» en el laboratorio. El
  import valida topología, dimensiones, NaN y replay; rechaza lo inválido.
- **Partida**: se guarda automáticamente en `localStorage` cada 10 s y al
  cerrar la pestaña.
EOF