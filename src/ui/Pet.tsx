import { getMood } from '../game/mood';
import type { Pet as PetType } from '../types';

const BODY: Record<string, string> = {
  idle: '#7c6af7',
  feliz: '#5fb878',
  triste: '#6a6a8a',
  durmiendo: '#8a8ab0',
  enfermo: '#a05a5a',
  muerto: '#4a4a4a',
};

export function Pet({ pet }: { pet: PetType }) {
  const mood = getMood(pet);
  const body = BODY[mood] ?? BODY.idle;

  return (
    <div className="pet-wrap">
      <svg
        className="pet-sprite"
        viewBox="0 0 32 32"
        width="96"
        height="96"
        aria-label={`${pet.nombre}, ${mood}`}
        role="img"
      >
        {/* cuerpo */}
        <rect x="6" y="8" width="20" height="18" rx="6" fill={body} />
        {/* ojos */}
        {mood === 'durmiendo' && (
          <>
            <rect x="10" y="15" width="4" height="2" fill="#1a1a2e" />
            <rect x="18" y="15" width="4" height="2" fill="#1a1a2e" />
          </>
        )}
        {mood === 'enfermo' || mood === 'muerto' ? (
          <>
            <path d="M10 14l4 4M14 14l-4 4" stroke="#1a1a2e" strokeWidth="1.5" />
            <path d="M18 14l4 4M22 14l-4 4" stroke="#1a1a2e" strokeWidth="1.5" />
          </>
        ) : mood !== 'durmiendo' ? (
          <>
            <circle cx="12" cy="15" r="2" fill="#1a1a2e" />
            <circle cx="20" cy="15" r="2" fill="#1a1a2e" />
          </>
        ) : null}
        {/* boca */}
        {mood === 'feliz' && <path d="M11 20q5 4 10 0" stroke="#1a1a2e" strokeWidth="1.5" fill="none" />}
        {mood === 'triste' && <path d="M11 22q5-4 10 0" stroke="#1a1a2e" strokeWidth="1.5" fill="none" />}
        {mood === 'idle' && <rect x="12" y="20" width="8" height="2" fill="#1a1a2e" />}
        {mood === 'enfermo' && <path d="M12 21l8 0" stroke="#1a1a2e" strokeWidth="1.5" />}
        {mood === 'muerto' && <path d="M11 21l10 0" stroke="#1a1a2e" strokeWidth="2" />}
        {mood === 'durmiendo' && <text x="24" y="10" fontSize="6" fill="#1a1a2e">z</text>}
      </svg>
      <div className="pet-name">
        {pet.nombre} · {pet.stage}
      </div>
    </div>
  );
}
