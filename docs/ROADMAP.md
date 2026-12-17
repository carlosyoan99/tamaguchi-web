# Roadmap

Fuente de verdad de cada versión: `docs/versions/x.y.z.md`.
Plan de reconciliación con el diseño original: [`PLAN_RECONCILIACION.md`](./PLAN_RECONCILIACION.md).

| Versión     | Nombre                          | Estado        | Enlace                            |
| ----------- | ------------------------------- | ------------- | --------------------------------- |
| v0.1.0      | Esqueleto                       | Cerrada       | [0.1.0.md](./versions/0.1.0.md)   |
| v0.1.1      | Correcciones + laboratorio      | Cerrada       | [0.1.1.md](./versions/0.1.1.md)   |
| v0.2.0      | Vida clásica y caja negra       | Cerrada (0.2.1) | [0.2.0.md](./versions/0.2.0.md) |
| v0.3.0      | Recompensa real, minijuegos, PWA | Cerrada (0.3.1) | [0.3.0.md](./versions/0.3.0.md) |
| v0.4.0      | Tienda, decoración, logros, Dexie | Cerrada (0.6.1) | [0.4.0.md](./versions/0.4.0.md) |
| v0.5.0      | Segunda mascota y vínculo       | Cerrada (0.6.1) | [0.5.0.md](./versions/0.5.0.md) |
| v0.6.0      | Crianza y herencia              | Cerrada (0.6.1) | [0.6.0.md](./versions/0.6.0.md) |
| v0.6.2      | Deuda funcional barata          | Implementada (E2E verificado) | [0.6.2.md](./versions/0.6.2.md)   |
| v0.9.0-beta | Candidata a 1.0                 | Implementada (E2E verificado) | [0.9.0-beta.md](./versions/0.9.0-beta.md) |
| v1.0.0      | Estable                         | Implementada (verificación final) | [1.0.0.md](./versions/1.0.0.md)   |
| v1.1.0      | Autonomía social                | Implementada | [1.1.0.md](./versions/1.1.0.md)   |
| v1.2.0      | Mundo: simulación de animales   | Implementada (2.5D) | [1.2.0.md](./versions/1.2.0.md)   |
| v1.2.3      | Mundo ampliado y clima          | Implementada | [1.2.3.md](./versions/1.2.3.md)   |
| v1.3.0      | Infraestructura 3D y modelos    | Implementada (8 especies) | [1.3.0.md](./versions/1.3.0.md)   |
| v1.3.1      | Cerebro 20-24-22 y entrenamiento | Implementada | [1.3.1.md](./versions/1.3.1.md)   |
| v1.3.2      | Fitness y recombinación | Implementada | [1.3.2.md](./versions/1.3.2.md)   |
| v1.3.3      | Validación y optimización | Implementada | [1.3.3.md](./versions/1.3.3.md)   |
| v1.3.4      | Historial, audio y UI | Implementada | [1.3.4.md](./versions/1.3.4.md)   |
| v1.4.0      | Supervivencia y adaptación | Cerrada | [1.4.0.md](./versions/1.4.0.md) |
| v1.4.1      | Auditoría de profundidad | Cerrada | [1.4.1.md](./versions/1.4.1.md) |
| v1.5.1      | Consolidación auditoría Evo2 | Cerrada | [1.5.1.md](./versions/1.5.1.md) |
| v1.5.2      | Cierre auditoría v1.5 | Cerrada | [1.5.2.md](./versions/1.5.2.md) |
| v1.5.3      | Comparador Fase 5 y docs | Cerrada | [1.5.3.md](./versions/1.5.3.md) |
| v1.6.0      | Rendimiento real, ecosistema e inteligencia | Planificada | [1.6.0.md](./versions/1.6.0.md) |
| v0.7.0      | Nube y social (opt-in)          | Post-1.0      | [0.7.0.md](./versions/0.7.0.md)   |
| v0.8.0      | i18n, a11y y audio              | Post-1.0      | [0.8.0.md](./versions/0.8.0.md)   |

## Línea 1.3

| Entrega | Contenido | Estado |
| --- | --- | --- |
| v1.3.0 | GLB, materiales, animaciones y LOD | Implementada (8 especies) |
| v1.3.1 | Cerebro 20-24-22, recompensas y entrenamiento | Implementada |
| v1.3.2 | Fitness, recombinación y mutación | Implementada |
| v1.3.3 | 200 animales, optimización y validación | Implementada |
| v1.3.4 | Historial completo, audio real y UI pantalla completa | Implementada |

## Línea 1.4–1.5
| Entrega | Contenido | Estado |
| --- | --- | --- |
| v1.4.0 | Memoria episódica, recursos dinámicos, planificación/replanificación, adaptación, señales locales y colisiones 3D | Cerrada |
| v1.4.1 | Pruebas de profundidad, agua/vegetación en UI, observación social acotada y saneo de storage | Cerrada |
| v1.5.1 | Auditoría Evo2 P1–P7: foco desacoplado, fitness heredado, replay TD, clima regional, relaciones dispersas, métricas honestas | Cerrada |
| v1.5.2 | TD social, reproducción real, colisiones robustas, benchmark 100–1000, CI/E2E Playwright+Firefox y evidencia pesada multi-semilla | Cerrada |
| v1.5.3 | Comparador determinista v1.5.1→actual, benchmark con memoria/latencia por tick y documentación alineada | Cerrada |

## Línea 1.6 (planificada)
| Entrega | Contenido | Estado |
| --- | --- | --- |
| v1.6.0 | Perfilado/render 1000 animales en navegador real, fluidez 3D, ecosistema/presas/migración, memoria de trabajo, evaluación aprendida-vs-baseline y limpieza de warnings | Planificada |

## Estado de v0.6.2 frente al cierre de reconciliación

| Condición | Estado |
| --- | --- |
| Identidad `PetId`, `activePetId` y cerebros por id | Verde |
| Dexie con seis tablas, copia rotativa y migración verificada | Verde |
| Vacaciones, decoración y logros integrados | Verde |
| Cría con requisitos y herencia de replay | Verde |
| Items consumibles, rasgos con efecto y export/import completo | Verde |
| Hábitat multi-mascota e interacción autónoma | Verde |
| Tests/build/lint | Verde |
| Cobertura lógica | Verde (81,65 % statements) |
| Revisión manual/E2E | Verde (Playwright+Firefox en CI desde 1.5.2) |

## Reglas

- Cierre solo con las condiciones verdes de `versions/x.y.z.md` §8 y del plan de reconciliación.
- v0.7/v0.8 no bloquean 1.0: son líneas posteriores u opt-in.
- Sin telemetría, sin backend obligatorio, sin LLM hasta 1.0.
- Español fuente de verdad; inglés espejo a partir de v0.2.0.
