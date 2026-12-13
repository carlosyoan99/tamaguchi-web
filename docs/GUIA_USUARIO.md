# Guía de usuario

> Documento histórico de la mascota clásica (hasta v1.1). El producto actual es
> Tamaguchi Mundo (v1.3.0): la guía vigente es `README.md` y
> `docs/versions/1.3.0.md`.

## Cómo jugar

1. Abre la demo. La primera vez te preguntará **Números o Misterio**.
2. Cuida a tu mascota: hambre, sed, energía, higiene, felicidad y salud.
3. Acciones: alimentar, dar agua, jugar, limpiar, acariciar, dormir/despertar,
   dar snack, reprender, encender/apagar la luz y responder llamadas.
4. El tiempo pasa aunque cierres la pestaña: al volver se simula el catch-up
   (máx. 72 h simuladas, con protección de salud).
5. Si descuidas a tu mascota durante 12 h simuladas, muere por negligencia.
   A los 55–60 días muere por vejez. La muerte es permanente.

La pantalla principal está organizada en pestañas para no amontonar sistemas:

- **Mascota**: sprite, estado vivo/memorial.
- **Cuidado**: stats o pistas y acciones del dueño.
- **Juegos**: minijuegos, visibles solo al abrir esta pestaña.
- **Tienda**: comida, juguetes, medicina y decoración.
- **Familia**: segunda mascota, vínculo, herencia y crianza.
- **Cerebro**: hábitos, métricas y laboratorio.
- **Memorial**: resumen y exportación al morir.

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

## Sistemas clásicos (v0.2.0)

- **Popó**: se acumula; límpiala con «Limpiar».
- **Luz**: enciéndela/apágala; de noche conviene apagar para dormir.
- **Enfermedad**: aparece con higiene baja y popó alto; limpia y alimenta.
- **Snacks**: suben felicidad y hambre, pero más de 3 al día cuenta como error.
- **Peso y disciplina**: se derivan del cuidado y la educación.
- **Llamadas de cuidado**: el pet te busca; responde en 15 min simulados o
  cuenta como *care mistake*.
- **Pistas (modo misterio)**: comedero/bebedero, popó, enfermedad y llamadas.
- **Diario**: registro vago por plantillas, sin horas.
- **Sonido**: beep al pedir atención (respeta `prefers-reduced-motion`).
- **Memorial**: al morir se muestra un resumen y puedes exportar el cerebro.

## Tienda, decoración y logros (v0.4.0)

- En **Tienda** puedes comprar comida premium, snacks, juguetes con durabilidad,
  medicina y decoración. Desde el inventario usas comida, snacks, medicina y
  juguetes; la medicina solo actúa si la mascota está enferma y los juguetes
  pierden durabilidad.
- Las decoraciones colocadas dan un bono pasivo de felicidad/energía aplicado
  cada minuto simulado, con techo para no sustituir al cuidado.
- Los logros se desbloquean al cumplir condiciones (monedas, edad, cuidados,
  compras, decoración, minijuegos y supervivencia) y dan +20 monedas.
- El **calendario** permite activar el modo vacaciones desde la tienda: el
  decaimiento se reduce al 30 % mientras dura.
- El **memorial** conserva hasta 20 entradas de mascotas fallecidas.

## Minijuegos (v0.3.0)

- **Atrapa el snack**: pulsa el snack antes de que se escape.
- **Piedra, papel o tijera**: gana para llevarte monedas.
- Hay un máximo de 3 partidas por día simulado.
- Solo se muestran al abrir la pestaña **Juegos**.

## Segunda mascota y vínculo (v0.5.0)

- Puedes tener hasta **2 mascotas activas**.
- En **Familia** adoptas una segunda mascota y eliges perro o gato.
- El vínculo va de −100 a +100: “Jugar juntas” lo sube +5; las peleas por
  escasez lo bajan automáticamente cuando falta comida o agua.
- En la pestaña **Mascota** el hábitat muestra todas las mascotas, su zona,
  posición y vínculo. También verás jugar, pelear o acurrucarse sin que
  intervengas.
- Las mascotas se imitan entre sí (peso 0.3) y el cerebro de cada una es
  independiente.
- Si una mascota muere, su entrada pasa al memorial.

## Crianza y herencia (v0.6.0)

- Para criar necesitas dos mascotas **adultas**, vínculo ≥ 60, salud ≥ 70 y
  comedero/bebedero con al menos 20. La pestaña Familia muestra qué falta.
- El porcentaje de herencia (0–100 %) controla cuánto pesa el cerebro de los
  padres frente al ruido/mutación; también se hereda hasta un 10 % del replay.
- La cría hereda rasgos con mutación y guarda los nombres de sus padres.
- La especie de la cría se decide de forma reproducible a partir de la semilla.
- La cría ocupa el segundo espacio activo; puedes cambiar de mascota desde la
  misma pestaña.

## Atajos

- `Ctrl + Shift + D` alterna el modo debug (muestra el vector de estado).

## Import/export

- **Cerebro**: botón «Exportar JSON» / «Importar JSON» en el laboratorio. El
  import valida topología, dimensiones, NaN y replay; rechaza lo inválido.
- **Partida completa**: en **Tienda → Partida completa** puedes exportar un
  JSON con checksum o importarlo. Antes de reemplazar la partida actual se
  guarda una copia de la anterior; un checksum alterado se rechaza.
- Dexie/IndexedDB es la copia principal (seis tablas y copia rotativa);
  localStorage es la caché de arranque. Se guarda cada 10 s, al cerrar la
  pestaña y tras acciones importantes.
