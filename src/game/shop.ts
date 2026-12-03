import type { InventoryItem } from '../types';

export interface ShopItem {
  id: string;
  nombre: string;
  precio: number;
  tipo: 'comida' | 'juguete' | 'decoracion' | 'medicina';
  durabilidad: number;
  descripcion: string;
}

export const SHOP_ITEMS: ShopItem[] = [
  { id: 'comida_premium', nombre: 'Comida premium', precio: 8, tipo: 'comida', durabilidad: 1, descripcion: 'Rellena el comedero y mejora la salud.' },
  { id: 'snack', nombre: 'Snack', precio: 3, tipo: 'comida', durabilidad: 1, descripcion: 'Premio rápido para el pet.' },
  { id: 'juguete_pelota', nombre: 'Pelota', precio: 12, tipo: 'juguete', durabilidad: 5, descripcion: 'Juguete con durabilidad limitada.' },
  { id: 'juguete_hueso', nombre: 'Hueso', precio: 15, tipo: 'juguete', durabilidad: 8, descripcion: 'Juguete duradero.' },
  { id: 'medicina', nombre: 'Medicina', precio: 20, tipo: 'medicina', durabilidad: 1, descripcion: 'Cura enfermedades.' },
  { id: 'decoracion_planta', nombre: 'Planta', precio: 10, tipo: 'decoracion', durabilidad: 999, descripcion: 'Decoración con bono pasivo.' },
  { id: 'decoracion_cuadro', nombre: 'Cuadro', precio: 14, tipo: 'decoracion', durabilidad: 999, descripcion: 'Decoración con bono pasivo.' },
  { id: 'decoracion_lampara', nombre: 'Lámpara', precio: 18, tipo: 'decoracion', durabilidad: 999, descripcion: 'Decoración con bono pasivo.' },
];

export function findItem(id: string): ShopItem | undefined {
  return SHOP_ITEMS.find((i) => i.id === id);
}

export function canAfford(monedas: number, precio: number): boolean {
  return monedas >= precio;
}

export interface BuyResult {
  ok: boolean;
  monedas: number;
  inventario: InventoryItem[];
  reason?: 'sin_monedas' | 'desconocido';
}

export function buyItem(
  monedas: number,
  itemId: string,
  inventario: InventoryItem[] = [],
): BuyResult {
  const item = findItem(itemId);
  if (!item) return { ok: false, monedas, inventario, reason: 'desconocido' };
  if (monedas < item.precio) return { ok: false, monedas, inventario, reason: 'sin_monedas' };
  const nuevoInventario = [...inventario, { id: itemId, durabilidad: item.durabilidad }];
  return { ok: true, monedas: monedas - item.precio, inventario: nuevoInventario };
}

/** Aplica el uso de un juguete: reduce durabilidad y elimina si llega a 0. */
export function useItem(inventario: InventoryItem[], itemId: string): InventoryItem[] {
  return inventario
    .map((it) => (it.id === itemId ? { ...it, durabilidad: it.durabilidad - 1 } : it))
    .filter((it) => !(it.id === itemId && it.durabilidad <= 0));
}

/** Alias en español. */
export const comprarItem = buyItem;
export const usarItem = useItem;
export const itemsTienda = SHOP_ITEMS;
