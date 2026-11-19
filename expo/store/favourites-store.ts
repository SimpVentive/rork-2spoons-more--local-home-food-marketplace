import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { zustandStorage } from '@/lib/storage';
import { FoodListing } from '@/types';

export interface FavouriteSnapshot {
  listingId: string;
  dishName: string;
  image: string;
  price: number;
  sellerName: string;
  isVegetarian: boolean;
  savedAt: string;
}

interface FavouritesState {
  favourites: Record<string, FavouriteSnapshot>;
  isFavourite: (listingId: string) => boolean;
  toggle: (listing: FoodListing) => void;
  remove: (listingId: string) => void;
}

export const useFavouritesStore = create<FavouritesState>()(
  persist(
    (set, get) => ({
      favourites: {},

      isFavourite: (listingId) => !!get().favourites[listingId],

      toggle: (listing) => {
        if (get().favourites[listing.id]) {
          get().remove(listing.id);
          return;
        }
        set((state) => ({
          favourites: {
            ...state.favourites,
            [listing.id]: {
              listingId: listing.id,
              dishName: listing.dishName,
              image: listing.image,
              price: listing.price,
              sellerName: listing.sellerName,
              isVegetarian: listing.isVegetarian,
              savedAt: new Date().toISOString(),
            },
          },
        }));
      },

      remove: (listingId) =>
        set((state) => {
          const next = { ...state.favourites };
          delete next[listingId];
          return { favourites: next };
        }),
    }),
    {
      name: '2spoons-favourites-v2',
      storage: zustandStorage,
    }
  )
);
