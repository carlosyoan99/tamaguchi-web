import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Brain } from './ai/brain';
import { applyDecay } from './game/stats';
import { checkDeath, getStage } from './game/lifecycle';
import type { OwnerAction, Pet } from './types';

let brainInstance: Brain | null = null;
const getBrain = (saved?: any): Brain => {
  if (!brainInstance) brainInstance = new Brain(saved);
  return brainInstance;
};
(window as any).__brain = getBrain();

const newPet = (): Pet => ({
  nombre: 'Blob',
  stats: { hambre: 30, sed: 20, energia: 80, higiene: 90, felicidad: 70, salud: 100 },
  edadMinutos: 0,
  stage: 'bebe',
  viva: true,
  comidaEnPlato: 50,
  aguaEnPlato: 50,
  ultimaAccion: 'none',
  epsilon: 0.3,
});

interface GameStore {
  pet: Pet;
  monedas: number;
  simMinutesTotal: number;
  lastRealTs: number;
  debug: boolean;

  tick: (dtSimMinutes: number) => void;
  applyOwnerAction: (a: OwnerAction) => void;
  catchUp: () => void;
  toggleDebug: () => void;
  reset: () => void;
}

export const useGame = create<GameStore>()(
  persist(
    (set, get) => ({
      pet: newPet(),
      monedas: 0,
      simMinutesTotal: 0,
      lastRealTs: Date.now(),
      debug: false,

      tick: (dt) => {
        const state = get();
        const pet = { ...state.pet, stats: { ...state.pet.stats } };
        if (!pet.viva) {
          set({ lastRealTs: Date.now() });
          return;
        }

        pet.edadMinutos += dt;
        pet.stage = getStage(pet.edadMinutos);

        // La mascota decide 1 vez por minuto simulado
        const steps = Math.max(1, Math.round(dt));
        const brain = getBrain();
        for (let i = 0; i < steps; i++) {
          applyDecay(pet, 1);
          const action = brain.decide(pet, pet.epsilon);
          applyPetAction(pet, action);
          pet.epsilon = Math.max(0.05, pet.epsilon - 0.0005);
        }

        // Entrenamiento periódico
        if (Math.floor(pet.edadMinutos) % 60 === 0) brain.train();

        if (checkDeath(pet)) {
          pet.viva = false;
          pet.stage = 'muerto';
        }

        set({
          pet,
          simMinutesTotal: state.simMinutesTotal + dt,
          lastRealTs: Date.now(),
        });
      },

      applyOwnerAction: (a) => {
        const state = get();
        const pet = { ...state.pet, stats: { ...state.pet.stats } };
        if (!pet.viva) return;
        const brain = getBrain();
        brain.imitate(pet, a);

        let monedas = state.monedas;
        switch (a) {
          case 'alimentar':
            if (pet.comidaEnPlato >= 15) {
              pet.comidaEnPlato -= 15;
              pet.stats.hambre = Math.max(0, pet.stats.hambre - 40);
              monedas += pet.stats.hambre > 80 ? 5 : 2;
            }
            break;
          case 'dar_agua':
            if (pet.aguaEnPlato >= 15) {
              pet.aguaEnPlato -= 15;
              pet.stats.sed = Math.max(0, pet.stats.sed - 50);
              monedas += pet.stats.sed > 80 ? 5 : 1;
            }
            break;
          case 'jugar_con':
            pet.stats.felicidad = Math.min(100, pet.stats.felicidad + 20);
            pet.stats.energia = Math.max(0, pet.stats.energia - 5);
            monedas += 3;
            break;
          case 'limpiar':
            pet.stats.higiene = 100;
            monedas += 2;
            break;
          case 'acariciar':
            pet.stats.felicidad = Math.min(100, pet.stats.felicidad + 8);
            monedas += 1;
            break;
          case 'dormir_pet':
            pet.stats.energia = Math.min(100, pet.stats.energia + 30);
            break;
        }

        set({ pet, monedas, lastRealTs: Date.now() });
      },

      catchUp: () => {
        const { lastRealTs } = get();
        const elapsedRealSec = (Date.now() - lastRealTs) / 1000;
        // 1 seg real = 1 min sim
        const simMinutes = Math.min(elapsedRealSec, 1440); // cap 24h sim
        if (simMinutes > 1) get().tick(simMinutes);
        set({ lastRealTs: Date.now() });
      },

      toggleDebug: () => set({ debug: !get().debug }),

      reset: () => {
        brainInstance = null;
        localStorage.removeItem('tamaguchi-save');
        set({ pet: newPet(), monedas: 0, simMinutesTotal: 0, lastRealTs: Date.now() });
      },
    }),
    {
      name: 'tamaguchi-save',
      partialize: (s) =>
        ({
          pet: s.pet,
          monedas: s.monedas,
          simMinutesTotal: s.simMinutesTotal,
          lastRealTs: s.lastRealTs,
          brain: getBrain().serialize(),
        }) as unknown as GameStore,
      onRehydrateStorage: () => (state) => {
        const saved = (state as any)?.brain;
        if (saved) brainInstance = new Brain(saved);
      },
    },
  ),
);

function applyPetAction(pet: Pet, action: string) {
  pet.ultimaAccion = action as Pet['ultimaAccion'];
  switch (action) {
    case 'comer':
      if (pet.comidaEnPlato >= 10) {
        pet.comidaEnPlato -= 10;
        pet.stats.hambre = Math.max(0, pet.stats.hambre - 25);
      }
      break;
    case 'beber':
      if (pet.aguaEnPlato >= 10) {
        pet.aguaEnPlato -= 10;
        pet.stats.sed = Math.max(0, pet.stats.sed - 30);
      }
      break;
    case 'dormir':
      pet.stats.energia = Math.min(100, pet.stats.energia + 15);
      break;
    case 'limpiarse':
      pet.stats.higiene = Math.min(100, pet.stats.higiene + 20);
      break;
    case 'jugar':
      if (pet.stats.energia > 20) {
        pet.stats.felicidad = Math.min(100, pet.stats.felicidad + 8);
        pet.stats.energia -= 5;
      }
      break;
  }
}
