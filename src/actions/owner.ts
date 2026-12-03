import type { OwnerAction, OwnerActionResult, Pet } from '../types';

/** El dueño siempre tiene despensa: alimentar rellena el comedero, no lo vacía. */
export const RELLENO_COMEDERO = 50;
export const RELLENO_BEBEDERO = 50;

const HAMBRE_QUE_QUITA_ALIMENTAR = 40;
const SED_QUE_QUITA_DAR_AGUA = 50;
const FELICIDAD_POR_JUGAR = 20;
const FELICIDAD_POR_ACARICIAR = 8;
const ENERGIA_POR_DORMIR = 30;

/** Bonus de emergencia: stat al borde (muy alto o muy bajo) antes de la acción. */
function esEmergencia(valor: number): boolean {
  return valor > 80 || valor < 10;
}

/**
 * Acción del dueño sobre la mascota. No imita nada: devuelve `ok` para que el
 * llamador decida si registra la experiencia de imitación (F-05).
 *
 * El bonus se evalúa sobre el valor previo del stat (F-03 y §1.4).
 */
export function applyOwnerAction(pet: Pet, action: OwnerAction): OwnerActionResult {
  if (!pet.viva) return { ok: false, monedas: 0, reason: 'muerto' };
  pet.ultimoCuidadoMinutos = pet.edadMinutos;

  switch (action) {
    case 'alimentar': {
      const hambrePrevia = pet.stats.hambre;
      // Alimentar siempre funciona: rellena el comedero y da de comer.
      pet.comidaEnPlato = Math.min(100, pet.comidaEnPlato + RELLENO_COMEDERO);
      pet.peso = Math.min(100, pet.peso + 3);
      pet.stats.hambre = Math.max(0, hambrePrevia - HAMBRE_QUE_QUITA_ALIMENTAR);
      pet.pideAtencion = false;
      return { ok: true, monedas: esEmergencia(hambrePrevia) ? 5 : 2 };
    }
    case 'dar_agua': {
      const sedPrevia = pet.stats.sed;
      pet.aguaEnPlato = Math.min(100, pet.aguaEnPlato + RELLENO_BEBEDERO);
      pet.stats.sed = Math.max(0, sedPrevia - SED_QUE_QUITA_DAR_AGUA);
      pet.pideAtencion = false;
      return { ok: true, monedas: esEmergencia(sedPrevia) ? 5 : 1 };
    }
    case 'jugar_con':
      pet.stats.felicidad = Math.min(100, pet.stats.felicidad + FELICIDAD_POR_JUGAR);
      pet.stats.energia = Math.max(0, pet.stats.energia - 5);
      pet.durmiendo = false;
      return { ok: true, monedas: 3 };
    case 'limpiar':
      pet.stats.higiene = 100;
      pet.popo = 0;
      pet.pideAtencion = false;
      return { ok: true, monedas: 2 };
    case 'acariciar':
      pet.stats.felicidad = Math.min(100, pet.stats.felicidad + FELICIDAD_POR_ACARICIAR);
      pet.durmiendo = false;
      return { ok: true, monedas: 1 };
    case 'dormir_pet':
      pet.stats.energia = Math.min(100, pet.stats.energia + ENERGIA_POR_DORMIR);
      pet.durmiendo = true;
      return { ok: true, monedas: 0 };
    case 'dar_snack': {
      const previo = pet.stats.felicidad;
      pet.stats.felicidad = Math.min(100, pet.stats.felicidad + 15);
      pet.stats.hambre = Math.max(0, pet.stats.hambre - 10);
      pet.peso = Math.min(100, pet.peso + 5);
      pet.snacksHoy += 1;
      if (pet.snacksHoy > 3) pet.careMistakes += 1;
      pet.pideAtencion = false;
      return { ok: true, monedas: esEmergencia(previo) ? 3 : 1 };
    }
    case 'reprender':
      pet.disciplina = Math.min(100, pet.disciplina + 10);
      pet.stats.felicidad = Math.max(0, pet.stats.felicidad - 5);
      return { ok: true, monedas: 0 };
    case 'encender_luz':
      pet.luzEncendida = true;
      return { ok: true, monedas: 0 };
    case 'apagar_luz':
      pet.luzEncendida = false;
      return { ok: true, monedas: 0 };
    case 'responder_llamada':
      if (!pet.llamadaActiva) return { ok: false, monedas: 0, reason: 'sin_llamada' };
      pet.llamadaActiva = null;
      pet.pideAtencion = false;
      pet.diario.push({ plantilla: 'respondio_llamada', edadMinutos: pet.edadMinutos });
      return { ok: true, monedas: 2 };
  }
  return { ok: true, monedas: 0 };
}
