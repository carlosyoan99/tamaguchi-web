import type { CareCallType, Pet } from '../types';

const DIARIO_MAX = 20;

export function pushDiario(pet: Pet, plantilla: string): void {
  pet.diario.push({ plantilla, edadMinutos: pet.edadMinutos });
  if (pet.diario.length > DIARIO_MAX) pet.diario.shift();
}

/** Acumulación de popó y peso por minuto. */
export function applyCareMinute(
  pet: Pet,
  rng: () => number = Math.random,
  offlineProtection = false,
): void {
  if (!pet.viva) return;

  // Popó: se acumula lentamente.
  pet.popo = Math.min(100, pet.popo + 0.15);

  // Peso: deriva según alimentación.
  if (pet.stats.hambre > 80) pet.peso = Math.max(0, pet.peso - 0.02);
  else if (pet.stats.hambre < 25 && pet.peso < 55) pet.peso = Math.min(100, pet.peso + 0.01);

  // Enfermedad: probabilidad si higiene baja y popó alto.
  if (!pet.enfermo && pet.stats.higiene < 30 && pet.popo > 60) {
    if (rng() < 0.02) {
      pet.enfermo = true;
      pushDiario(pet, 'enfermo');
    }
  }
  // Recuperación si se limpia bien.
  if (pet.enfermo && pet.stats.higiene > 80 && pet.popo < 20) {
    pet.enfermo = false;
    pushDiario(pet, 'recuperado');
  }

  // Salud extra si está enfermo.
  if (pet.enfermo) {
    pet.stats.salud = Math.max(0, pet.stats.salud - 0.3);
  }
  if (offlineProtection) {
    pet.stats.salud = Math.max(12, pet.stats.salud);
  }

  // Circadiano: luz y energía.
  const hora = (pet.edadMinutos % 1440) / 60;
  const esNoche = hora >= 22 || hora < 6;
  if (esNoche && pet.luzEncendida && !pet.durmiendo) {
    pet.stats.energia = Math.max(0, pet.stats.energia - 0.3);
  }
  if (!esNoche && !pet.luzEncendida && !pet.durmiendo) {
    pet.stats.energia = Math.max(0, pet.stats.energia - 0.2);
  }

  // Care calls: generar si no hay una activa.
  if (!pet.llamadaActiva) {
    let tipo: CareCallType = 'hambre';
    let needed = false;
    if (pet.stats.hambre > 75) {
      tipo = 'hambre';
      needed = true;
    } else if (pet.stats.sed > 75) {
      tipo = 'sed';
      needed = true;
    } else if (pet.popo > 70) {
      tipo = 'popo';
      needed = true;
    } else if (pet.enfermo) {
      tipo = 'enfermedad';
      needed = true;
    } else if (pet.stats.energia < 20 && !pet.durmiendo) {
      tipo = 'sueno';
      needed = true;
    }
    if (needed) {
      pet.llamadaActiva = { tipo, expiraMinutos: pet.edadMinutos + 15 };
      pet.pideAtencion = true;
    }
  } else {
    // Expiración → care mistake.
    if (pet.edadMinutos >= pet.llamadaActiva.expiraMinutos) {
      pet.careMistakes += 1;
      pet.llamadaActiva = null;
      pet.pideAtencion = false;
      pushDiario(pet, 'llamada_perdida');
    }
  }

  // Reinicio diario de snacks.
  if (pet.edadMinutos % 1440 === 0) pet.snacksHoy = 0;

  // Estado de ánimo.
  pet.estadoAnimo = computeMood(pet);
}

function computeMood(pet: Pet): Pet['estadoAnimo'] {
  if (!pet.viva) return 'muerto';
  if (pet.enfermo) return 'enfermo';
  if (pet.durmiendo) return 'durmiendo';
  if (pet.stats.felicidad < 30) return 'triste';
  if (pet.stats.felicidad > 70) return 'feliz';
  return 'idle';
}

export function careMistakePenalty(pet: Pet): number {
  return pet.careMistakes * 0.02;
}