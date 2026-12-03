# Tamaguchi Web

Mascota virtual en pixel art con una red neuronal pequeña que vive en el
navegador y aprende hábitos de ti. El Blob sigue vivo entre visitas: si cierras
la pestaña, al volver ha pasado el tiempo.

Estado actual: **v0.2.1** (correcciones y completado de la v0.2.0). El plan de fases hasta
1.0 está en la documentación del proyecto.

## Stack

- Vite 8 + React 19 + TypeScript (`strict`)
- Zustand 5 para el estado; guardado propio versionado en localStorage
- Red neuronal 16-16-12-7 en TypeScript puro, sin dependencias
- Motor de ticks: 1 tick = 1 minuto simulado, con simulación offline
- Vitest + fast-check para las pruebas

## Comandos

```bash
npm install
npm run dev      # servidor de desarrollo
npm test         # pruebas (Vitest)
npm run build    # comprueba tipos y construye
npm run lint     # oxlint
```

## Cómo jugar

- **Alimentar / dar agua / jugar / limpiar / acariciar / dormir** cuidan al Blob
  y dan monedas (más monedas si es urgente).
- La red aprende de lo que haces y, cuando no estás, vive con lo aprendido.
- `Ctrl+Shift+D` o `?debug=1` abre el panel oculto: última decisión, salidas de
  la red, vector de estado, replay y entrenamientos.

## Documentación

- [`docs/README.md`](docs/README.md) — índice de la documentación.
- [`docs/ROADMAP.md`](docs/ROADMAP.md) — estado de las versiones.
- [`docs/DISENO.md`](docs/DISENO.md) — arquitectura, tiempo, stats, red y
  correcciones de la auditoría.
- [`docs/CHANGELOG.md`](docs/CHANGELOG.md) — historial de versiones.
- [`docs/GUIA_USUARIO.md`](docs/GUIA_USUARIO.md) y
  [`docs/GUIA_LABORATORIO.md`](docs/GUIA_LABORATORIO.md) — guías.
- [`docs/versions/`](docs/versions/) — un archivo por versión.

## Estructura

```
src/
├── ai/           neural-net.ts, brain.ts, instinct.ts, rng.ts
├── game/         engine.ts, state.ts, stats.ts, lifecycle.ts, mood.ts, time.ts
├── actions/      owner.ts, pet.ts
├── storage/      save.ts (esquema, migraciones, programador)
├── ui/           Pet, Stats, Actions, Needs, Onboarding, BrainPanel, Icon
├── store.ts      orquesta reloj, catch-up, persistencia y laboratorio
└── types.ts
tests/            unit, property, sim y fixtures
```
