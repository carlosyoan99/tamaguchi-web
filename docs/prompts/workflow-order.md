### 14\. Orden recomendado de utilización

| Orden | Prompt      | Cuándo utilizarlo          |
| ----- | ----------- | -------------------------- |
| 1     | Master      | Al iniciar el proyecto     |
| 2     | Auditoría   | Antes de cada fase         |
| 3     | Fase 1      | Motor de simulación        |
| 4     | Fase 2      | Inteligencia artificial    |
| 5     | Fase 3      | Genética y reproducción    |
| 6     | Fase 4      | Ecosistema                 |
| 7     | Fase 5      | Clima y adaptación         |
| 8     | Fase 6      | Mundo y modelos 3D         |
| 9     | Fase 7      | Evolución                  |
| 10    | Fase 8      | Optimización               |
| 11    | Calidad     | Después de cada fase       |
| 12    | Integración | Entre fases y al finalizar |

### Mi recomendación de trabajo

Trabajaría con esta secuencia:

* Entregar el código fuente al agente.

* Introducir el prompt maestro.

* Ejecutar la auditoría de la fase correspondiente.

* Revisar el plan técnico.

* Autorizar la implementación.

* Ejecutar pruebas y revisión de calidad.

* Corregir errores antes de avanzar.

No permitas que el agente implemente una fase nueva mientras existan errores críticos en la anterior.

Una consideración adicional: los objetivos de 200, 500 y 1.000 animales deben ser niveles de benchmark, no garantías de rendimiento. El hardware determinará los resultados.

Mi recomendación es mantener estos prompts como documentación permanente del repositorio, por ejemplo:

```text
docs/
└── development/
    ├── MASTER_PROMPT.md
    ├── PHASE_01_ENGINE.md
    ├── PHASE_02_AI.md
    ├── PHASE_03_GENETICS.md
    ├── PHASE_04_ECOSYSTEM.md
    ├── PHASE_05_CLIMATE.md
    ├── PHASE_06_3D_WORLD.md
    ├── PHASE_07_EVOLUTION.md
    ├── PHASE_08_OPTIMIZATION.md
    └── QUALITY_ASSURANCE.md
```

Así tendremos una hoja de ruta técnica verificable y evitaremos que el desarrollo pierda coherencia conforme crezca Tamaguchi Mundo.
