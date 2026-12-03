import { useGame } from '../store';
import { Icon, type IconName } from './Icon';

interface Action {
  key:
    | 'alimentar'
    | 'dar_agua'
    | 'jugar_con'
    | 'limpiar'
    | 'acariciar'
    | 'dormir_pet'
    | 'dar_snack'
    | 'reprender'
    | 'encender_luz'
    | 'apagar_luz'
    | 'responder_llamada';
  label: string;
  icon: IconName;
}

const ACTIONS: Action[] = [
  { key: 'alimentar', label: 'Alimentar', icon: 'food' },
  { key: 'dar_agua', label: 'Dar agua', icon: 'water' },
  { key: 'dar_snack', label: 'Snack', icon: 'food' },
  { key: 'jugar_con', label: 'Jugar', icon: 'play' },
  { key: 'limpiar', label: 'Limpiar', icon: 'hygiene' },
  { key: 'acariciar', label: 'Acariciar', icon: 'pet' },
  { key: 'reprender', label: 'Reprender', icon: 'health' },
  { key: 'dormir_pet', label: 'Dormir', icon: 'moon' },
  { key: 'encender_luz', label: 'Luz on', icon: 'energy' },
  { key: 'apagar_luz', label: 'Luz off', icon: 'moon' },
  { key: 'responder_llamada', label: 'Responder', icon: 'heart' },
];

export function Actions() {
  const apply = useGame((s) => s.applyOwnerAction);
  const pet = useGame((s) => s.pet);
  const dead = useGame((s) => !s.pet.viva);

  return (
    <div className="actions">
      {ACTIONS.map((a) => (
        <button key={a.key} disabled={dead} onClick={() => apply(a.key)} title={a.label}>
          <Icon name={a.icon} size={14} />
          <span>{a.label}</span>
        </button>
      ))}
      {pet.durmiendo && <p className="sleeping">Tu Blob está durmiendo…</p>}
    </div>
  );
}
