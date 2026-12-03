import type { Pet, Stats } from '../types';

const DECAY_PER_HOUR: Record<keyof Stats, number> = {
  hambre: +4,
  sed: +6,
  energia: -3,
  higiene: -2,
  felicidad: -1.5,
  salud: 0,
};

export function applyDecay(pet: Pet, simMinutes: number) {
  const h = simMinutes / 60;
  const s = pet.stats;
  s.hambre = Math.min(100, s.hambre + DECAY_PER_HOUR.hambre * h);
  s.sed = Math.min(100, s.sed + DECAY_PER_HOUR.sed * h);
  s.energia = Math.max(0, s.energia + DECAY_PER_HOUR.energia * h);
  s.higiene = Math.max(0, s.higiene + DECAY_PER_HOUR.higiene * h);
  s.felicidad = Math.max(0, s.felicidad + DECAY_PER_HOUR.felicidad * h);

  // salud decae si algún stat crítico
  const criticos = [s.hambre > 85, s.sed > 85, s.higiene < 20, s.energia < 10].filter(
    Boolean,
  ).length;
  if (criticos > 0) s.salud = Math.max(0, s.salud - criticos * 0.5 * h);
  else s.salud = Math.min(100, s.salud + 0.3 * h);

  // clamps
  Object.keys(s).forEach((k) => {
    const key = k as keyof Stats;
    s[key] = Math.max(0, Math.min(100, s[key]));
  });
}
