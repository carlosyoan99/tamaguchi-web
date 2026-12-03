import { Icon, type IconName } from './Icon';
import type { Pet } from '../types';

interface Props {
  pet: Pet;
}

export function Needs({ pet }: Props) {
  const s = pet.stats;
  const needs = (
    [
      { key: 'hambre', label: 'Parece tener hambre', icon: 'food' },
      { key: 'sed', label: 'Busca agua', icon: 'water' },
      { key: 'energia', label: 'Se le ve cansado', icon: 'energy' },
      { key: 'higiene', label: 'Necesita limpieza', icon: 'hygiene' },
      { key: 'felicidad', label: 'Pide cariño', icon: 'heart' },
    ] as { key: string; label: string; icon: IconName }[]
  ).filter((n) => {
    const value = s[n.key as keyof typeof s];
    if (n.key === 'hambre' || n.key === 'sed') return value > 60;
    return value < 35;
  });

  return (
    <div className="needs" aria-live="polite">
      <p className="needs-title">Lo que intuyes</p>
      {pet.pideAtencion && (
        <p className="needs-attention">
          <Icon name="pet" size={14} /> Te está buscando
        </p>
      )}
      {pet.llamadaActiva && (
        <p className="needs-attention">
          <Icon name="heart" size={14} /> Llamada: {pet.llamadaActiva.tipo} (quedan{' '}
          {Math.max(0, pet.llamadaActiva.expiraMinutos - pet.edadMinutos)} min)
        </p>
      )}
      {needs.length > 0 ? (
        <ul className="needs-list">
          {needs.map((n) => (
            <li key={n.key} className="need-chip">
              <Icon name={n.icon} size={14} />
              {n.label}
            </li>
          ))}
        </ul>
      ) : (
        <p className="needs-ok">Parece estar bien… por ahora.</p>
      )}
      {(pet.comidaEnPlato < 20 || pet.aguaEnPlato < 20) && (
        <p className="needs-hint">
          {pet.comidaEnPlato < 20 && 'El comedero está casi vacío. '}
          {pet.aguaEnPlato < 20 && 'El bebedero está casi vacío. '}
          Alimenta o da agua para rellenarlos.
        </p>
      )}
      {pet.popo > 60 && (
        <p className="needs-hint">Hay popó acumulado. Limpia su zona.</p>
      )}
      {pet.enfermo && <p className="needs-hint">Parece enfermo. Limpia y alimenta.</p>}
      <p className="needs-hint">
        Cambia a modo números con el botón del encabezado cuando quieras.
      </p>
    </div>
  );
}
