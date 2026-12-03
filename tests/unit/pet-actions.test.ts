import { describe, expect, test } from 'vitest';
import { applyPetAction } from '../../src/actions/pet';
import { getMood } from '../../src/game/mood';
import { makePet } from '../helpers';

describe('acciones sin efecto previo (F-09)', () => {
  test('deambular da algo de felicidad y gasta energía', () => {
    const pet = makePet({}, { felicidad: 50, energia: 60 });
    expect(applyPetAction(pet, 'deambular')).toBe(true);
    expect(pet.stats.felicidad).toBeCloseTo(50.5, 6);
    expect(pet.stats.energia).toBeCloseTo(59, 6);
    expect(pet.ultimaAccion).toBe('deambular');
  });

  test('buscar dueño activa la petición de atención', () => {
    const pet = makePet();
    expect(pet.pideAtencion).toBe(false);
    applyPetAction(pet, 'buscar_dueno');
    expect(pet.pideAtencion).toBe(true);
  });

  test('comer sin comida no tiene efecto', () => {
    const pet = makePet({ comidaEnPlato: 0 }, { hambre: 80 });
    expect(applyPetAction(pet, 'comer')).toBe(false);
    expect(pet.stats.hambre).toBe(80);
  });
});

describe('estado de ánimo (F-15)', () => {
  test('dormir es un estado explícito, no un umbral de energía', () => {
    const durmiendo = makePet({ durmiendo: true }, { energia: 90, felicidad: 80 });
    expect(getMood(durmiendo)).toBe('durmiendo');

    const despierto = makePet({ durmiendo: false }, { energia: 5, felicidad: 80, higiene: 80 });
    expect(getMood(despierto)).not.toBe('durmiendo');
  });

  test('la acción dormir enciende el estado', () => {
    const pet = makePet({ durmiendo: false });
    applyPetAction(pet, 'dormir');
    expect(pet.durmiendo).toBe(true);
    expect(getMood(pet)).toBe('durmiendo');
  });

  test('un pet muerto siempre está muerto', () => {
    expect(getMood(makePet({ viva: false, durmiendo: true }))).toBe('muerto');
  });
});
