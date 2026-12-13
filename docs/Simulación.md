Procesó durante 1m 4s

### Diseño técnico de implementación — Tamaguchi Mundo 1.3

Decisiones de arquitectura definidas

La dirección del proyecto queda establecida así:

| Decisión           | Arquitectura                                |
| ------------------ | ------------------------------------------- |
| Visualización      | Low-poly estilizado                         |
| Modelos            | GLB propios + GLB externos                  |
| Inteligencia       | Aprendizaje individual + evolución genética |
| Población objetivo | 50–200 animales                             |
| Motor 3D           | Three.js                                    |
| Simulación         | Web Worker                                  |
| Persistencia       | IndexedDB + localStorage                    |
| Aprendizaje        | JavaScript, sin dependencias de ML          |
| Reproducibilidad   | PRNG determinista                           |

No cambiaría React, Zustand, Three.js ni la arquitectura del Worker. El proyecto ya tiene los componentes fundamentales. La intervención debe concentrarse en ampliar los módulos existentes y establecer contratos claros entre simulación, aprendizaje y representación visual.

Hay una cuestión que quiero dejar explícita: el código actual tiene una red 10-8-8, mientras que varios documentos todavía describen una red 16-16-12-7. La primera tarea será reconciliar esa documentación con el código real. No conviene seguir desarrollando sobre especificaciones contradictorias.

### 1\. Arquitectura general propuesta

```mermaid

flowchart TB
    UI["React / WorldPanel"] --> STORE["Zustand / Store"]
    STORE --> WORKER["Tick Worker"]
    WORKER --> WORLD["World Engine"]
    WORLD --> DECISION["Sistema de decisiones"]
    DECISION --> UTILITY["Utility AI"]
    DECISION --> BRAIN["Red neuronal individual"]
    BRAIN --> LEARNING["Aprendizaje por refuerzo"]
    LEARNING --> FITNESS["Fitness evolutivo"]
    FITNESS --> GENETICS["Herencia y mutación"]
    GENETICS --> WORLD
    WORLD --> PERSIST["IndexedDB / Save"]
    WORLD --> SNAPSHOT["World Snapshot"]
    SNAPSHOT --> THREE["Three.js"]
    THREE --> LOADER["Animal Model Loader"]
    LOADER --> GLB["Modelos GLB"]
    THREE --> ANIM["Animal Animator"]
```

La separación fundamental será:

* `sim/`: comportamiento, inteligencia, genética y aprendizaje.

* `ui/3d/`: modelos, animaciones, materiales y optimización visual.

* `storage/`: migración y persistencia.

* `tests/`: pruebas de simulación, aprendizaje, modelos y rendimiento.

El motor de simulación no debe importar Three.js. La inteligencia no debe depender de la escena gráfica.

Esto permite ejecutar miles de ticks sin necesidad de renderizar la escena.

### 2\. Sistema de modelos 3D

### 2.1. Catálogo de modelos

Actualmente `catalog.ts` define las ocho especies, incluyendo sus características biológicas.

Ampliaría `SpeciesInfo` para incorporar una configuración visual:

```ts
export interface AnimalVisualInfo {
  model: string;
  fallback: 'procedural' | 'placeholder';
  scale: number;
  animations: {
    idle: string;
    walk: string;
    run: string;
    eat: string;
    sleep: string;
    social: string;
    attack: string;
    death: string;
  };
  locomotion: 'ground' | 'fly' | 'swim';
}
```

Cada especie tendrá su configuración visual independiente.

Ejemplo conceptual:

```ts
const ANIMAL_VISUALS = {
  conejo: {
    model: '/assets/animals/rabbit.glb',
    fallback: 'procedural',
    scale: 0.8,
    locomotion: 'ground'
  },

  buho: {
    model: '/assets/animals/owl.glb',
    fallback: 'procedural',
    scale: 0.9,
    locomotion: 'fly'
  }
};
```

La configuración definitiva debe contener las ocho especies.

### 2.2. Estructura de recursos

```text

public/
  assets/
    animals/
      rabbit.glb
      deer.glb
      wolf.glb
      fox.glb
      beaver.glb
      owl.glb
      raccoon.glb
      bear.glb

    environment/
      trees.glb
      rocks.glb
      vegetation.glb

    manifest.json

src/
  ui/
    3d/
      AnimalModelLoader.ts
      AnimalFactory.ts
      AnimalAnimator.ts
      AnimalLOD.ts
      AnimalMaterials.ts
      AnimalFallback.ts
```

Utilizaría un manifiesto de recursos para controlar:

* Modelo de cada especie.

* Versión del recurso.

* Fuente y licencia.

* Animaciones disponibles.

* Escala y orientación.

* Estado de carga.

Para los modelos externos, conservaría autoría, URL de origen y licencia. No asumiría que un modelo gratuito permite redistribución.

### 2.3. Carga de modelos

Implementaría `AnimalModelLoader` utilizando `GLTFLoader`.

Su responsabilidad sería:

* Cargar cada especie una sola vez.

* Conservar el GLTF original en caché.

* Crear clones independientes para los animales.

* Compartir geometrías y texturas cuando sea posible.

* Utilizar `SkeletonUtils.clone()` en modelos con esqueleto.

* Activar el modelo procedural si falla la carga.

No cargaría un GLB cada vez que nace un animal.

Tampoco introduciría React Three Fiber: la escena actual utiliza Three.js directamente y no necesita otra capa de abstracción.

### 2.4. Animaciones

El estado visual debe derivarse de `animal.accion`, no de una inteligencia independiente.

| Acción simulada | Animación visual |
| --------------- | ---------------- |
| comer           | Eat              |
| beber           | Drink            |
| dormir          | Sleep            |
| descansar       | Idle             |
| explorar        | Walk / Look      |
| deambular       | Walk             |
| cazar           | Run / Attack     |
| pelear          | Attack           |
| socializar      | Social           |
| cuidar          | Care             |
| esconderse      | Hide             |
| cortejar        | Social           |

El `AnimalAnimator` utilizará `AnimationMixer` y transiciones mediante `crossFadeTo()`.

Para las acciones sin animación específica se utilizará una animación compatible, sin inventar comportamientos visuales que contradigan el estado de la simulación.

### 2.5. Optimización para 200 animales

Actualmente el proyecto desactiva ciertos detalles cuando supera 60 animales. También limita las sombras dinámicas.

Para el objetivo de 50–200 animales, implementaría tres niveles:

LOD 0 — Cercano

Completo

![Cute Cartoon Deer Rigged  - Superhive (formerly Blender Market)](https://images.openai.com/static-rsc-4/MCzmr-d5-hRTDXmu-IY__BTbQ8o_j-Bveb6CkbGhLxNSB5xV02EtRupFpbTJ2LcDLeYBn9UoyfwIXTVkpDAsn_2djGE7utvIQk4z7mAw7DztKO1qvnlmAdWv8Y5wVFrjfOhm4c-Vr4BbhYSvByO2w12nI8JJTWp3Tmu4poVGKhkY4Wt-dDEYWwgaBqpq3GYi?purpose=fullsize)

* Modelo GLB completo.

* Animación esquelética.

* Sombras y detalles.

* Interacción y selección.

    LOD 1 — Intermedio

    Reducido

    ![3D Cute cube deer :: Behance](https://images.openai.com/static-rsc-4/5ROb_iBA8S_L69HNJjwqaoXVmpvwquV_gJZT50mqXaHQ0LBWw7k5YJAma7JDxUo0IQbBSHIbGM3SUZFYH1Ea9LvoiFbh___BJWC9g8Z1DloI2ieGCmKf9tM3B0ZDWVgOsoAxiAmwYScGyzRDd1u1pCCk8fc-GMa99QrDB3WNGV1Odkm07INF9r0LLnqc1Ob8?purpose=fullsize)

* Menos geometría.

* Animaciones simplificadas.

* Sin sombras individuales.

* Menor frecuencia de actualización.

    LOD 2 — Lejano

    Ligero

    ![Everything official promotional image - MobyGames](https://images.openai.com/static-rsc-4/p03ZmFRlcNcNul2eWEUKS9tzMhHUQbF7FbKBrmtyzF4F0Zf2FogoPQ_Hjb0GfI-t34aSMGzQyIb63plSAAoXnDVz6PXaSYo0PN8yZXueKl7HV8ftBp81__-dm_XSjIom0LzilTan7i5lgqFOhUzn9ZqqB36rWsLU2I24Xirkwg6JdWKdm7ZUhH4b9iUuBe1C?purpose=fullsize)

* Silueta o modelo de baja complejidad.

* Sin esqueleto activo.

* Sin animaciones costosas.

* Actualización visual reducida.

Una consideración: no usaría `InstancedMesh` indiscriminadamente para todos los animales, porque los modelos con esqueletos y animaciones individuales necesitan un tratamiento distinto.

La optimización se basará en distancia, visibilidad, selección y actividad.

También corregiría el problema actual de los materiales compartidos: las variaciones de salud, embarazo y apariencia deben ser independientes por animal.

### 3\. Nueva arquitectura de inteligencia híbrida

Esta es la modificación más importante del proyecto.

Actualmente:

* `scoreActions()` calcula la utilidad clásica.

* `brainInputsFor()` genera diez entradas.

* `evaluateBrain()` produce ocho salidas.

* Las salidas neuronales modifican las puntuaciones clásicas mediante un sesgo de hasta aproximadamente diez puntos.

* `chooseAction()` introduce una pequeña variación determinista.

Conservaría este sistema como base, pero ampliaría la capacidad de aprendizaje.

### 3.1. Arquitectura neuronal propuesta

### 20 → 24 → 22

Una red neuronal independiente por animal

20 entradas

Necesidades, salud, percepción, memoria, entorno, genética y personalidad.

24 neuronas ocultas

Procesamiento de información mediante `tanh`.

22 salidas

Una puntuación neuronal para cada acción de `SimActionId`.

Las veinte entradas iniciales serían:

| N.º | Entrada              | Origen        |
| --- | -------------------- | ------------- |
| 1   | Hambre               | Necesidades   |
| 2   | Sed                  | Necesidades   |
| 3   | Sueño                | Necesidades   |
| 4   | Inseguridad          | Necesidades   |
| 5   | Necesidad social     | Necesidades   |
| 6   | Salud                | Estado físico |
| 7   | Curiosidad           | Personalidad  |
| 8   | Agresividad          | Personalidad  |
| 9   | Sociabilidad         | Personalidad  |
| 10  | Noche                | Mundo         |
| 11  | Fatiga               | Salud         |
| 12  | Dolor                | Salud         |
| 13  | Heridas              | Salud         |
| 14  | Empatía              | Personalidad  |
| 15  | Prudencia            | Personalidad  |
| 16  | Diligencia           | Personalidad  |
| 17  | Recursos disponibles | Entorno       |
| 18  | Riesgo local         | Entorno       |
| 19  | Amenazas percibidas  | Percepción    |
| 20  | Experiencia reciente | Memoria       |

Las entradas deben normalizarse consistentemente. Por ejemplo, una variable expresada en el intervalo -100 a 100 necesita una transformación diferente de otra expresada en 0 a 100.

La entrada de experiencia reciente no será simplemente un contador de recuerdos: representará información agregada relevante para la decisión actual.

### 3.2. Las 22 salidas

La red debe contemplar todas las acciones existentes:

```ts
export const BRAIN_OUTPUTS = [
  'comer',
  'beber',
  'dormir',
  'descansar',
  'recolectar',
  'cazar',
  'construir',
  'socializar',
  'jugar',
  'cuidar',
  'curar',
  'ensenar',
  'cortejar',
  'pelear',
  'robar',
  'intercambiar',
  'esconderse',
  'defender',
  'pedir_ayuda',
  'mediar',
  'explorar',
  'deambular'
] as const;
```

La red no podrá forzar acciones ilegales o imposibles. Si un animal no puede realizar una acción, el motor clásico la excluirá de los candidatos.

### 3.3. Cómo combinar ambas inteligencias

No eliminaría `scoreActions()`.

Propongo:

S(a)=U(a)+\\lambda Q(a)

Donde:

* : utilidad clásica de la acción.

* : preferencia neuronal aprendida.

* : intensidad de influencia neuronal.

Antes de combinarlas, normalizaría las puntuaciones clásicas entre los candidatos disponibles.

Esto es importante porque las puntuaciones de utilidad actuales tienen escalas diferentes y pueden alcanzar valores bastante superiores a los sesgos neuronales.

La red debe influir sin anular las necesidades biológicas.

### 4\. Aprendizaje individual mediante recompensas

Implementaría un aprendizaje por refuerzo ligero, basado en actualización temporal de valores Q mediante retropropagación.

No utilizaría TensorFlow, ONNX ni servicios externos.

### 4.1. Ciclo de aprendizaje

```mermaid

flowchart TD
    A["Animal percibe entorno"] --> B["Construye vector de 20 entradas"]
    B --> C["Evalúa acciones disponibles"]
    C --> D["Utility AI + red neuronal"]
    D --> E["Selecciona acción"]
    E --> F["Guarda estado y acción pendiente"]
    F --> G["Ejecuta acción"]
    G --> H["Evalúa consecuencias"]
    H --> I["Calcula recompensa"]
    I --> J["Observa nuevo estado"]
    J --> K["Actualiza red mediante TD"]
    K --> B
```

Ejemplo:

Un conejo detecta hambre y alimento en la pradera.

* Decide comer.

* Consume alimento.

* Su hambre disminuye.

* Recibe una recompensa positiva.

* Se actualizan los pesos relacionados con esa decisión.

En otro escenario, un animal decide explorar cuando está agotado y termina sin conseguir recursos. La recompensa puede ser negativa si la decisión empeora su estado.

### 4.2. Función de recompensa

No utilizaría una recompensa basada exclusivamente en supervivencia.

Propondría:

R =
w_1\\Delta N +
w_2\\Delta H +
w_3G +
w_4S -
w_5D

Donde:

* : mejora de necesidades.

* : mejora de salud.

* : éxito de la acción.

* : resultado social o reproductivo.

* : daño o consecuencias negativas.

Los pesos deben ser configurables y las recompensas deben limitarse para evitar que una sola consecuencia domine todo el aprendizaje.

Ejemplos:

| Experiencia                          | Recompensa      |
| ------------------------------------ | --------------- |
| Comer y reducir hambre               | Positiva        |
| Beber y reducir sed                  | Positiva        |
| Encontrar alimento                   | Positiva        |
| Ayudar a una cría                    | Positiva        |
| Defenderse de una amenaza            | Positiva        |
| Explorar sin resultado repetidamente | Baja o negativa |
| Sufrir daño evitable                 | Negativa        |
| Desperdiciar recursos                | Negativa        |

La recompensa debe calcularse cuando termina la acción, no cada frame de renderizado.

### 4.3. Estado de aprendizaje por animal

Ampliaría `Animal` con un estado persistente:

```ts
export interface BrainLearningState {
  pending: {
    inputs: number[];
    action: SimActionId;
    reward: number;
    elapsedTicks: number;
  } | null;

  totalUpdates: number;
  totalReward: number;
  averageReward: number;
  learningRate: number;
  fitness: number;
}
```

El estado pendiente permite recordar qué información originó la decisión y actualizar la red cuando conocemos el resultado.

No guardaría historiales ilimitados de experiencias. Para una población de 200 animales utilizaría un pequeño buffer circular de experiencias recientes, con capacidad configurable y límites de memoria.

### 4.4. Actualización neuronal

La actualización se basaría en el error temporal:

\\delta =
r+\\gamma\\max Q(s',a')-Q(s,a)

Donde:

* : recompensa obtenida.

* : descuento de recompensas futuras.

* : nuevo estado.

* : siguiente acción válida.

* : valor neuronal estimado.

Los pesos se actualizarían mediante gradientes, con:

* Learning rate reducido.

* Gradient clipping.

* Límite de pesos.

* Validación de valores finitos.

* Actualizaciones al terminar acciones.

* PRNG semillado cuando haya aleatoriedad.

Esto evitará actualizaciones inestables.

Una advertencia: Q-learning con una red pequeña no garantiza convergencia en un entorno multiagente cambiante. Por eso se debe evaluar experimentalmente frente al sistema clásico, no asumir que una red entrenada es automáticamente más inteligente.

### 5\. Evolución genética y aprendizaje híbrido

La evolución debe actuar en una escala diferente del aprendizaje individual.

Dos niveles de adaptación

Vida individual

Aprende mediante recompensas y experiencias.

Generaciones

Hereda y modifica parámetros neuronales.

### 5.1. Fitness individual

Ampliaría el registro de cada animal con una aptitud acumulada.

La aptitud debe considerar:

* Supervivencia.

* Eficiencia en alimentación.

* Salud.

* Adaptación al clima.

* Éxito reproductivo.

* Cuidado de descendientes.

* Relaciones sociales.

El fitness no debería ser una simple suma de recompensas, porque un animal con más tiempo de vida tendría más oportunidades de acumular puntos.

Utilizaría una media temporal normalizada y componentes separados.

### 5.2. Herencia neuronal

Actualmente `inheritBrain()` promedia los pesos de ambos progenitores y agrega una variación aleatoria.

Mantendría ese comportamiento inicialmente, pero incorporaría:

* Recombinación por bloques de pesos.

* Mutación adaptativa limitada.

* Protección frente a pesos extremos.

* Registro de generaciones.

* Comparación del rendimiento de descendientes.

La mutación no debe aumentar automáticamente porque un animal tenga mal rendimiento. Eso puede generar inestabilidad. Es preferible ajustar la tasa mediante límites y criterios evolutivos controlados.

### 5.3. Una regla importante

El aprendizaje individual debe transmitirse a la descendencia únicamente a través de los pesos que se decida heredar.

No copiaría directamente toda la memoria autobiográfica de los padres a los hijos.

La memoria episódica es individual; los pesos neuronales y rasgos genéticos son hereditarios dentro del modelo simulado.

### 6\. Compatibilidad y migración de partidas

Esta parte es crítica.

Actualmente `World` utiliza `version: 1` y `deserializeWorld()` rechaza cualquier versión diferente. Además, si el cerebro de un animal no es válido, genera uno nuevo.

Si cambiamos directamente la arquitectura neuronal, podríamos perder los cerebros que los usuarios ya tienen.

No haría eso.

### 6.1. Migración neuronal

La red antigua:

10 \\rightarrow 8 \\rightarrow 8

La nueva:

20 \\rightarrow 24 \\rightarrow 22

Implementaría `migrateBrainV1ToV2()`.

La estrategia sería:

* Crear una red nueva con pesos deterministas.

* Copiar las diez entradas originales.

* Conservar las ocho neuronas ocultas originales.

* Copiar las ocho salidas originales a sus acciones equivalentes.

* Inicializar las nuevas entradas, neuronas y salidas.

* Validar dimensiones y valores numéricos.

De esta manera, no empezamos desde cero: preservamos parte de la conducta neuronal que ya existía.

### 6.2. Versionado

Propongo:

| Elemento                | Versión               |
| ----------------------- | --------------------- |
| Mundo guardado          | 2                     |
| Cerebro                 | 2                     |
| Estado de aprendizaje   | 1                     |
| Contrato público de UI  | 1, mientras no cambie |
| Catálogo de recursos 3D | 1                     |

La versión del contrato público no tiene por qué coincidir con la versión de persistencia.

En `storage.ts` implementaría una cadena explícita de migraciones:

```ts
function migrateWorld(data: unknown): World | null {
  const version = readWorldVersion(data);

  switch (version) {
    case 1:
      return migrateWorldV1ToV2(data);

    case 2:
      return validateWorldV2(data);

    default:
      return null;
  }
}
```

También conservaría una copia de seguridad del guardado original antes de migrarlo.

### 7\. Modificaciones concretas por archivo

Esta sería la distribución de responsabilidades sobre tu código actual.

| Archivo                        | Modificación                                                     |
| ------------------------------ | ---------------------------------------------------------------- |
| src/sim/neural.ts              | Red 20-24-22, forward pass, backpropagation y migración neuronal |
| src/sim/world.ts               | Entradas, recompensas, entrenamiento y fitness                   |
| src/sim/types.ts               | Estado de aprendizaje y nueva versión de entidades               |
| src/sim/catalog.ts             | Metadatos visuales y locomoción                                  |
| src/sim/perception.ts          | Integración de amenazas y percepción en el estado neuronal       |
| src/sim/storage.ts             | Migración y validación                                           |
| src/sim/tick.worker.ts         | Ejecución determinista del aprendizaje                           |
| src/ui/WorldScene3D.tsx        | Integración del sistema de modelos                               |
| src/ui/3d/AnimalModelLoader.ts | Carga y caché de GLB                                             |
| src/ui/3d/AnimalAnimator.ts    | Animaciones                                                      |
| src/ui/3d/AnimalLOD.ts         | Niveles de detalle                                               |
| src/ui/3d/AnimalMaterials.ts   | Materiales y variaciones individuales                            |

Añadiría estos módulos:

```text

src/
  sim/
    neural/
      brain.ts
      inputs.ts
      rewards.ts
      trainer.ts
      genetics.ts
      migration.ts
      fitness.ts

  ui/
    3d/
      AnimalModelLoader.ts
      AnimalFactory.ts
      AnimalAnimator.ts
      AnimalLOD.ts
      AnimalMaterials.ts
      AnimalFallback.ts

  tests/
    sim/
      neural.test.ts
      learning.test.ts
      genetics.test.ts
      migration.test.ts

    ui/
      animal-models.test.ts
      animal-animation.test.ts
      animal-lod.test.ts
```

No es necesario mover todo el código actual a estos módulos en una sola operación. Se pueden introducir gradualmente y mantener temporalmente funciones de compatibilidad.

### 8\. Rendimiento y población

Para tu objetivo de 50–200 animales establecería presupuestos iniciales, que luego se medirán en dispositivos reales.

| Elemento               | Objetivo inicial         |
| ---------------------- | ------------------------ |
| Población              | 200 animales             |
| Redes neuronales       | 200 redes independientes |
| Entrenamiento          | Al completar acciones    |
| Buffer de experiencias | 16–32 por animal         |
| Modelos GLB            | Una carga por especie    |
| Renderizado            | LOD dinámico             |
| Sombras individuales   | Solo proximidad          |
| Actualización visual   | Independiente del tick   |
| Simulación             | Web Worker               |

Hay una distinción fundamental:

LOD visual no significa reducir la inteligencia del animal.

Un animal que está lejos de la cámara debe seguir tomando decisiones, buscando alimento, reproduciéndose y reaccionando a su entorno.

El LOD de simulación existente puede mantenerse, pero sus resultados deben evaluarse por separado del LOD gráfico. No conviene que un animal lejano tenga un comportamiento sistemáticamente peor.

También mediría:

* Tiempo promedio por tick.

* Tiempo del entrenamiento neuronal.

* Memoria consumida por los cerebros.

* Cantidad de draw calls.

* FPS con 50, 100 y 200 animales.

* Tiempo de carga de los ocho modelos.

### 9\. Pruebas de validación

El ZIP contiene dos archivos de pruebas de simulación y 39 llamadas `test()` identificables. La documentación que afirma 195 pruebas en 41 archivos no coincide con el contenido entregado.

No daría por cumplido ese número hasta reconciliar la documentación con el repositorio.

Ampliaría la suite de pruebas con los siguientes criterios:

### Red neuronal

* 20 entradas correctamente normalizadas.

* 22 salidas válidas.

* Sin NaN ni Infinity.

* Mismo resultado para la misma semilla.

* Actualización de pesos después de recibir una recompensa.

* No se actualizan pesos cuando no hay experiencia válida.

* El entrenamiento no produce pesos fuera de límites.

### Aprendizaje

* Comer con éxito puede reforzar la conducta.

* Las decisiones consideran el estado posterior.

* Las recompensas negativas no producen pesos inestables.

* El aprendizaje se conserva después de guardar y recargar.

* Los animales mantienen cerebros independientes.

### Genética

* Herencia de ambos progenitores.

* Mutaciones reproducibles con la misma semilla.

* Diversidad entre descendientes.

* Fitness normalizado.

* No hay transmisión accidental de recuerdos autobiográficos.

### Modelos 3D

* Las ocho especies cargan correctamente.

* Existe fallback si falta un modelo.

* No se duplica la carga de geometrías.

* Los materiales individuales no afectan a otros animales.

* Las animaciones corresponden a las acciones.

* Los recursos se liberan al desmontar la escena.

* El LOD funciona a 200 animales.

### Compatibilidad

* Se carga una partida 1.2.3.

* Se conservan los cerebros originales.

* Se conserva la genética.

* Se conservan las relaciones.

* Se conserva la memoria.

* Se puede guardar y recargar una partida nueva.

### 10\. Orden de implementación

No recomiendo desarrollar todos los sistemas simultáneamente. Haría cuatro entregas incrementales.

1.3.0 — Infraestructura y modelos

Primera entrega

* Corregir materiales compartidos.

* Implementar el cargador GLB.

* Integrar los ocho modelos con fallback.

* Implementar animaciones básicas.

* Añadir LOD de tres niveles.

* Corregir documentación.

1.3.1 — Inteligencia híbrida

* Migrar cerebros 10-8-8 a 20-24-22.

* Añadir entradas y salidas.

* Implementar recompensas.

* Añadir entrenamiento individual.

* Guardar estado de aprendizaje.

1.3.2 — Evolución genética

* Incorporar fitness.

* Mejorar recombinación.

* Controlar mutaciones.

* Evaluar adaptación entre generaciones.

1.3.3 — Optimización y validación

* Pruebas de 200 animales.

* Optimización WebGL.

* Pruebas de determinismo.

* Validación de partidas antiguas.

* Comparación experimental de inteligencias.

### 11\. Mi recomendación final

Hay tres decisiones de diseño que considero especialmente importantes:

Primera: conservar la IA de utilidad. La red neuronal debe aprender a mejorar las decisiones, no sustituir las reglas biológicas que mantienen coherente el ecosistema.

Segunda: separar completamente el aprendizaje de la representación gráfica. Un animal debe continuar aprendiendo aunque esté fuera de la cámara.

Tercera: preservar la continuidad genética. Si un animal ha vivido muchas generaciones dentro de un mundo, su cerebro y su linaje deben tener valor persistente.

El resultado que buscamos no es solamente tener ocho animales con modelos 3D atractivos. Es construir un ecosistema donde dos animales de la misma especie puedan desarrollar comportamientos diferentes por sus experiencias, personalidad y herencia.

### 12\. Siguiente paso: comenzar la implementación

Mi propuesta es empezar por la versión 1.3.0, con una modificación controlada del código fuente.

Antes de avanzar, hay una decisión adicional sobre el alcance de los modelos:

Modelos GLB

Preparar las ocho especies desde el inicio.

Implementar primero conejo, lobo y ciervo como prototipo.

Animaciones

Completa: caminar, correr, comer, dormir, atacar y socializar.

Básica: idle, caminar, correr y dormir inicialmente.

Entrega del código

Cambios incrementales sobre el proyecto actual, conservando su estructura.

Una nueva versión completa del proyecto en ZIP.

Definir implementación 1.3.0

Mi elección técnica sería: prototipo con tres especies, animaciones básicas y cambios incrementales. Una vez validado el cargador, los materiales, las animaciones y el rendimiento, extendería el sistema al resto de las especies. Esto reduce considerablemente el riesgo de introducir ocho modelos antes de comprobar que la arquitectura funciona.
