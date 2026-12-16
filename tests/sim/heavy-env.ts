/**
 * Pruebas pesadas (multi-semilla / multi-día / 100 animales).
 *
 * En local se omiten por defecto para no bloquear laptops modestas; GitHub
 * Actions las ejecuta con `HEAVY_TESTS=1` (ver .github/workflows/heavy.yml).
 */
export const HEAVY_TESTS = process.env.HEAVY_TESTS === '1';
