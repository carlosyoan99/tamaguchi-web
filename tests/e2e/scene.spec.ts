import { test, expect } from '@playwright/test';

test('escena 3D real en navegador (Firefox) no presenta penetraciones tras N frames', async ({ page }) => {
  await page.goto('/');
  // espera a que la escena 3D esté lista
  await page.waitForFunction(() => (window as any).__tamaScene?.ready === true, null, { timeout: 60_000 });
  // deja correr frames reales y muestrea varios instantes (detecta penetraciones transitorias)
  await page.waitForTimeout(2000);
  let maxPenetraciones = 0;
  let maxFuera = 0;
  let last: { count: number; obstacleCount: number } = { count: 0, obstacleCount: 0 };
  for (let i = 0; i < 8; i++) {
    await page.waitForTimeout(400);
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
    maxPenetraciones = Math.max(maxPenetraciones, data.penetraciones);
    maxFuera = Math.max(maxFuera, data.fuera);
    last = { count: data.count, obstacleCount: data.obstacleCount };
  }
  if (maxPenetraciones > 0) {
    const details = await page.evaluate(() => (window as any).__tamaScene.getPenetrationDetails?.(0.45));
    console.log('penetration-details', details);
  }
  console.log('scene-smoke', { ...last, maxPenetraciones, maxFuera });
  expect(last.count).toBeGreaterThan(0);
  expect(last.obstacleCount).toBeGreaterThan(0);
  expect(maxFuera).toBe(0);
  expect(maxPenetraciones).toBe(0);
});
