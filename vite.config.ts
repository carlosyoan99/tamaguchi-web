import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "media-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ');

// https://vite.dev/config/
export default defineConfig({
  // Rutas relativas para que la demo funcione en GitHub Pages
  // (subruta del repositorio) sin conocer el nombre del repo.
  base: './',
  build: {
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'three';
          if (id.includes('node_modules/react-dom') || id.includes('node_modules/react')) return 'react';
        },
      },
    },
  },
  plugins: [
    react(),
    {
      name: 'csp-local',
      apply: 'build',
      transformIndexHtml(html) {
        return html.replace(
          '<head>',
          `<head>\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`,
        );
      },
    },
  ],
  server: {
    host: 'localhost',
    port: 5173,
    strictPort: true,
  },
});
