# ADR 0009 — Despliegue en GitHub Pages con base relativa

- **Estado**: aceptado.
- **Contexto**: demo estática sin backend; subruta del repositorio desconocida.
- **Decisión**: `base: './'` en Vite; workflow con `npm test`, build y
  `deploy-pages`. PWA instalable a partir de v0.3.0.
- **Consecuencias**: la demo funciona en cualquier subruta; sin service worker
  hasta v0.3.0.
EOF