import { useGame } from '../store';
import type { OwnerAction } from '../types';

const ACTIONS: { key: OwnerAction; label: string }[] = [
  { key: 'alimentar', label: '🍖 Alimentar' },
  { key: 'dar_agua', label: '💧 Dar agua' },
  { key: 'jugar_con', label: '🎾 Jugar' },
  { key: 'limpiar', label: '🧼 Limpiar' },
  { key: 'acariciar', label: '🤚 Acariciar' },
  { key: 'dormir_pet', label: '🌙 Dormir' },
];

export function Actions() {
  const apply = useGame((s) => s.applyOwnerAction);
  const dead = useGame((s) => !s.pet.viva);
  return (
    <div className="actions">
      {ACTIONS.map((a) => (
        <button key={a.key} disabled={dead} onClick={() => apply(a.key)}>
          {a.label}
        </button>
      ))}
    </div>
  );
}
