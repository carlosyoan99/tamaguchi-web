import { describe, expect, test } from 'vitest';
import { applyOwnerAction } from '../../src/actions/owner';
import { makePet } from '../helpers';

describe('bonus de monedas (F-03)', () => {
  test('alimentar con hambre 90 da +5', () => {
    const pet = makePet({}, { hambre: 90 });
    const res = applyOwnerAction(pet, 'alimentar');
    expect(res.ok).toBe(true);
    expect(res.monedas).toBe(5);
    // El bonus no se evalúa después de restar hambre.
    expect(pet.stats.hambre).toBe(50);
  });

  test('alimentar con hambre 50 da +2', () => {
    const pet = makePet({}, { hambre: 50 });
    expect(applyOwnerAction(pet, 'alimentar').monedas).toBe(2);
  });

  test('la emergencia por stat muy bajo también da bonus', () => {
    const pet = makePet({}, { hambre: 5 });
    expect(applyOwnerAction(pet, 'alimentar').monedas).toBe(5);
    const sediento = makePet({}, { sed: 95 });
    expect(applyOwnerAction(sediento, 'dar_agua').monedas).toBe(5);
    const normal = makePet({}, { sed: 40 });
    expect(applyOwnerAction(normal, 'dar_agua').monedas).toBe(1);
  });

  test('las acciones de cuidado que no dependen de recursos cobran lo pactado', () => {
    const pet = makePet();
    expect(applyOwnerAction(pet, 'jugar_con').monedas).toBe(3);
    expect(applyOwnerAction(pet, 'limpiar').monedas).toBe(2);
    expect(applyOwnerAction(pet, 'acariciar').monedas).toBe(1);
    expect(applyOwnerAction(pet, 'dormir_pet').monedas).toBe(0);
  });
});

describe('acciones sin efecto (F-05)', () => {
  test('alimentar siempre rellena el comedero y alimenta al pet', () => {
    const pet = makePet({ comidaEnPlato: 0 }, { hambre: 60 });
    const res = applyOwnerAction(pet, 'alimentar');
    expect(res.ok).toBe(true);
    expect(res.monedas).toBe(2);
    expect(pet.stats.hambre).toBe(20);
    expect(pet.comidaEnPlato).toBe(50);
  });

  test('dar agua siempre rellena el bebedero y quita sed', () => {
    const pet = makePet({ aguaEnPlato: 0 }, { sed: 60 });
    const res = applyOwnerAction(pet, 'dar_agua');
    expect(res.ok).toBe(true);
    expect(pet.stats.sed).toBe(10);
    expect(pet.aguaEnPlato).toBe(50);
  });

  test('un pet muerto no acepta acciones', () => {
    const pet = makePet({ viva: false });
    expect(applyOwnerAction(pet, 'acariciar').reason).toBe('muerto');
  });
});
