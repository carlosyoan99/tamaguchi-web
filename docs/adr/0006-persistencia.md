# ADR 0006 — Persistencia en localStorage con migraciones en cadena

- **Estado**: aceptado.
- **Contexto**: partidas de v0.1 con topología 14; cambios de esquema.
- **Decisión**: guardado versionado (`schemaVersion`), migración en cadena,
  escritura a lo sumo cada 10 s salvo fuerza. v0.1 descarta pesos; v1 conserva
  cerebro y añade modo de visualización.
- **Consecuencias**: sin pérdida de partida entre versiones; Dexie a partir de
  v0.4.0.
EOF