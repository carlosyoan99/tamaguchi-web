# ADR 0001 — Stack: Vite + React + TypeScript + Zustand

- **Estado**: aceptado.
- **Contexto**: mascota virtual local-first, sin backend, bundle pequeño.
- **Decisión**: Vite 8, React 19, TypeScript strict, Zustand 5 para el estado
  global, Vitest para pruebas.
- **Consecuencias**: build rápido, tipado fuerte, estado simple sin boilerplate.
  Sin SSR ni framework full-stack; despliegue estático en GitHub Pages.
EOF