import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig({
  // Rutas relativas para que la demo funcione en GitHub Pages
  // (subruta del repositorio) sin conocer el nombre del repo.
  base: './',
  plugins: [react()],
});
