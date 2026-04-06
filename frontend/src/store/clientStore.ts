import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface ClientStoreState {
  selectedClientId: string | null;
  setSelectedClientId: (id: string | null) => void;
}

export const useClientStore = create<ClientStoreState>()(
  persist(
    (set) => ({
      selectedClientId: null,
      setSelectedClientId: (id: string | null) => set({ selectedClientId: id }),
    }),
    {
      name: 'instabot-client',
    }
  )
);
