# Tamaguchi Web

Mascota virtual en pixel art (fase 1: DOM + CSS) con un cerebro de red neuronal pequeño
que vive en el navegador.

## Stack

- Vite + React + TypeScript
- Zustand para el estado y la persistencia (localStorage)
- Red neuronal 14-16-12-7 en TypeScript puro (sin dependencias)
- Motor de ticks: 1 tick = 1 minuto simulado, con simulación de tiempo offline

## Comandos

```bash
npm install
npm run dev     # servidor de desarrollo
npm run build   # comprobación de tipos + build
npm run lint    # oxlint
```

## Modo debug

`Ctrl+Shift+D` (o el botón de debug) muestra el vector de estado de la red, las
probabilidades por acción, la última decisión y el tamaño del replay buffer.

## Estructura

```
src/
├── ai/          neural-net.ts, brain.ts, instinct.ts
├── game/        stats.ts, lifecycle.ts, mood.ts
├── ui/          Pet.tsx, Stats.tsx, Actions.tsx, DebugPanel.tsx
├── store.ts     estado + loop + persistencia
└── types.ts
```

## Historial

- **0.1.0** — Esqueleto jugable: Blob con 6 stats, ciclo de vida, red neuronal
  con imitación, modo debug y guardado local.
