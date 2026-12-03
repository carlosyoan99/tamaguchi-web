import type { Pet } from '../types';

const LABELS: Record<string, string> = {
  hambre: '🍖 Hambre',
  sed: '💧 Sed',
  energia: '⚡ Energía',
  higiene: '🧼 Higiene',
  felicidad: '❤️ Felicidad',
  salud: '✚ Salud',
};

export function Stats({ pet }: { pet: Pet }) {
  return (
    <div className="stats">
      {(Object.keys(LABELS) as (keyof typeof pet.stats)[]).map((k) => {
        const v = pet.stats[k];
        const bad = k === 'hambre' || k === 'sed' ? v > 70 : v < 30;
        return (
          <div key={k} className="stat">
            <span>{LABELS[k]}</span>
            <div className="bar">
              <div className={bad ? 'fill bad' : 'fill'} style={{ width: `${v}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
