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
| Revisión manual/E2E | Pendiente (sin navegador; CDN de Playwright bloqueado) |

## Reglas

- Cierre solo con las condiciones verdes de `versions/x.y.z.md` §8 y del plan de reconciliación.
- v0.7/v0.8 no bloquean 1.0: son líneas posteriores u opt-in.
- Sin telemetría, sin backend obligatorio, sin LLM hasta 1.0.
- Español fuente de verdad; inglés espejo a partir de v0.2.0.
