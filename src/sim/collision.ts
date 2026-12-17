export interface CircleObstacle { x: number; z: number; r: number; kind?: 'circle'; }
export interface BoxObstacle { x: number; z: number; hw: number; hd: number; kind: 'box'; }
export type Obstacle = CircleObstacle | BoxObstacle;

export function resolveCollisions2D(
  pos: { x: number; z: number },
  obstacles: Obstacle[],
  radius: number,
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
  iterations = 3,
): { x: number; z: number } {
  let x = pos.x;
  let z = pos.z;
  for (let iter = 0; iter < iterations; iter++) {
    for (const ob of obstacles) {
      if ((ob as BoxObstacle).kind === 'box') {
        const b = ob as BoxObstacle;
        const cx = Math.max(b.x - b.hw, Math.min(b.x + b.hw, x));
        const cz = Math.max(b.z - b.hd, Math.min(b.z + b.hd, z));
        let dx = x - cx;
        let dz = z - cz;
        let dist = Math.hypot(dx, dz);
        const minD = radius;
        if (dist < minD) {
          if (dist < 0.0001) {
            // inside box center: push out by nearest axis
            const left = Math.abs(x - (b.x - b.hw));
            const right = Math.abs((b.x + b.hw) - x);
            const down = Math.abs(z - (b.z - b.hd));
            const up = Math.abs((b.z + b.hd) - z);
            const m = Math.min(left, right, down, up);
            if (m === left) x = b.x - b.hw - minD;
            else if (m === right) x = b.x + b.hw + minD;
            else if (m === down) z = b.z - b.hd - minD;
            else z = b.z + b.hd + minD;
          } else {
            const push = (minD - dist);
            x += (dx / dist) * push;
            z += (dz / dist) * push;
          }
        }
      } else {
        const c = ob as CircleObstacle;
        const dx = x - c.x;
        const dz = z - c.z;
        const dist = Math.hypot(dx, dz);
        const minD = c.r + radius;
        if (dist < minD) {
          if (dist > 0.0001) {
            const push = (minD - dist);
            x += (dx / dist) * push;
            z += (dz / dist) * push;
          } else {
            x += minD;
          }
        }
      }
    }
    x = Math.max(bounds.minX, Math.min(bounds.maxX, x));
    z = Math.max(bounds.minZ, Math.min(bounds.maxZ, z));
  }
  return { x, z };
}

export const SCENE_BOUNDS = { minX: -32.6, maxX: 32.6, minZ: -24.6, maxZ: 24.6 } as const;
export const SCENE_FENCE_OBSTACLES: Obstacle[] = [
  { kind: 'box', x: -33.6, z: 0, hw: 0.3, hd: 26.5 },
  { kind: 'box', x:  33.6, z: 0, hw: 0.3, hd: 26.5 },
  { kind: 'box', x: 0, z: -25.6, hw: 34.5, hd: 0.3 },
  { kind: 'box', x: 0, z:  25.6, hw: 34.5, hd: 0.3 },
];

export function resolveSceneStep(
  pos: { x: number; z: number },
  others: Array<{ x: number; z: number }>,
  obstacles: Obstacle[],
): { x: number; z: number } {
  let x = pos.x;
  let z = pos.z;
  // P5/colisiones: solo los obstáculos cercanos pueden empujar en este paso.
  // Evita recorrer cientos de colisionadores por animal y frame.
  const nearby = obstacles.filter((ob) => {
    if (ob.kind === 'box') {
      const dx = Math.max(ob.x - ob.hw - x, 0, x - (ob.x + ob.hw));
      const dz = Math.max(ob.z - ob.hd - z, 0, z - (ob.z + ob.hd));
      return dx * dx + dz * dz < 6.25; // margen 2.5
    }
    const dx = x - ob.x;
    const dz = z - ob.z;
    const reach = ob.r + 2.5;
    return dx * dx + dz * dz < reach * reach;
  });
  // Varias pasadas: en zonas densas un obstáculo puede empujar hacia otro.
  // Se itera hasta estabilizar (o agotar el límite) para no dejar penetraciones
  // transitorias visibles en el render.
  for (let iter = 0; iter < 4; iter++) {
    const beforeX = x;
    const beforeZ = z;
    for (const other of others) {
      const ox = x - other.x;
      const oz = z - other.z;
      const dd = Math.hypot(ox, oz);
      const minD = 0.8;
      if (dd > 0.001 && dd < minD) {
        const push = (minD - dd) * 0.32;
        x += (ox / dd) * push;
        z += (oz / dd) * push;
      } else if (dd <= 0.001) {
        x += 0.03;
      }
    }
    const solved = resolveCollisions2D({ x, z }, nearby, 0.5, SCENE_BOUNDS, 10);
    x = solved.x;
    z = solved.z;
    if (Math.abs(x - beforeX) < 1e-6 && Math.abs(z - beforeZ) < 1e-6) break;
  }
  return { x, z };
}
