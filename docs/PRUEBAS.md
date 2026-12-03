# Pruebas

## Comandos

```bash
npm test            # vitest run (83 pruebas)
npm run test:watch  # modo watch
npm run build       # tsc -b && vite build
npm run lint        # oxlint
npm run sim         # (pendiente) arnés de simulación
```

## Estructura

- `tests/unit/` — módulos aislados (brain, engine, stats, lifecycle, time,
  storage, actions, store, brain-io, habits, metrics, lab).
- `tests/property/` — propiedades con fast-check (stats, time, prng).
- `tests/sim/` — simulación 100 semillas × 54 días.

## Umbrales (objetivo de cierre)

- Cobertura de líneas ≥ 90 % en `src/ai` y `src/game`; ≥ 80 % global.
- Suite en ≤ 65 s en CI (hoy ~7 s).
- Gate de simulación: 100 semillas × 54 días sin muerte por negligencia con
  recursos, sin NaN.
- Test de hábito reproducible por semilla.

## Fixtures

- `tests/fixtures/save-v0.1.json` — partida real de v0.1 para migración.

## Notas

- ESLint no está disponible; el linter oficial es oxlint.
- Prettier 3.10.1 disponible de forma global.
- No hay navegador en el entorno de desarrollo; la UI no se verifica
  visualmente de forma automatizada.
EOF