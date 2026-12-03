import { getMood } from '../game/mood';
import type { Pet as PetType } from '../types';

export function Pet({ pet }: { pet: PetType }) {
  const mood = getMood(pet);
  const face: Record<string, string> = {
    idle: '•‿•',
    feliz: '^‿^',
    triste: '•︵•',
    durmiendo: '-‿- zZ',
    enfermo: '×‿×',
    muerto: '✝',
  };
  return (
    <div className="pet-wrap">
      <div className="pet-blob" data-mood={mood}>
        <div className="pet-eyes">{face[mood]}</div>
      </div>
      <div className="pet-name">
        {pet.nombre} · {pet.stage}
      </div>
    </div>
  );
}
