import { beforeEach, describe, expect, test } from 'vitest';
import { getBrain, useGame } from '../../src/store';
import { makePet } from '../helpers';

describe('imitación del dueño en el store (F-05)', () => {
  beforeEach(() => {
    useGame.getState().reset();
  });

  test('un pet muerto no añade experiencias al replay', () => {
    useGame.setState({ pet: makePet({ viva: false }, { hambre: 70 }) });
    const antes = getBrain().replay.length;

    const res = useGame.getState().applyOwnerAction('alimentar');

    expect(res.ok).toBe(false);
    expect(res.reason).toBe('muerto');
    expect(getBrain().replay.length).toBe(antes);
    expect(useGame.getState().monedas).toBe(0);
  });

  test('una acción con éxito sí refuerza la imitación', () => {
    useGame.setState({ pet: makePet({ comidaEnPlato: 100 }, { hambre: 70 }) });
    const antes = getBrain().replay.length;

    const res = useGame.getState().applyOwnerAction('alimentar');

    expect(res.ok).toBe(true);
    expect(getBrain().replay.length).toBe(antes + 1);
    expect(res.monedas).toBe(2);
  });
});
