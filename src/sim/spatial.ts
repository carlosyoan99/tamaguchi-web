import type { LocationId } from './types';

export interface SpatialItem {
  id: string;
  locationId: LocationId;
  x: number;
  y: number;
  z: number;
}

/**
 * Grid espacial simple por locación + celdas 3D.
 * Reduce comparaciones O(n²) al consultar vecinos cercanos.
 */
export class SpatialHashGrid {
  private readonly cellSize: number;
  private readonly cells = new Map<string, string[]>();
  private readonly items = new Map<string, SpatialItem>();

  constructor(cellSize = 4) {
    this.cellSize = Math.max(0.5, cellSize);
  }

  clear(): void {
    this.cells.clear();
    this.items.clear();
  }

  private key(x: number, y: number, z: number): string {
    const cs = this.cellSize;
    const cx = Math.floor(x / cs);
    const cy = Math.floor(y / cs);
    const cz = Math.floor(z / cs);
    return `${cx}:${cy}:${cz}`;
  }

  insert(item: SpatialItem): void {
    this.items.set(item.id, item);
    const k = this.key(item.x, item.y, item.z);
    const bucket = this.cells.get(k);
    if (bucket) bucket.push(item.id);
    else this.cells.set(k, [item.id]);
  }

  rebuild(items: Iterable<SpatialItem>): void {
    this.clear();
    for (const item of items) this.insert(item);
  }

  update(item: SpatialItem): void {
    this.remove(item.id);
    this.insert(item);
  }

  remove(id: string): void {
    const existing = this.items.get(id);
    if (!existing) return;
    const k = this.key(existing.x, existing.y, existing.z);
    const bucket = this.cells.get(k);
    if (bucket) {
      const idx = bucket.indexOf(id);
      if (idx >= 0) bucket.splice(idx, 1);
      if (bucket.length === 0) this.cells.delete(k);
    }
    this.items.delete(id);
  }

  get(id: string): SpatialItem | undefined {
    return this.items.get(id);
  }

  /** Consulta vecinos por radio euclídeo. Incluye la propia entidad si está en rango. */
  queryRadius(x: number, y: number, z: number, radius: number): SpatialItem[] {
    const cs = this.cellSize;
    const r = Math.max(0, radius);
    const minX = Math.floor((x - r) / cs);
    const maxX = Math.floor((x + r) / cs);
    const minY = Math.floor((y - r) / cs);
    const maxY = Math.floor((y + r) / cs);
    const minZ = Math.floor((z - r) / cs);
    const maxZ = Math.floor((z + r) / cs);
    const out: SpatialItem[] = [];
    const r2 = r * r;
    for (let cx = minX; cx <= maxX; cx++) {
      for (let cy = minY; cy <= maxY; cy++) {
        for (let cz = minZ; cz <= maxZ; cz++) {
          const bucket = this.cells.get(`${cx}:${cy}:${cz}`);
          if (!bucket) continue;
          for (const id of bucket) {
            const item = this.items.get(id);
            if (!item) continue;
            const dx = item.x - x;
            const dy = item.y - y;
            const dz = item.z - z;
            if (dx * dx + dy * dy + dz * dz <= r2) out.push(item);
          }
        }
      }
    }
    return out;
  }

  /** Consulta por misma locación (útil para reglas sociales/locales). */
  queryLocation(locationId: LocationId): SpatialItem[] {
    const out: SpatialItem[] = [];
    for (const item of this.items.values()) {
      if (item.locationId === locationId) out.push(item);
    }
    return out;
  }

  size(): number {
    return this.items.size;
  }
}
