# Guía del laboratorio

## Qué es

Cada animal tiene una red neuronal propia de tres capas (10 entradas, 8 neuronas
ocultas y 8 salidas). La red no decide sola: da un sesgo a la IA de utilidad. La
utilidad sigue cuidando el hambre, la sed, el sueño y la seguridad.

La semilla del mundo es fija, así que la misma partida da el mismo resultado.

## Pestaña «red»

Abre un animal y entra en la pestaña **red**. Muestra las 8 salidas de su red:
comer, beber, dormir, socializar, explorar, cazar, cuidar y pelear.

- Un valor alto significa que la red empuja esa acción.
- La utilidad puede seguir eligiendo otra acción si una necesidad es urgente.
- Dos animales de la misma especie tienen redes distintas desde el nacimiento.

## Pestaña «decisión»

Muestra la última decisión del animal y la puntuación de cada acción candidata.
Sirve para ver por qué eligió esa acción.

## Pestaña «memoria»

Lista los recuerdos recientes con día, tipo e impacto. Algunos guardan la
posición 3D donde ocurrió el suceso.

## Percepción

El inspector muestra cuántos animales ve, oye y huele, y el radio de cada
sentido. La vista usa línea de visión: el terreno y las cuevas tapan.

## Administración

En modo administrar puedes:

- curar o alimentar a un animal, o a todos;
- cambiar reglas del mundo: agresividad, escasez, natalidad y clima;
- cambiar la hora y avanzar un día;
- guardar, exportar e importar la partida;
- reiniciar el mundo con otra semilla.

## Velocidad

×1, ×10 y ×60. A ×60 un minuto real equivale a una hora simulada. No se persiste
entre sesiones.

## Rendimiento

En modo administrar la barra muestra FPS, llamadas de dibujo, animales visibles,
animales con modelo GLB y el reparto por LOD visual.

El LOD visual no reduce la inteligencia: un animal lejano sigue decidiendo y
aprendiendo en el Worker.
