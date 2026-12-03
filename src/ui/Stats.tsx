import { Icon, type IconName } from './Icon';
import type { Pet } from '../types';

const STATS: { key: keyof Pet['stats']; label: string; icon: IconName }[] = [
  { key: 'hambre', label: 'Hambre', icon: 'food' },
  { key: 'sed', label: 'Sed', icon: 'water' },
  { key: 'energia', label: 'Energía', icon: 'energy' },
  { key: 'higiene', label: 'Higiene', icon: 'hygiene' },
  { key: 'felicidad', label: 'Felicidad', icon: 'heart' },
  { key: 'salud', label: 'Salud', icon: 'health' },
];

export function Stats({ pet }: { pet: Pet }) {
  return (
    <div className="stats">
      {STATS.map(({ key, label, icon }) => {
        const value = pet.stats[key];
        const bad = key === 'hambre' || key === 'sed' ? value > 70 : value < 30;
        return (
          <div key={key} className="stat">
            <span className="stat-label">
              <Icon name={icon} />
              {label}
            </span>
            <div className="bar">
              <div className={bad ? 'fill bad' : 'fill'} style={{ width: `${value}%` }} />
            </div>
          </div>
        );
      })}

      <div className="plates">
        <div className="stat">
          <span className="stat-label">
            <Icon name="food" />
            Comedero
            <small>{Math.round(pet.comidaEnPlato)}%</small>
          </span>
          <div className="bar">
            <div className="fill food" style={{ width: `${Math.max(2, pet.comidaEnPlato)}%` }} />
          </div>
        </div>
        <div className="stat">
          <span className="stat-label">
            <Icon name="water" />
            Bebedero
            <small>{Math.round(pet.aguaEnPlato)}%</small>
          </span>
          <div className="bar">
            <div className="fill water" style={{ width: `${Math.max(2, pet.aguaEnPlato)}%` }} />
          </div>
        </div>
      </div>
    </div>
  );
}
