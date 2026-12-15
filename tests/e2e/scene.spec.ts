import { test, expect } from '@playwright/test';

test('escena 3D real en navegador (Firefox) no presenta penetraciones tras N frames', async ({ page }) => {
  await page.goto('/');
  // espera a que la escena 3D esté lista
  await page.waitForFunction(() => (window as any).__tamaScene?.ready === true, null, { timeout: 30_000 });
  // deja correr frames reales
  await page.waitForTimeout(4000);
  const data = await page.evaluate(() => {
    const api = (window as any).__tamaScene;
    const positions = api.getPositions();
    const bounds = api.getBounds();
    const penetraciones = api.checkPenetrations(0.45);
    let fuera = 0;
    for (const p of positions) {
      if (p.x < bounds.minX - 0.01 || p.x > bounds.maxX + 0.01 || p.z < bounds.minZ - 0.01 || p.z > bounds.maxZ + 0.01) fuera++;
    }
    return { count: positions.length, penetraciones, fuera, obstacleCount: api.getObstacleCount() };
  });
  console.log('scene-smoke', data);
  expect(data.count).toBeGreaterThan(0);
  expect(data.obstacleCount).toBeGreaterThan(0);
  expect(data.fuera).toBe(0);
  expect(data.penetraciones).toBe(0);
});
