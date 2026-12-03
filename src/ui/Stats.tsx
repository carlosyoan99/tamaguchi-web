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

      <div className="classic-stats">
        <div className="stat">
          <span className="stat-label">
            <Icon name="hygiene" />
            Popó
            <small>{Math.round(pet.popo)}%</small>
          </span>
          <div className="bar">
            <div className="fill" style={{ width: `${Math.max(2, pet.popo)}%` }} />
          </div>
        </div>
        <div className="stat">
          <span className="stat-label">
            <Icon name="health" />
            Peso
            <small>{Math.round(pet.peso)}</small>
          </span>
          <div className="bar">
            <div className="fill" style={{ width: `${pet.peso}%` }} />
          </div>
        </div>
        <div className="stat">
          <span className="stat-label">
            <Icon name="heart" />
            Disciplina
            <small>{Math.round(pet.disciplina)}</small>
          </span>
          <div className="bar">
            <div className="fill" style={{ width: `${pet.disciplina}%` }} />
          </div>
        </div>
      </div>

      <div className="status-row">
        {pet.enfermo && <span className="status-chip bad">Enfermo</span>}
        <span className="status-chip">
          Luz: {pet.luzEncendida ? 'encendida' : 'apagada'}
        </span>
        {pet.llamadaActiva && (
          <span className="status-chip warn">
            Llamada: {pet.llamadaActiva.tipo} (expira en{' '}
            {Math.max(0, pet.llamadaActiva.expiraMinutos - pet.edadMinutos)} min)
          </span>
        )}
        {pet.careMistakes > 0 && (
          <span className="status-chip">Care mistakes: {pet.careMistakes}</span>
        )}
      </div>

      {pet.diario.length > 0 && (
        <div className="diary">
          <p className="diary-title">Diario</p>
          <ul>
            {pet.diario
              .slice(-5)
              .reverse()
              .map((e, i) => (
                <li key={i}>{e.plantilla}</li>
              ))}
          </ul>
        </div>
      )}
    </div>
  );
}
