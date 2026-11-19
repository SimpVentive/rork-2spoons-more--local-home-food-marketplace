import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { zustandStorage } from '@/lib/storage';
import { FoodListing } from '@/types';

export interface CartSnapshot {
  dishName: string;
  image: string;
  price: number;
  sellerId: string;
  sellerName: string;
  sellerImage: string;
  isVegetarian: boolean;
  address: string;
  location: { latitude: number; longitude: number };
  availableUntil: string;
  preparationTime: number;
}

export interface CartItem {
  listingId: string;
  qty: number;
  snapshot: CartSnapshot;
}

export type AddToCartResult = 'added' | 'conflict' | 'max-reached';

interface CartState {
  sellerId: string | null;
  items: CartItem[];
  addItem: (listing: FoodListing, qty?: number) => AddToCartResult;
  replaceCart: (listing: FoodListing, qty?: number) => void;
  setQty: (listingId: string, qty: number, max: number) => void;
  removeItem: (listingId: string) => void;
  removeItems: (listingIds: string[]) => void;
  clear: () => void;
}

function snapshotFrom(listing: FoodListing): CartSnapshot {
  return {
    dishName: listing.dishName,
    image: listing.image,
    price: listing.price,
    sellerId: listing.sellerId,
    sellerName: listing.sellerName,
    sellerImage: listing.sellerImage,
    isVegetarian: listing.isVegetarian,
    address: listing.address,
    location: listing.location,
    availableUntil: listing.availableUntil,
    preparationTime: listing.preparationTime,
  };
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      sellerId: null,
      items: [],

      addItem: (listing, qty = 1) => {
        const { sellerId, items } = get();
        if (sellerId && sellerId !== listing.sellerId) return 'conflict';

        const existing = items.find((item) => item.listingId === listing.id);
        const current = existing?.qty ?? 0;
        const max = listing.remainingQuantity;
        if (current >= max) return 'max-reached';

        const nextQty = Math.min(current + qty, max);
        set({
          sellerId: listing.sellerId,
          items: existing
            ? items.map((item) =>
                item.listingId === listing.id
                  ? { ...item, qty: nextQty, snapshot: snapshotFrom(listing) }
                  : item
              )
            : [...items, { listingId: listing.id, qty: nextQty, snapshot: snapshotFrom(listing) }],
        });
        return 'added';
      },

      replaceCart: (listing, qty = 1) => {
        set({
          sellerId: listing.sellerId,
          items: [
            {
              listingId: listing.id,
              qty: Math.min(qty, listing.remainingQuantity),
              snapshot: snapshotFrom(listing),
            },
          ],
        });
      },

      setQty: (listingId, qty, max) => {
        if (qty <= 0) {
          get().removeItem(listingId);
          return;
        }
        set({
          items: get().items.map((item) =>
            item.listingId === listingId ? { ...item, qty: Math.min(qty, max) } : item
          ),
        });
      },

      removeItem: (listingId) => {
        get().removeItems([listingId]);
      },

      removeItems: (listingIds) => {
        const remaining = get().items.filter((item) => !listingIds.includes(item.listingId));
        set({ items: remaining, sellerId: remaining[0]?.snapshot.sellerId ?? null });
      },

      clear: () => set({ items: [], sellerId: null }),
    }),
    {
      name: '2spoons-cart-v1',
      storage: zustandStorage,
    }
  )
);

export function cartCount(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + item.qty, 0);
}

export function cartSubtotal(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + item.qty * item.snapshot.price, 0);
}
