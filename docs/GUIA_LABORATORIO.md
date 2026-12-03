# Guía del laboratorio

## Qué es

El cerebro es una red 16-16-12-7 que aprende por imitación supervisada de las
acciones del dueño. El laboratorio permite inspeccionarla, manipularla y
compararla.

## Pesos

- Topología: 16 entradas, 16 ocultas, 12 ocultas, 7 salidas.
- Semilla PRNG visible; determinismo reproducible.
- Exportar: descarga `tamaguchi-brain-<semilla>.json` con schema, topología,
  seed, pesos, replay y contadores.
- Importar: valida dimensiones, finitud, replay (≤ 500) y acción en rango.
  Rechaza NaN, topologías incompatibles y replay demasiado grande.

## Forzar acciones

Ejecuta una acción del pet sin entrenar la red ni imitar. Útil para probar
reacciones y generar datos.

## Reiniciar cerebro

Crea una red nueva con otra semilla y vacía el replay y los hábitos, pero
conserva la partida (pet, monedas, tiempo).

## Velocidad

Multiplica el paso del tiempo solo en esta sesión: ×1, ×10, ×60. A ×60 un
minuto real equivale a una hora simulada. No se persiste entre sesiones.

## Comparación A/B

A es el cerebro en uso; B es una red nueva sin entrenar con otra semilla.
Ambos reciben el mismo estado actual y se muestran sus probabilidades por
acción. Botón «Nueva semilla B» para regenerar B.

## Hábitos

Agrupa el replay por contexto (franja horaria, hambre y energía) y muestra la
acción más frecuente con hits y confianza. Solo se listan contextos con al
menos 2 observaciones.

## Métricas

- Pérdida (cross-entropy media sobre muestra del replay).
- Acierto imitando (top-1).
- Entropía normalizada de la política (0 segura, 1 uniforme).
- Contadores instinto / red / exploración.
- Latencia última y media por decisión de red.
- Estabilidad: todos los pesos finitos (sin NaN).
EOF