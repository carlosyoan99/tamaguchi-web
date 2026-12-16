import { defineConfig, devices } from '@playwright/test';

/**
 * Firefox de Playwright se descarga en CI (`npx playwright install firefox`).
 * En laptops con la descarga bloqueada se puede reutilizar un binario local:
 *   PLAYWRIGHT_FIREFOX_EXECUTABLE=/ruta/a/firefox npx playwright test --project=firefox
 */
const firefoxExecutable = process.env.PLAYWRIGHT_FIREFOX_EXECUTABLE;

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
