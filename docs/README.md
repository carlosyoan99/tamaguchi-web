# Tamaguchi Web — Documentación

Tamaguchi Web es una mascota virtual que corre enteramente en el navegador. Su
cerebro es una red neuronal propia (16-16-12-7) que **aprende imitando los
cuidados del dueño**. No hay backend, no hay telemetría, todo es local.

## Cómo leer esta documentación

1. [`ROADMAP.md`](./ROADMAP.md) — estado de cada versión y enlaces.
2. [`versions/x.y.z.md`](./versions/) — fuente de verdad de una versión
   (objetivo, alcance, features, pruebas, criterios de salida).
3. [`GUIA_USUARIO.md`](./GUIA_USUARIO.md) y [`GUIA_LABORATORIO.md`](./GUIA_LABORATORIO.md)
   — cómo jugar y cómo usar el panel del cerebro.
4. [`ADR/`](./adr/) — decisiones técnicas y por qué.
5. [`PRUEBAS.md`](./PRUEBAS.md), [`REFERENCIAS.md`](./REFERENCIAS.md),
   [`GLOSARIO.md`](./GLOSARIO.md).

## Estado global

- Versión actual del código: **0.1.1** (en desarrollo, sin tag).
- v0.1.0: esqueleto inicial, commiteado y etiquetado.
- v0.1.1: correcciones de auditoría + laboratorio, panel de hábitos y
  onboarding (este trabajo).

## Reglas del proyecto

- Español como fuente de verdad; inglés como espejo a partir de v0.2.0.
- Un archivo por versión; `ROADMAP.md` solo resume y enlaza.
- Una versión solo se cierra cuando las seis condiciones de
  `docs/versions/x.y.z.md` §8 están verdes.
- Sin LLM en ningún punto hasta 1.0.
EOF