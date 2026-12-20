import { create } from 'zustand';

interface DicteeState {
  /** La dictée est possible sur le document ouvert (config + droits). */
  disponible: boolean;
  ouvert: boolean;
  setDisponible: (disponible: boolean) => void;
  ouvrir: () => void;
  fermer: () => void;
}

export const useDicteeStore = create<DicteeState>((set) => ({
  disponible: false,
  ouvert: false,
  setDisponible: (disponible) => set({ disponible }),
  ouvrir: () => set({ ouvert: true }),
  fermer: () => set({ ouvert: false }),
}));
