import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { zustandStorage } from '@/lib/storage';

interface FavouritesState {
  favouriteIds: Record<string, true>;
  isFavourite: (listingId: string) => boolean;
  toggle: (listingId: string) => void;
}

export const useFavouritesStore = create<FavouritesState>()(
  persist(
    (set, get) => ({
      favouriteIds: {},

      isFavourite: (listingId) => !!get().favouriteIds[listingId],

      toggle: (listingId) =>
        set((state) => {
          const next = { ...state.favouriteIds };
          if (next[listingId]) {
            delete next[listingId];
          } else {
            next[listingId] = true;
          }
          return { favouriteIds: next };
        }),
    }),
    {
      name: '2spoons-favourites-storage',
      storage: zustandStorage,
    }
  )
);
