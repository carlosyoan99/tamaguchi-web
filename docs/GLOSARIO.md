# Glosario

- **Blob**: la mascota virtual del jugador.
- **Care mistake**: error de cuidado que afecta la evolución (v0.2.0).
- **Replay buffer**: cola de experiencias (estado, acción, peso) usada para
  entrenar la red; capacidad 500.
- **Imitación**: aprendizaje supervisado a partir de acciones del dueño.
- **Instinto**: reglas de supervivencia que tienen prioridad sobre la red.
- **Epsilon**: probabilidad de exploración aleatoria.
- **Top-1 imitando**: porcentaje de experiencias en las que el argmax de la red
  coincide con la acción del dueño.
- **Entropía**: incertidumbre de la política; 0 segura, 1 uniforme.
- **Hábito**: acción más frecuente en un contexto dado del replay.
- **Catch-up**: simulación del tiempo transcurrido con la pestaña cerrada.
- **Negligencia**: muerte por 12 h simuladas sin cuidados.
- **Vejez**: muerte natural entre los 55 y 60 días.
- **Modo números/misterio**: formas de ver el estado de la mascota.
- **Laboratorio**: panel para inspeccionar y manipular el cerebro.
- **Memorial**: registro de mascotas fallecidas (v0.4.0).
- **Seed**: semilla PRNG del cerebro; determina el comportamiento inicial.
EOF