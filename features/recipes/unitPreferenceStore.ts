import { create } from 'zustand';

import { isUnitSystemAvailable, type UnitSystem } from '@/features/recipes/scale';

type UnitPreferenceState = {
  system: UnitSystem;
  setSystem: (system: UnitSystem) => void;
};

export const useUnitPreferenceStore = create<UnitPreferenceState>((set) => ({
  system: 'original',
  setSystem: (system) => {
    if (!isUnitSystemAvailable(system)) {
      return;
    }
    set({ system });
  },
}));
