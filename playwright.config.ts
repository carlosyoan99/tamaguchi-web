import { defineConfig, devices } from '@playwright/test';

/**
 * Firefox de Playwright se descarga en CI (`npx playwright install firefox`).
 * En laptops con la descarga bloqueada se puede reutilizar un binario local:
 *   PLAYWRIGHT_FIREFOX_EXECUTABLE=/ruta/a/firefox npx playwright test --project=firefox
 */
const firefoxExecutable = process.env.PLAYWRIGHT_FIREFOX_EXECUTABLE;
/**
 * En runners sin GPU (GitHub Actions) Firefox necesita WebGL por software
 * (Mesa llvmpipe) y permisos explícitos para crear el contexto.
 * Se activa con PLAYWRIGHT_SOFTWARE_WEBGL=1 y LIBGL_ALWAYS_SOFTWARE=1.
 */
const softwareWebgl = process.env.PLAYWRIGHT_SOFTWARE_WEBGL === '1';
const firefoxUserPrefs = softwareWebgl
  ? {
      'webgl.force-enabled': true,
      'gfx.webrender.software': true,
      'layers.acceleration.disabled': true,
    }
  : undefined;

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90_000,
  retries: 0,
  use: {
    baseURL: 'http://127.0.0.1:4175',
    headless: true,
  },
  projects: [
    {
      name: 'firefox',
      use: {
        ...devices['Desktop Firefox'],
        launchOptions: firefoxExecutable ? { executablePath: firefoxExecutable } : undefined,
        firefoxUserPrefs,
      },
    },
  ],
  webServer: {
    command: 'npm run build && npm run preview -- --host 127.0.0.1 --port 4175 --strictPort',
    url: 'http://127.0.0.1:4175',
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
