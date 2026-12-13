/**
 * LOD visual por distancia 3D. No reduce la simulación: un animal lejano sigue
 * decidiendo y aprendiendo en el Worker.
 */
export const ANIMAL_LOD_DISTANCES = {
  /** LOD 0: modelo completo, animación y sombra. */
  full: 18,
  /** LOD 1: menos detalle, sin sombra individual. */
  mid: 34,
  /** LOD 2: silueta, sin animación. */
  far: 48,
} as const;

export type AnimalLodLevel = 0 | 1 | 2 | 3;

export interface AnimalLodFlags {
  visible: boolean;
  animated: boolean;
  ears: boolean;
  legs: boolean;
  shadow: boolean;
}

export function animalLodLevel(distance: number, pinned = false): AnimalLodLevel {
  if (pinned) return 0;
  if (!Number.isFinite(distance)) return 2;
  if (distance <= ANIMAL_LOD_DISTANCES.full) return 0;
  if (distance <= ANIMAL_LOD_DISTANCES.mid) return 1;
  if (distance <= ANIMAL_LOD_DISTANCES.far) return 2;
  return 3;
}

export function animalLodFlags(level: AnimalLodLevel): AnimalLodFlags {
  switch (level) {
    case 0:
      return { visible: true, animated: true, ears: true, legs: true, shadow: true };
    case 1:
      return { visible: true, animated: true, ears: true, legs: false, shadow: false };
    case 2:
      return { visible: true, animated: false, ears: false, legs: false, shadow: false };
    default:
      return { visible: false, animated: false, ears: false, legs: false, shadow: false };
  }
}

/** Frecuencia de actualización visual por nivel (0 = no se actualiza). */
export function animalLodAnimationStep(level: AnimalLodLevel): number {
  if (level === 0) return 1;
  if (level === 1) return 2;
  return 0;
}
