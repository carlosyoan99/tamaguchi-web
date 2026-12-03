# ADR 0003 — Tiempo real con resto y catch-up acotado

- **Estado**: aceptado.
- **Contexto**: el reloj no asume 1 s exacto; el navegador puede pausar tabs.
- **Decisión**: acumulador de resto en minutos simulados; catch-up al volver
  con tope de 72 h simuladas y protección de salud (offlineProtection).
- **Consecuencias**: sin deriva acumulada; no se mata al pet por una pestaña
  cerrada largo tiempo.
EOF