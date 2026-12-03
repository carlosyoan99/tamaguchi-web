export interface Decoration {
  id: string;
  nombre: string;
  precio: number;
  bonoFelicidad: number;
  bonoEnergia: number;
}

export const DECORATIONS: Decoration[] = [
  { id: 'decoracion_planta', nombre: 'Planta', precio: 10, bonoFelicidad: 0.2, bonoEnergia: 0.1 },
  { id: 'decoracion_cuadro', nombre: 'Cuadro', precio: 14, bonoFelicidad: 0.3, bonoEnergia: 0.0 },
  { id: 'decoracion_lampara', nombre: 'Lámpara', precio: 18, bonoFelicidad: 0.1, bonoEnergia: 0.4 },
];

export function findDecoration(id: string): Decoration | undefined {
  return DECORATIONS.find((d) => d.id === id);
}

export interface PassiveBonus {
  felicidadPorMinuto: number;
  energiaPorMinuto: number;
}

export function passiveBonus(decoracionIds: string[]): PassiveBonus {
  return decoracionIds.reduce<PassiveBonus>(
    (acc, id) => {
      const d = findDecoration(id);
      if (!d) return acc;
      return {
        felicidadPorMinuto: acc.felicidadPorMinuto + d.bonoFelicidad,
        energiaPorMinuto: acc.energiaPorMinuto + d.bonoEnergia,
      };
    },
    { felicidadPorMinuto: 0, energiaPorMinuto: 0 },
  );
}

export function placeDecoration(actual: string[], id: string): string[] {
  if (actual.includes(id)) return actual;
  return [...actual, id];
}

export function removeDecoration(actual: string[], id: string): string[] {
  return actual.filter((d) => d !== id);
}

export const decoraciones = DECORATIONS;
export const bonoPasivo = passiveBonus;
export const colocarDecoracion = placeDecoration;
