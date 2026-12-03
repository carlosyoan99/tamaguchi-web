import { describe, expect, test } from 'vitest';
import { buyItem, useItem, findItem, SHOP_ITEMS } from '../../src/game/shop';
import type { InventoryItem } from '../../src/types';

describe('tienda: compra atómica', () => {
  test('comprar con monedas suficientes descuenta y añade inventario', () => {
    const inv: InventoryItem[] = [];
    const res = buyItem(20, 'snack', inv);
    expect(res.ok).toBe(true);
    expect(res.monedas).toBe(17);
    expect(res.inventario).toHaveLength(1);
    expect(res.inventario[0].id).toBe('snack');
  });

  test('comprar sin monedas no modifica inventario', () => {
    const inv: InventoryItem[] = [];
    const res = buyItem(1, 'snack', inv);
    expect(res.ok).toBe(false);
    expect(res.reason).toBe('sin_monedas');
    expect(res.monedas).toBe(1);
    expect(res.inventario).toHaveLength(0);
  });

  test('comprar item desconocido falla', () => {
    const res = buyItem(10, 'no_existe', []);
    expect(res.ok).toBe(false);
    expect(res.reason).toBe('desconocido');
  });

  test('durabilidad se asigna según item', () => {
    const item = findItem('juguete_pelota');
    expect(item?.durabilidad).toBe(5);
    const res = buyItem(100, 'juguete_pelota', []);
    expect(res.inventario[0].durabilidad).toBe(5);
  });
});

describe('tienda: durabilidad', () => {
  test('usar juguete reduce durabilidad', () => {
    const inv: InventoryItem[] = [{ id: 'juguete_pelota', durabilidad: 2 }];
    const nuevo = useItem(inv, 'juguete_pelota');
    expect(nuevo).toHaveLength(1);
    expect(nuevo[0].durabilidad).toBe(1);
  });

  test('usar juguete con durabilidad 1 lo elimina', () => {
    const inv: InventoryItem[] = [{ id: 'juguete_pelota', durabilidad: 1 }];
    const nuevo = useItem(inv, 'juguete_pelota');
    expect(nuevo).toHaveLength(0);
  });

  test('hay al menos 8 items en la tienda', () => {
    expect(SHOP_ITEMS.length).toBeGreaterThanOrEqual(8);
  });
});
