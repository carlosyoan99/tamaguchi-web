import { useState } from 'react';
import { useGame } from '../store';
import { SHOP_ITEMS, buyItem, type ShopItem } from '../game/shop';
import { placeDecoration } from '../game/decoration';
import { Icon } from './Icon';

export function Shop() {
  const monedas = useGame((s) => s.monedas);
  const inventario = useGame((s) => s.inventario);
  const decoracion = useGame((s) => s.decoracion);
  const set = useGame.setState;
  const [msg, setMsg] = useState<string | null>(null);

  const comprar = (item: ShopItem) => {
    const state = useGame.getState();
    const res = buyItem(state.monedas, item.id, state.inventario);
    if (!res.ok) {
      setMsg(res.reason === 'sin_monedas' ? 'Sin monedas suficientes.' : 'Item desconocido.');
      return;
    }
    set({ monedas: res.monedas, inventario: res.inventario });
    if (item.tipo === 'decoracion') {
      set({ decoracion: placeDecoration(state.decoracion, item.id) });
    }
    setMsg(`Comprado: ${item.nombre}`);
  };

  return (
    <section className="shop" aria-labelledby="shop-title">
      <h3 id="shop-title">
        <Icon name="coin" size={16} /> Tienda
      </h3>
      <p className="lab-note">Monedas: {monedas}. Items: {inventario.length}.</p>
      <div className="lab-row" style={{ flexWrap: 'wrap' }}>
        {SHOP_ITEMS.map((item) => (
          <button
            key={item.id}
            className="chip"
            onClick={() => comprar(item)}
            disabled={monedas < item.precio}
            title={item.descripcion}
          >
            {item.nombre} ({item.precio})
          </button>
        ))}
      </div>
      {msg && <p className="lab-result ok">{msg}</p>}
      {decoracion.length > 0 && (
        <p className="lab-note">Decoración: {decoracion.join(', ')}</p>
      )}
    </section>
  );
}
